import test from 'node:test';
import assert from 'node:assert/strict';
import { BIKE_TYPES, getBikePreset } from './bikes';
import { createInitialRiderState, stepRiderPhysics } from './physics';
import { TRACK_THEMES, getTrackTheme } from './tracks';
import {
  generateSegmentEntities,
  getSegmentGap,
  getTrackCenterX,
  getTrackElevation,
  getTrackWidth,
} from './trackMath';
import type { FishItem, HazardItem } from './types';

test('bike presets expose 4 distinct bike types with unique active skills', () => {
  assert.equal(BIKE_TYPES.length, 4);
  const skills = new Set(BIKE_TYPES.map((b) => b.skillKind));
  assert.deepEqual(skills, new Set(['magnet', 'nitro', 'takeoff', 'shield']));
  assert.ok(getBikePreset('nitro').physics.speedMul > getBikePreset('cruiser').physics.speedMul);
  assert.ok(getBikePreset('aero').physics.jumpMul > getBikePreset('cruiser').physics.jumpMul);
});

test('Nitro Racer skill triggers high-speed nitro boost and smashes hazards safely', () => {
  const seed = 4242;
  const rider = createInitialRiderState(seed, 'nitro', 'tropical');
  rider.skillCharge = 100;

  const baseSpeed = rider.speed;
  const ev = stepRiderPhysics(
    rider,
    { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false, skillPressed: true },
    0.05,
    seed,
    [],
    [],
    'solo',
    1200
  );
  assert.equal(ev.skillActivated, 'nitro');
  assert.ok(rider.skillTimer > 2.0);
  assert.ok(rider.speed > baseSpeed + 8.0, `expected nitro burst speed, got ${rider.speed}`);

  // Smash right through a barricade during nitro boost without losing stamina
  const bar: HazardItem = {
    id: 501,
    kind: 'barricade',
    z: rider.z + 0.3,
    laneOffset: rider.x - getTrackCenterX(rider.z + 0.3, seed),
    width: 1.5,
    height: 0.9,
    phase: 0,
    triggered: false,
  };
  const smashEv = stepRiderPhysics(
    rider,
    { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false },
    0.02,
    seed,
    [],
    [bar],
    'solo',
    1200
  );
  assert.equal(smashEv.smashedHazard?.id, 501);
  assert.equal(smashEv.hitHazard, null);
});

test('Aero Glider Instant Takeoff launches airborne even over an open boardwalk gap and glides across', () => {
  const seed = 7777;
  const gap = getSegmentGap(3, seed)!;
  assert.ok(gap, 'segment 3 should contain a gap');

  const rider = createInitialRiderState(seed, 'aero', 'tropical');
  rider.z = gap.zStart + 0.5;
  rider.x = getTrackCenterX(rider.z, seed);
  rider.y = -0.1;
  rider.fallingInGap = true;
  rider.grounded = false;
  rider.skillCharge = 100;

  const takeoffEv = stepRiderPhysics(
    rider,
    { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false, skillPressed: true },
    0.04,
    seed,
    [],
    [],
    'solo',
    1200
  );
  assert.equal(takeoffEv.skillActivated, 'takeoff');
  assert.equal(rider.fallingInGap, false);
  assert.ok(rider.vy >= 5.5, `expected instant takeoff upward velocity, got ${rider.vy}`);

  // Glide smoothly over the entire gap while holding jump — must stay aloft yet strictly within viewport-safe ceiling!
  let cleared = false;
  let maxAltSeen = rider.y;
  for (let i = 0; i < 45; i++) {
    const e = stepRiderPhysics(
      rider,
      { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: true },
      0.04,
      seed,
      [],
      [],
      'solo',
      1200
    );
    if (e.clearedGap) cleared = true;
    if (rider.y > maxAltSeen) maxAltSeen = rider.y;
  }
  assert.equal(rider.alive, true);
  assert.equal(cleared, true);
  assert.ok(rider.y >= 1.45, `expected aero glider to remain aloft above hazards, got y=${rider.y}`);
  assert.ok(maxAltSeen <= 2.06, `expected aero glider altitude capped inside viewport (<=2.06m), got ${maxAltSeen}`);
});

test('Cruiser Magnet pulls wide-lane fish and Offroad Shield smashes hazards', () => {
  const seed = 9191;
  const cruiser = createInitialRiderState(seed, 'cruiser', 'tropical');
  cruiser.skillCharge = 100;
  const wideFish: FishItem = {
    id: 88,
    z: cruiser.z + 1.0,
    laneOffset: 3.6, // far outside normal 1.25m pickup radius!
    collected: false,
    colorIndex: 1,
  };
  const ev = stepRiderPhysics(
    cruiser,
    { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false, skillPressed: true },
    0.04,
    seed,
    [wideFish],
    [],
    'solo',
    1200
  );
  assert.equal(ev.skillActivated, 'magnet');
  assert.equal(wideFish.collected, true);

  const offroad = createInitialRiderState(seed, 'offroad', 'tropical');
  offroad.skillCharge = 100;
  const crab: HazardItem = {
    id: 99,
    kind: 'crab',
    z: offroad.z + 0.5,
    laneOffset: 0,
    width: 1.0,
    height: 0.6,
    phase: 0,
    triggered: false,
  };
  const shieldEv = stepRiderPhysics(
    offroad,
    { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false, skillPressed: true },
    0.03,
    seed,
    [],
    [crab],
    'solo',
    1200
  );
  assert.equal(shieldEv.skillActivated, 'shield');
  assert.equal(shieldEv.smashedHazard?.id, 99);
});

test('track themes create distinct elevation, width, fish density, and cruise speeds', () => {
  assert.equal(TRACK_THEMES.length, 4);
  const seed = 31415;

  // Volcano has steeper elevation swings than Tropical
  let tropSpan = 0;
  let volcSpan = 0;
  let tMin = Infinity, tMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (let z = 60; z <= 240; z += 4) {
    const ty = getTrackElevation(z, seed, 'tropical');
    const vy = getTrackElevation(z, seed, 'volcano');
    tMin = Math.min(tMin, ty);
    tMax = Math.max(tMax, ty);
    vMin = Math.min(vMin, vy);
    vMax = Math.max(vMax, vy);
  }
  tropSpan = tMax - tMin;
  volcSpan = vMax - vMin;
  assert.ok(volcSpan > tropSpan * 1.25, `expected volcano elevation span (${volcSpan}) > tropical (${tropSpan})`);

  // Sakura is wider and spawns more fish per segment
  assert.ok(getTrackWidth(120, seed, 'sakura') > getTrackWidth(120, seed, 'tropical'));
  const tropSeg = generateSegmentEntities(4, seed, 'tropical');
  const sakuraSeg = generateSegmentEntities(4, seed, 'sakura');
  assert.ok(sakuraSeg.fish.length > tropSeg.fish.length);

  // Glacier has higher speed bonus
  assert.ok(getTrackTheme('glacier').speedBonus > getTrackTheme('tropical').speedBonus);
});
