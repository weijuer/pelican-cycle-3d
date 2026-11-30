import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendTrailPoint,
  computeTrailStats,
  generateSegmentEntities,
  getActiveGapAt,
  getLevelInfo,
  getSegmentGap,
  getTrackCenterX,
  getTrackElevation,
  getTrackWidth,
  sortRaceRankings,
} from './trackMath';
import { createInitialRiderState, stepRiderPhysics } from './physics';
import type { ControlInput, TrailPoint } from './types';

const IDLE_INPUT: ControlInput = {
  left: false,
  right: false,
  pointerSteer: null,
  jumpPressed: false,
  jumpHeld: false,
};

test('deterministic seeded track generates identical curves and entities across multiplayer peers', () => {
  const seed = 48291;
  assert.equal(getTrackCenterX(125, seed), getTrackCenterX(125, seed));
  assert.notEqual(getTrackCenterX(125, seed), getTrackCenterX(125, seed + 17));

  const segA = generateSegmentEntities(5, seed);
  const segB = generateSegmentEntities(5, seed);
  assert.deepEqual(segA, segB);
});

test('spawn opening segments are safe and survive the first 3 seconds with zero input', () => {
  const seed = 1024;
  const seg0 = generateSegmentEntities(0, seed);
  const seg1 = generateSegmentEntities(1, seed);
  assert.equal(seg0.hazards.length, 0);
  assert.equal(seg1.hazards.length, 0);
  assert.equal(getSegmentGap(0, seed), null);
  assert.equal(getSegmentGap(1, seed), null);
  assert.equal(getSegmentGap(2, seed), null);
  assert.ok(seg0.fish.length >= 4);
  assert.ok(getTrackWidth(0, seed) >= 5.0);

  const rider = createInitialRiderState(seed);
  const fish = [...seg0.fish, ...seg1.fish, ...generateSegmentEntities(2, seed).fish];
  const hazards = [...seg0.hazards, ...seg1.hazards];

  for (let i = 0; i < 180; i++) {
    stepRiderPhysics(rider, IDLE_INPUT, 1 / 60, seed, fish, hazards, 'solo', 1200);
  }
  assert.equal(rider.alive, true);
  assert.ok(rider.z > 35, `Expected rider to advance > 35m, got ${rider.z}`);
  assert.ok(rider.fishCount >= 3, 'Opening straight line should auto-collect welcoming fish');
});

test('boardwalk undulations create noticeable elevation hills after opening 40m', () => {
  const seed = 202611;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let z = 60; z <= 300; z += 4) {
    const y = getTrackElevation(z, seed);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  assert.ok(maxY - minY >= 1.5, `Expected noticeable boardwalk undulations (>= 1.5m), got ${(maxY - minY).toFixed(2)}m`);
  assert.ok(minY >= 0.9, 'Boardwalk should stay cleanly above beach sand');
});

test('boardwalk gaps drop un-jumping riders in solo mode and reward leaping riders with gapsCleared', () => {
  const seed = 202611;
  const gap = getSegmentGap(3, seed);
  assert.ok(gap !== null, 'Segment 3 should spawn a deterministic first gap');
  assert.ok(getActiveGapAt((gap.zStart + gap.zEnd) * 0.5, seed) !== null);

  // Rider 1 rides straight into the gap without jumping -> falls in!
  const riderFall = createInitialRiderState(seed);
  riderFall.z = gap.zStart - 2.0;
  riderFall.x = getTrackCenterX(riderFall.z, seed);
  for (let i = 0; i < 60 && riderFall.alive; i++) {
    stepRiderPhysics(riderFall, IDLE_INPUT, 1 / 60, seed, [], [], 'solo', 1200);
  }
  assert.equal(riderFall.alive, false);
  assert.equal(riderFall.failReason, 'gap');

  // Rider 2 jumps right before the gap lip -> leaps across cleanly!
  const riderLeap = createInitialRiderState(seed);
  riderLeap.z = gap.zStart - 1.2;
  riderLeap.x = getTrackCenterX(riderLeap.z, seed);
  stepRiderPhysics(
    riderLeap,
    { ...IDLE_INPUT, jumpPressed: true, jumpHeld: true },
    1 / 60,
    seed,
    [],
    [],
    'solo',
    1200
  );
  for (let i = 0; i < 60; i++) {
    stepRiderPhysics(
      riderLeap,
      { ...IDLE_INPUT, jumpHeld: true },
      1 / 60,
      seed,
      [],
      [],
      'solo',
      1200
    );
  }
  assert.equal(riderLeap.alive, true, 'Jumping pelican should safely clear boardwalk gap');
  assert.equal(riderLeap.gapsCleared, 1, 'Clearing a boardwalk gap should increment gapsCleared');
});

test('level progression updates level number, 5 dots, and ramps base speed', () => {
  const lv1Start = getLevelInfo(0);
  assert.equal(lv1Start.level, 1);
  assert.equal(lv1Start.progressDots, 0);

  const lv1Mid = getLevelInfo(65);
  assert.equal(lv1Mid.level, 1);
  assert.equal(lv1Mid.progressDots, 3);

  const lv4 = getLevelInfo(317);
  assert.equal(lv4.level, 4);
  assert.ok(lv4.baseSpeed > lv1Start.baseSpeed);
});

test('jumping clears a low barricade while colliding drains stamina', () => {
  const seed = 777;
  const riderJump = createInitialRiderState(seed);
  const riderHit = createInitialRiderState(seed);

  const barricadeA = {
    id: 1,
    kind: 'barricade' as const,
    z: 4,
    laneOffset: 0,
    width: 1.6,
    height: 0.85,
    phase: 0,
    triggered: false,
  };
  const barricadeB = { ...barricadeA, id: 2 };

  // Trigger jump immediately on frame 0
  stepRiderPhysics(
    riderJump,
    { ...IDLE_INPUT, jumpPressed: true, jumpHeld: true },
    1 / 60,
    seed,
    [],
    [barricadeA],
    'solo',
    1200
  );
  for (let i = 0; i < 25; i++) {
    stepRiderPhysics(
      riderJump,
      { ...IDLE_INPUT, jumpHeld: true },
      1 / 60,
      seed,
      [],
      [barricadeA],
      'solo',
      1200
    );
  }
  assert.equal(barricadeA.triggered, false, 'Jumping pelican should clear barricade');

  // Rider without jumping hits barricade
  for (let i = 0; i < 25; i++) {
    stepRiderPhysics(riderHit, IDLE_INPUT, 1 / 60, seed, [], [barricadeB], 'solo', 1200);
  }
  assert.equal(barricadeB.triggered, true, 'Grounded pelican should hit barricade');
  assert.ok(riderHit.stamina < 75, 'Obstacle hit should reduce stamina');
});

test('trajectory point sampling filters tiny jitters and computes ride stats', () => {
  let trail: TrailPoint[] = [];
  trail = appendTrailPoint(trail, { x: 0, z: 0, y: 0, speed: 15, t: 0 });
  trail = appendTrailPoint(trail, { x: 0.1, z: 0.2, y: 0, speed: 15, t: 0.02 }); // ignored (<0.85m)
  assert.equal(trail.length, 1);

  trail = appendTrailPoint(trail, { x: 1.5, z: 10, y: 0, speed: 20, t: 0.6 });
  trail = appendTrailPoint(trail, { x: -0.5, z: 22, y: 0, speed: 25, t: 1.2 });
  assert.equal(trail.length, 3);

  const stats = computeTrailStats(trail);
  assert.ok(stats.totalDistance >= 22);
  assert.equal(stats.maxSpeedKmh, 90); // 25 * 3.6
  assert.ok(stats.totalSwerve >= 3);
});

test('multiplayer race rankings prioritize finishTime then distance', () => {
  const ranked = sortRaceRankings([
    { id: 'p1', z: 980, finished: false, finishTime: null },
    { id: 'p2', z: 1205, finished: true, finishTime: 58.4 },
    { id: 'p3', z: 1202, finished: true, finishTime: 56.1 },
    { id: 'p4', z: 1120, finished: false, finishTime: null },
  ]);
  assert.deepEqual(
    ranked.map((r) => r.id),
    ['p3', 'p2', 'p4', 'p1']
  );
});
