import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialRiderState,
  MAX_MP_OFF_TRACK_RECOVERIES,
  OFF_TRACK_DNF_TIMEOUT,
  stepRiderPhysics,
} from './physics';
import {
  findNearestSafeTrackPoint,
  getActiveGapAt,
  getSegmentGap,
  getTrackCenterX,
  getTrackWidth,
  shouldFinishMultiplayerRoom,
  sortRaceRankings,
} from './trackMath';
import type { ControlInput, HazardItem } from './types';

const NEUTRAL_INPUT: ControlInput = {
  left: false,
  right: false,
  pointerSteer: null,
  jumpPressed: false,
  jumpHeld: false,
};

test('findNearestSafeTrackPoint snaps to track centerline and skips past open boardwalk gaps', () => {
  const seed = 7331;
  let gapObj = null;
  for (let s = 2; s < 40; s++) {
    const g = getSegmentGap(s, seed, 'tropical');
    if (g) {
      gapObj = g;
      break;
    }
  }
  assert.ok(gapObj !== null, 'Expected a gap segment to test');

  const midGapZ = (gapObj.zStart + gapObj.zEnd) * 0.5;
  const safePt = findNearestSafeTrackPoint(midGapZ, seed, 'tropical');
  assert.ok(safePt.z > gapObj.zEnd, 'Safe recovery Z must clear past the gap end');
  assert.equal(getActiveGapAt(safePt.z, seed, 'tropical'), null);
  assert.equal(safePt.x, getTrackCenterX(safePt.z, seed, 'tropical'));
});

test('multiplayer: jumping sideways off the track triggers recovery to nearest safe track point', () => {
  const seed = 5151;
  const rider = createInitialRiderState(seed, 'cruiser', 'tropical');

  let recoveredCount = 0;
  for (let i = 0; i < 160; i++) {
    const ev = stepRiderPhysics(
      rider,
      {
        ...NEUTRAL_INPUT,
        right: recoveredCount === 0,
        jumpPressed: i === 0,
        jumpHeld: i < 18,
      },
      0.016,
      seed,
      [],
      [],
      'multiplayer',
      1200,
      'tropical'
    );
    if (ev.recoveredToTrack) {
      recoveredCount += 1;
      const expectedCenter = getTrackCenterX(rider.z, seed, 'tropical');
      assert.ok(
        Math.abs(rider.x - expectedCenter) < 0.05,
        'Recovered rider X must reset to nearest track centerline point'
      );
      break;
    }
  }

  assert.equal(recoveredCount, 1, 'First off-track jump in multiplayer should recover to track');
  assert.equal(rider.alive, true);
  assert.equal(rider.dnf, false);
  assert.equal(rider.offTrackRecoveries, 1);
});

test('multiplayer: repeatedly leaving track or staying off-track too long forces DNF cleanly', () => {
  const seed = 4242;
  const rider = createInitialRiderState(seed, 'cruiser', 'tropical');

  let recoveries = 0;
  let forcedDnf = false;

  // Continuously jump and steer hard right off the boardwalk until DNF triggers
  for (let i = 0; i < 600; i++) {
    const ev = stepRiderPhysics(
      rider,
      {
        ...NEUTRAL_INPUT,
        right: true,
        jumpPressed: i % 40 === 0,
        jumpHeld: i % 40 < 12,
      },
      0.02,
      seed,
      [],
      [],
      'multiplayer',
      1200,
      'tropical'
    );
    if (ev.recoveredToTrack) recoveries += 1;
    if (ev.forcedDnf) {
      forcedDnf = true;
      break;
    }
  }

  assert.equal(
    recoveries,
    MAX_MP_OFF_TRACK_RECOVERIES,
    'Rider should use up available track recoveries before forced DNF'
  );
  assert.equal(forcedDnf, true, 'Prolonged / repeated off-track must force DNF instead of getting stuck');
  assert.equal(rider.alive, false);
  assert.equal(rider.dnf, true);
  assert.equal(rider.failReason, 'dnf');
});

test('multiplayer: continuous off-track timeout forces DNF if rider remains outside track bounds', () => {
  const seed = 6161;
  const rider = createInitialRiderState(seed, 'cruiser', 'tropical');
  // Simulate already exhausting recoveries and hovering/stuck off-track
  rider.offTrackRecoveries = MAX_MP_OFF_TRACK_RECOVERIES;
  const halfW = getTrackWidth(rider.z, seed, 'tropical') * 0.5;
  rider.x = getTrackCenterX(rider.z, seed, 'tropical') + halfW + 0.85;
  rider.y = 0.6;
  rider.grounded = false;

  let forcedDnf = false;
  const stepsNeeded = Math.ceil((OFF_TRACK_DNF_TIMEOUT + 0.5) / 0.02);
  for (let i = 0; i < stepsNeeded; i++) {
    // Keep rider stuck outside track bounds
    rider.x = getTrackCenterX(rider.z, seed, 'tropical') + halfW + 0.9;
    rider.y = 0.5;
    rider.vy = 0;
    const ev = stepRiderPhysics(
      rider,
      NEUTRAL_INPUT,
      0.02,
      seed,
      [],
      [],
      'multiplayer',
      1200,
      'tropical'
    );
    if (ev.forcedDnf) {
      forcedDnf = true;
      break;
    }
  }

  assert.equal(forcedDnf, true, 'Rider stuck off-track must be force-terminated as DNF');
  assert.equal(rider.alive, false);
  assert.equal(rider.dnf, true);
  assert.equal(rider.failReason, 'dnf');
});

test('multiplayer: stamina depletion and lethal obstacle hit mark rider DNF', () => {
  const seed = 8888;
  const rider = createInitialRiderState(seed, 'cruiser', 'tropical');
  rider.stamina = 0.01;
  rider.elapsedTime = 10;

  stepRiderPhysics(rider, NEUTRAL_INPUT, 0.05, seed, [], [], 'multiplayer', 1200, 'tropical');
  assert.equal(rider.alive, false);
  assert.equal(rider.dnf, true);
  assert.equal(rider.failReason, 'stamina');

  const rider2 = createInitialRiderState(seed, 'cruiser', 'tropical');
  rider2.z = 50;
  rider2.x = getTrackCenterX(50, seed, 'tropical');
  rider2.stamina = 8;
  const hazard: HazardItem = {
    id: 9001,
    z: 50.4,
    laneOffset: 0,
    width: 1.8,
    height: 1.2,
    kind: 'barricade',
    phase: 0,
    triggered: false,
  };
  stepRiderPhysics(rider2, NEUTRAL_INPUT, 0.016, seed, [], [hazard], 'multiplayer', 1200, 'tropical');
  assert.equal(rider2.alive, false);
  assert.equal(rider2.dnf, true);
  assert.equal(rider2.failReason, 'obstacle');
});

test('server room completion rule finishes immediately when all human racers are DNF', () => {
  assert.equal(
    shouldFinishMultiplayerRoom(
      [
        { isBot: false, finished: false, alive: false, dnf: true },
        { isBot: true, finished: false, alive: true, dnf: false },
      ],
      1.8
    ),
    true
  );

  assert.equal(
    shouldFinishMultiplayerRoom(
      [
        { isBot: false, finished: false, alive: false, dnf: true },
        { isBot: false, finished: false, alive: true, dnf: false },
        { isBot: true, finished: false, alive: true, dnf: false },
      ],
      12
    ),
    false
  );

  assert.equal(
    shouldFinishMultiplayerRoom(
      [
        { isBot: false, finished: true, alive: true, dnf: false },
        { isBot: false, finished: false, alive: false, dnf: true },
        { isBot: true, finished: false, alive: true, dnf: false },
      ],
      45
    ),
    true
  );
});

test('sortRaceRankings orders finished > active alive > DNF racers', () => {
  const ranked = sortRaceRankings([
    { id: 'dnf_far', z: 720, alive: false, dnf: true, finished: false, finishTime: null },
    { id: 'alive_mid', z: 540, alive: true, dnf: false, finished: false, finishTime: null },
    { id: 'fin_slow', z: 1200, alive: true, dnf: false, finished: true, finishTime: 61.2 },
    { id: 'dnf_near', z: 210, alive: false, dnf: true, finished: false, finishTime: null },
    { id: 'fin_fast', z: 1200, alive: true, dnf: false, finished: true, finishTime: 57.5 },
  ]);

  assert.deepEqual(
    ranked.map((r) => r.id),
    ['fin_fast', 'fin_slow', 'alive_mid', 'dnf_far', 'dnf_near']
  );
});
