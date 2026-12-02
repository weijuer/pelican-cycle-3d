import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canEmitDynamicSfx,
  computeBoostSfxRecipe,
  computeCollisionSfxRecipe,
  computeJumpSfxRecipe,
  computeLandingSfxRecipe,
  computeMasterGainTarget,
  parseStoredMutePreference,
} from './dynamicSfx';
import { createInitialRiderState, stepRiderPhysics } from './physics';
import { getHazardWorldX, getTrackCenterX } from './trackMath';
import type { ControlInput, HazardItem } from './types';

const IDLE_INPUT: ControlInput = {
  left: false,
  right: false,
  pointerSteer: null,
  jumpPressed: false,
  jumpHeld: false,
  skillPressed: false,
};

test('boost SFX dynamically scales pitch, filter cutoff, and gain with speed, combo, and boost kind', () => {
  const slowSmooth = computeBoostSfxRecipe({ kind: 'smooth', speed: 14, combo: 1 });
  const fastSmooth = computeBoostSfxRecipe({ kind: 'smooth', speed: 32, combo: 14 });
  const nitroBoost = computeBoostSfxRecipe({ kind: 'nitro', speed: 30, combo: 8 });
  const goldenBoost = computeBoostSfxRecipe({ kind: 'golden', speed: 28, combo: 12 });

  assert.ok(fastSmooth.pitchScale > slowSmooth.pitchScale, 'higher speed/combo raises boost pitch');
  assert.ok(fastSmooth.whooshFilterEnd > slowSmooth.whooshFilterEnd, 'higher speed widens turbine filter sweep');
  assert.ok(fastSmooth.whooshGain > slowSmooth.whooshGain, 'higher speed increases whoosh intensity');

  assert.equal(nitroBoost.waveform, 'sawtooth');
  assert.ok(nitroBoost.subThumpGain > slowSmooth.subThumpGain, 'nitro ignition packs stronger sub-thump');
  assert.ok(goldenBoost.chordNotes.length >= 5, 'golden boost plays multi-note fanfare chord');
});

test('landing SFX scales thump impact and suspension rattle with downward velocity, airTime, and surface', () => {
  const lightHop = computeLandingSfxRecipe({
    impactSpeed: 4.0,
    airTime: 0.2,
    smooth: false,
    speed: 16,
    theme: 'tropical',
  });
  const heavyDrop = computeLandingSfxRecipe({
    impactSpeed: 15.2,
    airTime: 1.05,
    smooth: false,
    speed: 24,
    theme: 'tropical',
  });
  const glacierDrop = computeLandingSfxRecipe({
    impactSpeed: 12.0,
    airTime: 0.85,
    smooth: false,
    speed: 24,
    theme: 'glacier',
  });
  const smoothDrop = computeLandingSfxRecipe({
    impactSpeed: 10.5,
    airTime: 0.65,
    smooth: true,
    speed: 26,
    theme: 'sakura',
  });

  assert.ok(heavyDrop.thumpGain > lightHop.thumpGain * 1.8, 'hard landing produces stronger thump');
  assert.ok(heavyDrop.thumpFreqEnd < lightHop.thumpFreqEnd, 'hard landing drops sub pitch deeper');
  assert.equal(lightHop.suspensionTwangGain, 0, 'light hop has no heavy fork rattle');
  assert.ok(heavyDrop.suspensionTwangGain > 0.04, 'heavy landing triggers bike fork twang');
  assert.ok(
    glacierDrop.surfaceFilterFreq > heavyDrop.surfaceFilterFreq * 2.5,
    'glacier ice landing has much brighter crisp surface noise than tropical wood'
  );
  assert.equal(heavyDrop.smoothSparkleNotes.length, 0);
  assert.ok(smoothDrop.smoothSparkleNotes.length >= 3, 'smooth landing adds sparkling boost notes');
});

test('collision SFX differentiates obstacle materials, impact speed, and fish bounce-out accent', () => {
  const ballLow = computeCollisionSfxRecipe({ kind: 'beach_ball', impactSpeed: 10, fishBouncedOut: false });
  const ballHigh = computeCollisionSfxRecipe({ kind: 'beach_ball', impactSpeed: 28, fishBouncedOut: true });
  const planks = computeCollisionSfxRecipe({ kind: 'scattered_planks', impactSpeed: 20, fishBouncedOut: true });
  const tourist = computeCollisionSfxRecipe({ kind: 'tourist', impactSpeed: 22, fishBouncedOut: true });
  const smash = computeCollisionSfxRecipe({ kind: 'smash', impactSpeed: 26, fishBouncedOut: false });
  const water = computeCollisionSfxRecipe({ kind: 'water', impactSpeed: 18, fishBouncedOut: false });

  assert.ok(ballLow.bodyFreqEnd > ballLow.bodyFreqStart, 'beach ball collision bends pitch upward like rubber boing');
  assert.ok(ballHigh.intensity > ballLow.intensity, 'higher impact speed raises collision intensity');
  assert.equal(ballLow.fishPopAccent, false);
  assert.equal(ballHigh.fishPopAccent, true);

  assert.equal(planks.clatterDelays.length, 3, 'scattered planks trigger staggered multi-tap wood clatter');
  assert.ok(tourist.bodyGain >= planks.bodyGain, 'tourist slam is heavier than planks');
  assert.equal(tourist.accentFreqs.length, 2, 'tourist collision includes double-tone horn alert');
  assert.ok(smash.accentFreqs.length >= 3, 'power smash plays triumphant chord accent');
  assert.ok(water.noiseDuration >= 0.3, 'water plunge produces sustained splash noise');
});

test('jump SFX differentiates ramp launches from standard hops', () => {
  const normalHop = computeJumpSfxRecipe({ takeoffVy: 11.4, speed: 16, isRampLaunch: false });
  const rampLaunch = computeJumpSfxRecipe({ takeoffVy: 13.0, speed: 26, isRampLaunch: true });

  assert.equal(normalHop.kickboardGain, 0);
  assert.ok(rampLaunch.kickboardGain > 0.1, 'ramp launch adds kickboard resonance');
  assert.ok(rampLaunch.whooshGain > normalHop.whooshGain, 'ramp launch adds stronger air whoosh');
  assert.ok(rampLaunch.sweepEnd > normalHop.sweepEnd, 'ramp launch sweeps higher');
});

test('mute gating and preference persistence strictly silence dynamic SFX when muted', () => {
  assert.equal(computeMasterGainTarget(true), 0);
  assert.equal(computeMasterGainTarget(false), 1);

  assert.equal(canEmitDynamicSfx(true, true, 1000, 0), false, 'muted engine never emits SFX');
  assert.equal(canEmitDynamicSfx(false, false, 1000, 0), false, 'locked audio context never emits SFX');
  assert.equal(canEmitDynamicSfx(false, true, 1010, 1000, 30), false, 'respects anti-clipping cooldown');
  assert.equal(canEmitDynamicSfx(false, true, 1040, 1000, 30), true, 'emits cleanly when unmuted and unlocked');

  assert.equal(parseStoredMutePreference('1'), true);
  assert.equal(parseStoredMutePreference('true'), true);
  assert.equal(parseStoredMutePreference('0'), false);
  assert.equal(parseStoredMutePreference(null), false);
});

test('stepRiderPhysics exposes real landingImpactSpeed, landingAirTime, jumpTakeoffVy, and collisionSpeed', () => {
  const seed = 4242;
  const rider = createInitialRiderState(seed, 'cruiser', 'tropical');

  // 1. Trigger a jump and verify takeoff velocity is captured
  const jumpEv = stepRiderPhysics(
    rider,
    { ...IDLE_INPUT, jumpPressed: true, jumpHeld: true },
    0.016,
    seed,
    [],
    [],
    'solo',
    1200,
    'tropical'
  );
  assert.equal(jumpEv.jumped, true);
  assert.ok(jumpEv.jumpTakeoffVy > 8, 'jumpTakeoffVy captures vertical takeoff impulse');

  // 2. Step until rider lands and verify impact speed & airTime are captured before reset
  let landedEv = jumpEv;
  for (let i = 0; i < 90; i++) {
    rider.x = getTrackCenterX(rider.z, seed, 'tropical');
    const ev = stepRiderPhysics(rider, IDLE_INPUT, 0.016, seed, [], [], 'solo', 1200, 'tropical');
    if (ev.landed) {
      landedEv = ev;
      break;
    }
  }
  assert.equal(landedEv.landed, true);
  assert.ok(landedEv.landingImpactSpeed > 5, 'landingImpactSpeed preserves pre-touchdown downward speed');
  assert.ok(landedEv.landingAirTime > 0.3, 'landingAirTime preserves airtime before reset');

  // 3. Collide with a beach ball and verify pre-impact collisionSpeed is captured
  rider.z = 120;
  rider.y = 0;
  rider.grounded = true;
  rider.speed = 21.5;
  rider.invulnTimer = 0;
  const ball: HazardItem = {
    id: 9001,
    kind: 'beach_ball',
    z: 120.3,
    laneOffset: 0,
    width: 1.6,
    height: 1.1,
    phase: 0,
    triggered: false,
  };
  rider.x = getHazardWorldX(ball, seed, rider.elapsedTime + 0.016, 'tropical');
  const hitEv = stepRiderPhysics(rider, IDLE_INPUT, 0.016, seed, [], [ball], 'solo', 1200, 'tropical');
  assert.equal(hitEv.hitHazard?.kind, 'beach_ball');
  assert.ok(hitEv.collisionSpeed >= 18, 'collisionSpeed captures pre-slowdown speed at impact');
});
