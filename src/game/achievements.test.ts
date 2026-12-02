import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENTS,
  createInitialAchievementState,
  evaluateAchievements,
  getTrackThemeMedals,
  getUnlockedAccessories,
  getUnlockedHats,
  getUnlockedTrackRewards,
} from './achievements';
import { createInitialRiderState, GOLDEN_CHARGE_PER_FISH, stepRiderPhysics } from './physics';
import { getTrackCenterX } from './trackMath';
import type { ControlInput, FishItem, HazardItem } from './types';

test('achievement tracker has 12 escalating tiered achievements unlocking hats & accessories', () => {
  assert.equal(ACHIEVEMENTS.length, 12, 'Should define 12 escalating achievements');

  let state = createInitialAchievementState();
  assert.equal(state.unlockedIds.length, 0);
  assert.deepEqual(getUnlockedHats(state), ['none']);
  assert.deepEqual(getUnlockedAccessories(state), ['none']);

  // Low early stats should NOT unlock the higher-difficulty thresholds
  const r0 = evaluateAchievements(
    state,
    { distance: 80, fish: 5, combo: 5, maxSpeedKmh: 62, gapsCleared: 1, weatherEventsSurvived: 0 },
    500
  );
  state = r0.nextState;
  assert.equal(r0.newlyUnlocked.length, 0, 'Thresholds should require stronger mastery');

  // Tier 1: Fresh Catch (12 fish -> bucket hat) & Combo Master (10 combo -> straw hat)
  const r1 = evaluateAchievements(
    state,
    { distance: 120, fish: 12, combo: 10, maxSpeedKmh: 70, gapsCleared: 1, weatherEventsSurvived: 0 },
    1000
  );
  state = r1.nextState;
  assert.equal(r1.changed, true);
  assert.ok(r1.newlyUnlocked.some((t) => t.id === 'first_bite' && t.hatReward === 'bucket'));
  assert.ok(r1.newlyUnlocked.some((t) => t.id === 'combo_master' && t.hatReward === 'straw'));
  assert.equal(r1.newlyUnlocked.length, 2);
  assert.ok(getUnlockedHats(state).includes('bucket'));
  assert.ok(getUnlockedHats(state).includes('straw'));

  // Re-evaluating the exact same stats must NOT re-emit duplicate toasts
  const r2 = evaluateAchievements(
    state,
    { distance: 120, fish: 12, combo: 10, maxSpeedKmh: 70, gapsCleared: 1, weatherEventsSurvived: 0 },
    1500
  );
  assert.equal(r2.newlyUnlocked.length, 0);
  assert.equal(r2.changed, false);

  // Tier 2 & 3: Speedster (85 km/h -> sunglasses), Gap Jumper (4 gaps -> captain),
  // Storm Rider (1 weather event -> goggles), Distance King (450m -> aviator),
  // Frenzy Virtuoso (20 combo -> lei), Sky Acrobat (8 gaps -> pirate), Mach Pelican (105 km/h -> cape)
  const r3 = evaluateAchievements(
    state,
    { distance: 465, fish: 28, combo: 21, maxSpeedKmh: 108, gapsCleared: 8, weatherEventsSurvived: 1 },
    2500
  );
  state = r3.nextState;
  const ids = r3.newlyUnlocked.map((t) => t.id);
  for (const expected of [
    'speedster',
    'gap_jumper',
    'storm_rider',
    'distance_king',
    'combo_god',
    'sky_acrobat',
    'mach_pelican',
  ]) {
    assert.ok(ids.includes(expected), `Expected ${expected} to unlock`);
  }

  const hats = getUnlockedHats(state);
  const accs = getUnlockedAccessories(state);
  assert.ok(hats.includes('captain') && hats.includes('aviator') && hats.includes('pirate'));
  assert.ok(
    accs.includes('sunglasses') &&
      accs.includes('goggles') &&
      accs.includes('lei') &&
      accs.includes('cape')
  );

  // Tier 4 legendary unlocks: Tempest Master (3 weather events -> star_wings) & Coastal Emperor (1200m -> poseidon)
  const r4 = evaluateAchievements(
    state,
    { distance: 1220, fish: 60, combo: 21, maxSpeedKmh: 108, gapsCleared: 8, weatherEventsSurvived: 3 },
    4000
  );
  state = r4.nextState;
  const tier4Ids = r4.newlyUnlocked.map((t) => t.id);
  assert.ok(tier4Ids.includes('ocean_legend'));
  assert.ok(tier4Ids.includes('tempest_master'));
  assert.ok(tier4Ids.includes('coastal_emperor'));
  assert.ok(getUnlockedHats(state).includes('crown'));
  assert.ok(getUnlockedHats(state).includes('poseidon'));
  assert.ok(getUnlockedAccessories(state).includes('star_wings'));

  // Verify every defined achievement has valid titles, tier 1..4, and a reward
  for (const def of ACHIEVEMENTS) {
    assert.ok(def.title.length > 0 && def.titleZh.length > 0);
    assert.ok(def.tier >= 1 && def.tier <= 4);
    assert.ok(def.hatReward || def.accessoryReward, `${def.id} should grant a hat or accessory`);
  }
});

test('Coastal Legend unlocks either via 800m distance OR 55 collected fish', () => {
  const initial = createInitialAchievementState();
  const res = evaluateAchievements(
    initial,
    { distance: 250, fish: 55, combo: 3, maxSpeedKmh: 60, gapsCleared: 0, weatherEventsSurvived: 0 },
    3000
  );
  assert.ok(res.newlyUnlocked.some((t) => t.id === 'ocean_legend' && t.hatReward === 'crown'));
});

test('Track achievement showcase medals track all 4 coastal theme rewards and unlock cleanly', () => {
  const initial = createInitialAchievementState();
  const initialMedals = getTrackThemeMedals(initial);
  assert.equal(initialMedals.length, 4);
  assert.deepEqual(
    initialMedals.map((m) => m.themeId),
    ['tropical', 'sakura', 'volcano', 'glacier']
  );
  assert.deepEqual(getUnlockedTrackRewards(initial), []);

  // Unlock Fresh Catch (tropical) + Gap Jumper (sakura)
  const r1 = evaluateAchievements(
    initial,
    { distance: 180, fish: 14, combo: 4, maxSpeedKmh: 72, gapsCleared: 4, weatherEventsSurvived: 0 },
    1000
  );
  assert.deepEqual(getUnlockedTrackRewards(r1.nextState), ['tropical', 'sakura']);
  const medalsAfter = getTrackThemeMedals(r1.nextState);
  assert.equal(medalsAfter[0].unlocked, true);
  assert.equal(medalsAfter[1].unlocked, true);
  assert.equal(medalsAfter[2].unlocked, false);
  assert.ok(medalsAfter[2].progressRatio > 0 && medalsAfter[2].progressRatio < 1);
});

test('Golden Fever triggers on full fish charge and makes rider smash through hazards safely', () => {
  const seed = 777;
  const rider = createInitialRiderState(seed);
  rider.goldenGauge = 100 - GOLDEN_CHARGE_PER_FISH + 0.5;
  rider.z = 5;
  rider.x = getTrackCenterX(5, seed);

  const fish: FishItem[] = [{ id: 1, z: 5.5, laneOffset: 0, collected: false, colorIndex: 0 }];
  const hazard: HazardItem[] = [
    { id: 2, kind: 'barricade', z: 7.0, laneOffset: 0, width: 1.5, height: 0.9, phase: 0, triggered: false },
  ];
  const idle: ControlInput = { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false };

  let goldenFired = false;
  let smashed = false;
  for (let i = 0; i < 12; i++) {
    const ev = stepRiderPhysics(rider, idle, 0.03, seed, fish, hazard, 'solo', 1200);
    if (ev.goldenTriggered) goldenFired = true;
    if (ev.smashedHazard) smashed = true;
  }

  assert.equal(goldenFired, true, 'Collecting final fish should activate Golden Fever');
  assert.equal(smashed, true, 'Golden Fever rider should smash right through barricade without slamming');
  assert.equal(rider.alive, true);
  assert.ok(rider.goldenTimer > 0);
});

test('Smooth landing after jump triggers Boost and Slam bounces out 1 fish without instant death', () => {
  const seed = 888;
  const rider = createInitialRiderState(seed);
  rider.fishCount = 4;
  rider.z = 5;
  rider.x = getTrackCenterX(5, seed);

  // Perform a clean jump & land smoothly
  let smoothFired = false;
  for (let i = 0; i < 45; i++) {
    const ev = stepRiderPhysics(
      rider,
      { left: false, right: false, pointerSteer: null, jumpPressed: i === 0, jumpHeld: i < 15 },
      0.03,
      seed,
      [],
      [],
      'solo',
      1200
    );
    if (ev.smoothLanding) smoothFired = true;
  }
  assert.equal(smoothFired, true, 'Clean airborne leap should trigger Smooth! Boost!');
  assert.ok(rider.boostTimer > 0);

  // Now slam into a barricade with 4 fish -> should bounce out 1 fish cleanly
  const hazard: HazardItem[] = [
    {
      id: 99,
      kind: 'barricade',
      z: rider.z + 0.8,
      laneOffset: 0,
      width: 1.6,
      height: 0.9,
      phase: 0,
      triggered: false,
    },
  ];
  rider.x = getTrackCenterX(rider.z, seed);
  let bounced = false;
  for (let i = 0; i < 6; i++) {
    const ev = stepRiderPhysics(
      rider,
      { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false },
      0.03,
      seed,
      [],
      hazard,
      'solo',
      1200
    );
    if (ev.fishBouncedOut) bounced = true;
  }
  assert.equal(bounced, true, 'Slamming a hazard while carrying fish should bounce 1 fish out');
  assert.equal(rider.fishCount, 3);
  assert.equal(rider.alive, true);
});
