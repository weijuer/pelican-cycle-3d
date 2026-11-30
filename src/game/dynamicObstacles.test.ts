import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialRiderState, stepRiderPhysics } from './physics';
import {
  generateSegmentEntities,
  getHazardCollisionProfile,
  getHazardWorldX,
  getHazardWorldYOffset,
  getUnlockedDynamicObstaclesForLevel,
} from './trackMath';
import type { HazardItem } from './types';

test('dynamic obstacles unlock progressively in later levels rather than appearing in Level 1', () => {
  // Opening segments 0..2 stay 100% hazard-free
  assert.equal(generateSegmentEntities(0, 202611).hazards.length, 0);
  assert.equal(generateSegmentEntities(1, 202611).hazards.length, 0);
  assert.equal(generateSegmentEntities(2, 202611).hazards.length, 0);

  // Progression table check
  assert.deepEqual(getUnlockedDynamicObstaclesForLevel(1), []);
  assert.deepEqual(getUnlockedDynamicObstaclesForLevel(2), ['scattered_planks']);
  assert.deepEqual(getUnlockedDynamicObstaclesForLevel(3), ['scattered_planks', 'beach_ball']);
  assert.deepEqual(getUnlockedDynamicObstaclesForLevel(4), ['scattered_planks', 'beach_ball', 'tourist']);

  const dynamicKinds = new Set(['scattered_planks', 'beach_ball', 'tourist']);

  // Level 1 (segments 0..4, 0..99m): zero dynamic obstacles across multiple seeds
  for (const seed of [202611, 1001, 4242, 7777]) {
    for (let seg = 0; seg < 5; seg++) {
      const { hazards } = generateSegmentEntities(seg, seed);
      for (const h of hazards) {
        assert.equal(
          dynamicKinds.has(h.kind),
          false,
          `Level 1 segment ${seg} must not spawn dynamic obstacle ${h.kind}`
        );
      }
    }
  }

  // Level 2 (segments 5..9, 100..199m): introduces scattered_planks, no beach_ball or tourist yet
  let lv2Planks = 0;
  for (const seed of [202611, 1001, 4242, 7777]) {
    for (let seg = 5; seg < 10; seg++) {
      const { hazards } = generateSegmentEntities(seg, seed);
      for (const h of hazards) {
        assert.notEqual(h.kind, 'beach_ball', 'beach_ball should not spawn in Level 2');
        assert.notEqual(h.kind, 'tourist', 'tourist should not spawn in Level 2');
        if (h.kind === 'scattered_planks') lv2Planks++;
      }
    }
  }
  assert.ok(lv2Planks > 0, 'Level 2 should introduce scattered_planks');

  // Level 3 (segments 10..14, 200..299m): introduces beach_ball, still no tourist yet
  let lv3Balls = 0;
  for (const seed of [202611, 1001, 4242, 7777]) {
    for (let seg = 10; seg < 15; seg++) {
      const { hazards } = generateSegmentEntities(seg, seed);
      for (const h of hazards) {
        assert.notEqual(h.kind, 'tourist', 'tourist should not spawn before Level 4');
        if (h.kind === 'beach_ball') lv3Balls++;
      }
    }
  }
  assert.ok(lv3Balls > 0, 'Level 3 should introduce beach_ball');

  // Level 4+ (segments 15..29, 300..599m): full dynamic obstacle roster including tourist NPCs
  const lv4Kinds = new Set<string>();
  for (let seg = 15; seg < 30; seg++) {
    const { hazards } = generateSegmentEntities(seg, 202611);
    for (const h of hazards) {
      lv4Kinds.add(h.kind);
    }
  }
  assert.equal(lv4Kinds.has('scattered_planks'), true, 'Level 4+ should include scattered_planks');
  assert.equal(lv4Kinds.has('beach_ball'), true, 'Level 4+ should include beach_ball');
  assert.equal(lv4Kinds.has('tourist'), true, 'Level 4+ should include tourist NPCs');
});

test('beach_ball bounces and rolls dynamically and tourist NPC strolls laterally across boardwalk', () => {
  const ball: HazardItem = {
    id: 1,
    kind: 'beach_ball',
    z: 60,
    laneOffset: 0,
    width: 0.96,
    height: 0.92,
    phase: 0.4,
    triggered: false,
  };
  const tourist: HazardItem = {
    id: 2,
    kind: 'tourist',
    z: 75,
    laneOffset: 0.5,
    width: 0.88,
    height: 1.38,
    phase: 1.1,
    triggered: false,
  };

  const ballX0 = getHazardWorldX(ball, 202611, 0);
  const ballX1 = getHazardWorldX(ball, 202611, 0.7);
  assert.notEqual(ballX0, ballX1, 'beach ball must roll dynamically across X');

  const ballY0 = getHazardWorldYOffset(ball, 0);
  const ballY1 = getHazardWorldYOffset(ball, 0.35);
  assert.ok(Math.max(ballY0, ballY1) > 0.25, 'beach ball must bounce visibly above the deck');

  const touristX0 = getHazardWorldX(tourist, 202611, 0);
  const touristX1 = getHazardWorldX(tourist, 202611, 1.2);
  assert.notEqual(touristX0, touristX1, 'tourist NPC must stroll dynamically across X');
});

test('colliding with scattered_planks or tourist inflicts slowdown and hitstun stagger that dampens steering', () => {
  const seed = 4242;
  const rider = createInitialRiderState(seed, 'cruiser', 'tropical');
  rider.z = 50;
  const speedBefore = rider.speed;

  const tourist: HazardItem = {
    id: 99,
    kind: 'tourist',
    z: 50.4,
    laneOffset: 0,
    width: 0.88,
    height: 1.38,
    phase: 0,
    triggered: false,
  };
  // Align rider directly into the tourist's dynamic world X
  rider.x = getHazardWorldX(tourist, seed, 0.016);

  const hitEvents = stepRiderPhysics(
    rider,
    { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false },
    0.016,
    seed,
    [],
    [tourist],
    'solo',
    1200
  );

  assert.equal(hitEvents.hitHazard?.kind, 'tourist');
  assert.ok(hitEvents.hitProfile !== null);
  assert.ok(rider.staggerTimer > 0.4, 'tourist impact should trigger noticeable hitstun stagger');
  assert.ok(rider.slowTimer > 1.2, 'tourist impact should trigger slowdown penalty');
  assert.ok(rider.speed < speedBefore * 0.75, 'speed must drop sharply upon impact');

  // Verify steering during stagger is noticeably damped compared to a fresh unstaggered rider
  const freshRider = createInitialRiderState(seed, 'cruiser', 'tropical');
  freshRider.z = 50;
  freshRider.x = rider.x;
  freshRider.speed = rider.speed;

  const steerRight = { left: false, right: true, pointerSteer: null, jumpPressed: false, jumpHeld: false };
  for (let i = 0; i < 6; i++) {
    stepRiderPhysics(rider, steerRight, 0.016, seed, [], [], 'solo', 1200);
    stepRiderPhysics(freshRider, steerRight, 0.016, seed, [], [], 'solo', 1200);
  }
  assert.ok(
    Math.abs(rider.vx) < Math.abs(freshRider.vx) * 0.65,
    'stagger hitstun must dampen steering response'
  );
});

test('activating Nitro cancels stagger/slowdown and smashes cleanly through dynamic obstacles', () => {
  const seed = 4242;
  const rider = createInitialRiderState(seed, 'nitro', 'tropical');
  rider.z = 50;
  rider.staggerTimer = 0.5;
  rider.slowTimer = 1.2;
  rider.skillCharge = 100;

  const planks: HazardItem = {
    id: 101,
    kind: 'scattered_planks',
    z: 50.8,
    laneOffset: 0,
    width: 1.58,
    height: 0.46,
    phase: 0,
    triggered: false,
  };
  rider.x = getHazardWorldX(planks, seed, 0.016);

  const events = stepRiderPhysics(
    rider,
    { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false, skillPressed: true },
    0.016,
    seed,
    [],
    [planks],
    'solo',
    1200
  );

  assert.equal(events.skillActivated, 'nitro');
  assert.equal(rider.staggerTimer, 0, 'Nitro activation clears stagger');
  assert.equal(rider.slowTimer, 0, 'Nitro activation clears slowdown');
  assert.equal(events.smashedHazard?.kind, 'scattered_planks', 'Nitro smashes straight through scattered planks');
  assert.equal(events.hitHazard, null);

  const profile = getHazardCollisionProfile('beach_ball');
  assert.ok(profile.staggerSec >= 0.45 && profile.slowdownSec >= 1.0);
});
