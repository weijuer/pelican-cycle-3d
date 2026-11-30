import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSuddenWeatherEventState,
  forceSuddenWeatherEvent,
  getWeatherEventModifiers,
  stepSuddenWeatherEvent,
} from './weatherEvents';
import { createInitialRiderState, stepRiderPhysics } from './physics';
import { getTrackCenterX } from './trackMath';
import type { ControlInput } from './types';

test('Sudden weather events never trigger during early Level 1 (< 120m)', () => {
  const state = createSuddenWeatherEventState();
  for (let i = 0; i < 40; i++) {
    const res = stepSuddenWeatherEvent(state, 0.5, 95, 1, true, () => 0.2);
    assert.equal(res.started, null);
    assert.equal(state.activeKind, 'none');
    assert.equal(res.modifiers.lateralForce, 0);
    assert.equal(res.modifiers.dragMultiplier, 1.0);
  }
});

test('Gale event triggers after cooldown at >= 120m, applies crosswind & drag, and increments survived count on end', () => {
  const state = createSuddenWeatherEventState();
  state.cooldownSec = 0.2;

  // rng() = 0.1 -> < 0.54 chooses 'gale', < 0.5 chooses windDirection -1
  const startRes = stepSuddenWeatherEvent(state, 0.3, 180, 2, true, () => 0.1);
  assert.equal(startRes.started, 'gale');
  assert.equal(state.activeKind, 'gale');
  assert.equal(state.windDirection, -1);

  // Advance 1.5s so intensity reaches full 1.0
  const midRes = stepSuddenWeatherEvent(state, 1.5, 220, 2, true, () => 0.1);
  assert.ok(state.intensity > 0.9, 'Gale intensity should ramp smoothly to full strength');
  assert.ok(midRes.modifiers.lateralForce < -2.5, 'Gale should push laterally in windDirection');
  assert.ok(midRes.modifiers.dragMultiplier < 0.9, 'Gale should increase aerodynamic headwind drag');
  assert.ok(midRes.modifiers.windAudioBoost > 0.7, 'Gale should boost procedural wind audio');
  assert.equal(midRes.modifiers.fogFarOverride, null);

  // Advance until the gale finishes
  let endedKind = null;
  for (let i = 0; i < 40; i++) {
    const step = stepSuddenWeatherEvent(state, 0.5, 260, 2, true, () => 0.5);
    if (step.ended) {
      endedKind = step.ended;
      break;
    }
  }
  assert.equal(endedKind, 'gale');
  assert.equal(state.activeKind, 'none');
  assert.equal(state.intensity, 0);
  assert.equal(state.eventsSurvived, 1);
  assert.ok(state.cooldownSec >= 12);
});

test('Dense Sea Fog event overrides fog visibility inward and increases damp rolling resistance', () => {
  const state = createSuddenWeatherEventState();
  const mods = forceSuddenWeatherEvent(state, 'fog', 1, 8.0);

  assert.equal(state.activeKind, 'fog');
  assert.equal(mods.fogNearOverride, 16);
  assert.equal(mods.fogFarOverride, 74);
  assert.equal(mods.lateralForce, 0);
  assert.ok(mods.dragMultiplier < 0.95 && mods.dragMultiplier > 0.85);
});

test('stepRiderPhysics responds measurably to gale crosswind lateral push and drag', () => {
  const seed = 404;
  const idle: ControlInput = { left: false, right: false, pointerSteer: null, jumpPressed: false, jumpHeld: false };

  const calmRider = createInitialRiderState(seed);
  const galeRider = createInitialRiderState(seed);
  calmRider.z = 6;
  galeRider.z = 6;
  calmRider.x = getTrackCenterX(6, seed);
  galeRider.x = getTrackCenterX(6, seed);

  const galeState = createSuddenWeatherEventState();
  const galeMods = forceSuddenWeatherEvent(galeState, 'gale', 1, 10);

  for (let i = 0; i < 20; i++) {
    stepRiderPhysics(calmRider, idle, 0.03, seed, [], [], 'solo', 1200, 'tropical');
    stepRiderPhysics(galeRider, idle, 0.03, seed, [], [], 'solo', 1200, 'tropical', galeMods);
  }

  assert.ok(
    galeRider.x - calmRider.x > 0.45,
    `Positive crosswind should drift rider right (+x); got delta ${(galeRider.x - calmRider.x).toFixed(3)}`
  );
  assert.ok(
    galeRider.speed < calmRider.speed,
    `Gale drag should reduce forward speed (${galeRider.speed.toFixed(2)} < ${calmRider.speed.toFixed(2)})`
  );
  assert.deepEqual(getWeatherEventModifiers(createSuddenWeatherEventState()).lateralForce, 0);
});
