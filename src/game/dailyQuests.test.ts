import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialAchievementState } from './achievements';
import {
  claimDailyAllClearBonus,
  claimDailyQuestReward,
  createDailyQuestState,
  DAILY_ALL_CLEAR_REWARD,
  evaluateDailyQuestProgress,
  generateDailyQuestsForDate,
  getDailyQuestSummary,
  mergeUnlockedAccessories,
  mergeUnlockedHats,
} from './dailyQuests';

test('generateDailyQuestsForDate always provides ramp jump and Tropical combo quests plus deterministic 3rd quest', () => {
  const questsA = generateDailyQuestsForDate('2026-12-01');
  const questsB = generateDailyQuestsForDate('2026-12-01');

  assert.equal(questsA.length, 3);
  assert.deepEqual(
    questsA.map((q) => q.id),
    questsB.map((q) => q.id)
  );
  assert.equal(questsA[0].metric, 'rampJumps');
  assert.equal(questsA[0].target, 3);
  assert.equal(questsA[1].metric, 'tropicalCombo');
  assert.equal(questsA[1].requiredTrack, 'tropical');
  assert.equal(questsA[1].target, 8);
});

test('evaluateDailyQuestProgress tracks cumulative ramp jumps and enforces Tropical track for Tropical combo quest', () => {
  let state = createDailyQuestState('2026-12-01');

  // Ride on Volcano track with high combo: Tropical combo must NOT progress, ramp jumps DO progress
  const step1 = evaluateDailyQuestProgress(
    state,
    {
      trackTheme: 'volcano',
      rampJumpsDelta: 2,
      fishDelta: 5,
      distanceDelta: 120,
      gapsClearedDelta: 1,
      comboPeak: 12,
      maxSpeedKmhPeak: 80,
    },
    1000
  );
  assert.equal(step1.changed, true);
  assert.equal(step1.newlyCompleted.length, 0);
  state = step1.nextState;

  const rampQuestAfterStep1 = state.quests.find((q) => q.id === 'daily_ramp_leaps')!;
  const tropQuestAfterStep1 = state.quests.find((q) => q.id === 'daily_tropical_combo')!;
  assert.equal(rampQuestAfterStep1.progress, 2);
  assert.equal(tropQuestAfterStep1.progress, 0);

  // Ride on Tropical track: 3rd ramp jump completes ramp quest AND 8 combo completes Tropical quest
  const step2 = evaluateDailyQuestProgress(
    state,
    {
      trackTheme: 'tropical',
      rampJumpsDelta: 1,
      fishDelta: 20,
      distanceDelta: 400,
      gapsClearedDelta: 4,
      comboPeak: 9,
      maxSpeedKmhPeak: 90,
    },
    2000
  );

  assert.equal(step2.changed, true);
  assert.equal(step2.newlyCompleted.length, 3);
  assert.equal(step2.newlyCompleted[0].source, 'daily_quest');
  state = step2.nextState;

  const summary = getDailyQuestSummary(state);
  assert.equal(summary.completedCount, 3);
  assert.equal(summary.allCompleted, true);
  assert.equal(summary.bonusClaimable, true);
  assert.equal(summary.claimableCount, 4); // 3 quest rewards + 1 all-clear grand bonus
});

test('claiming daily quest rewards and all-clear bonus unlocks limited outfits and merges with achievements', () => {
  let state = createDailyQuestState('2026-12-01');
  const achState = createInitialAchievementState();

  // Cannot claim before completion
  const earlyClaim = claimDailyQuestReward(state, 'daily_ramp_leaps');
  assert.equal(earlyClaim.claimedReward, null);

  // Complete all 3 quests
  state = evaluateDailyQuestProgress(
    state,
    {
      trackTheme: 'tropical',
      rampJumpsDelta: 3,
      fishDelta: 25,
      distanceDelta: 500,
      gapsClearedDelta: 5,
      comboPeak: 10,
      maxSpeedKmhPeak: 95,
    },
    3000
  ).nextState;

  const claimRamp = claimDailyQuestReward(state, 'daily_ramp_leaps');
  assert.deepEqual(claimRamp.claimedReward, { kind: 'hat', id: 'sunset_visor' });
  state = claimRamp.nextState;

  // Duplicate claim is idempotent
  const duplicateClaim = claimDailyQuestReward(state, 'daily_ramp_leaps');
  assert.equal(duplicateClaim.claimedReward, null);

  const claimTropical = claimDailyQuestReward(state, 'daily_tropical_combo');
  assert.deepEqual(claimTropical.claimedReward, { kind: 'accessory', id: 'tropical_scarf' });
  state = claimTropical.nextState;

  const claimBonus = claimDailyAllClearBonus(state);
  assert.deepEqual(claimBonus.claimedReward, DAILY_ALL_CLEAR_REWARD);
  state = claimBonus.nextState;

  const hats = mergeUnlockedHats(achState, state);
  const accs = mergeUnlockedAccessories(achState, state);
  assert.equal(hats.includes('sunset_visor'), true);
  assert.equal(hats.includes('coral_crown'), true);
  assert.equal(accs.includes('tropical_scarf'), true);

  // Day rollover preserves permanently unlocked limited outfits while resetting daily progress
  const nextDayState = createDailyQuestState(
    '2026-12-02',
    state.unlockedHats,
    state.unlockedAccessories
  );
  assert.equal(nextDayState.quests.every((q) => q.progress === 0 && !q.completed), true);
  assert.equal(nextDayState.unlockedHats.includes('sunset_visor'), true);
  assert.equal(nextDayState.unlockedHats.includes('coral_crown'), true);
  assert.equal(nextDayState.unlockedAccessories.includes('tropical_scarf'), true);
});
