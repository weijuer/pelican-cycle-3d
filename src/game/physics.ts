import { getBikePreset, type BikeSkillKind, type BikeTypeId } from './bikes';
import { getTrackTheme, type TrackThemeId } from './tracks';
import {
  findNearestSafeTrackPoint,
  getActiveGapAt,
  getHazardCollisionProfile,
  getHazardWorldX,
  getLevelInfo,
  getSegmentGap,
  getTrackCenterX,
  getTrackSlopeX,
  getTrackSlopeY,
  getTrackWidth,
  SEGMENT_LENGTH,
  type HazardCollisionProfile,
} from './trackMath';
import type { ControlInput, FishItem, GameMode, HazardItem, RiderPhysicsState } from './types';
import {
  NEUTRAL_WEATHER_EVENT_MODIFIERS,
  type WeatherEventPhysicsModifiers,
} from './weatherEvents';

export const GRAVITY = 27.5;
export const JUMP_VELOCITY = 11.4; // generous hop height to comfortably leap 3.4m..5.1m gaps
export const BOOST_DURATION = 1.9;
export const BOOST_SPEED_BONUS = 7.5;
export const NITRO_SPEED_BONUS = 11.5;
export const TAKEOFF_FLIGHT_SPEED_BONUS = 4.2;
export const SHIELD_SPEED_BONUS = 3.2;
export const GOLDEN_DURATION = 8.5;
export const GOLDEN_SPEED_BONUS = 6.2;
export const GOLDEN_CHARGE_PER_FISH = 5.5; // ~18 fish fills Golden Fever!
export const STAMINA_DRAIN_PER_SEC = 4.6;
export const FISH_STAMINA_REFILL = 11.5;

// Multiplayer off-track recovery & forced DNF thresholds
export const MAX_MP_OFF_TRACK_RECOVERIES = 2;
export const OFF_TRACK_RECOVERY_DELAY = 0.72; // seconds off-track before snapping back to nearest safe track point
export const OFF_TRACK_DNF_TIMEOUT = 2.4; // continuous off-track seconds before forcing DNF
export const OFF_TRACK_POST_RECOVERY_DNF_DELAY = 0.85; // off-track grace after exhausting recoveries before DNF
export const TOTAL_OFF_TRACK_DNF_LIMIT = 4.2; // cumulative off-track time cap before forcing DNF

export function createInitialRiderState(
  trackSeed: number,
  bikeType: BikeTypeId = 'cruiser',
  themeId: TrackThemeId = 'tropical'
): RiderPhysicsState {
  const bike = getBikePreset(bikeType);
  const theme = getTrackTheme(themeId);
  const startSpeed = (14.5 + theme.speedBonus) * bike.physics.speedMul;
  return {
    z: 0,
    x: getTrackCenterX(0, trackSeed, themeId),
    y: 0,
    vy: 0,
    vx: 0,
    speed: startSpeed,
    boostTimer: 0,
    stamina: 100,
    fishCount: 0,
    combo: 0,
    maxComboReached: 0,
    comboTimer: 0,
    gapsCleared: 0,
    rampJumps: 0,
    lastGapSegmentCleared: -1,
    fallingInGap: false,
    goldenGauge: 0,
    goldenTimer: 0,
    bikeType,
    skillCharge: 65, // generous starting charge so players quickly enjoy Nitro / Instant Takeoff!
    skillTimer: 0,
    skillDuration: bike.skillDuration,
    airTime: 0,
    lean: 0,
    steerAngle: 0,
    pedalPhase: 0,
    grounded: true,
    coyoteTimer: 0.12,
    jumpBufferTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    staggerTimer: 0,
    slowTimer: 0,
    offTrackTimer: 0,
    totalOffTrackTime: 0,
    offTrackRecoveries: 0,
    alive: true,
    dnf: false,
    finished: false,
    finishTime: null,
    failReason: null,
    maxSpeedReached: startSpeed,
    elapsedTime: 0,
  };
}

export interface StepEvents {
  collectedFish: FishItem[];
  jumped: boolean;
  jumpTakeoffVy: number;
  landed: boolean;
  landingImpactSpeed: number;
  landingAirTime: number;
  smoothLanding: boolean;
  boosted: boolean;
  rampLaunched: boolean;
  goldenTriggered: boolean;
  skillActivated: BikeSkillKind | null;
  hitHazard: HazardItem | null;
  hitProfile: HazardCollisionProfile | null;
  smashedHazard: HazardItem | null;
  collisionSpeed: number;
  fishBouncedOut: boolean;
  levelUp: number | null;
  fellOff: boolean;
  fellInGap: boolean;
  recoveredToTrack: boolean;
  forcedDnf: boolean;
  clearedGap: boolean;
  reachedFinish: boolean;
}

/**
 * Pure deterministic physics & gameplay step for the pelican rider,
 * supporting 4 bike types with active special abilities (Magnet, Nitro Boost,
 * Instant Takeoff Flight, Offroad Shield) and 4 coastal track themes.
 */
export function stepRiderPhysics(
  state: RiderPhysicsState,
  input: ControlInput,
  rawDt: number,
  trackSeed: number,
  fishItems: FishItem[],
  hazards: HazardItem[],
  mode: GameMode,
  raceGoal: number,
  themeId: TrackThemeId = 'tropical',
  weatherMods: WeatherEventPhysicsModifiers = NEUTRAL_WEATHER_EVENT_MODIFIERS
): StepEvents {
  const events: StepEvents = {
    collectedFish: [],
    jumped: false,
    jumpTakeoffVy: 0,
    landed: false,
    landingImpactSpeed: 0,
    landingAirTime: 0,
    smoothLanding: false,
    boosted: false,
    rampLaunched: false,
    goldenTriggered: false,
    skillActivated: null,
    hitHazard: null,
    hitProfile: null,
    smashedHazard: null,
    collisionSpeed: 0,
    fishBouncedOut: false,
    levelUp: null,
    fellOff: false,
    fellInGap: false,
    recoveredToTrack: false,
    forcedDnf: false,
    clearedGap: false,
    reachedFinish: false,
  };

  if (!state.alive || state.finished) return events;

  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  const bike = getBikePreset(state.bikeType);
  const theme = getTrackTheme(themeId);
  const prevZ = state.z;
  const prevLevel = getLevelInfo(state.z).level;
  state.elapsedTime += dt;

  // Timers & active bike skill lifecycle
  if (state.boostTimer > 0) state.boostTimer = Math.max(0, state.boostTimer - dt);
  if (state.goldenTimer > 0) {
    state.goldenTimer = Math.max(0, state.goldenTimer - dt);
    state.stamina = Math.min(100, state.stamina + 24 * dt);
    if (state.goldenTimer === 0) {
      state.goldenGauge = 0;
    }
  }
  if (state.skillTimer > 0) {
    state.skillTimer = Math.max(0, state.skillTimer - dt);
  } else {
    state.skillCharge = Math.min(100, state.skillCharge + bike.skillPassiveChargePerSec * dt);
  }

  // Trigger bike special skill when charged (Shift / E / Skill button)
  if (input.skillPressed && state.skillCharge >= 100 && state.skillTimer <= 0) {
    state.skillCharge = 0;
    state.skillTimer = bike.skillDuration;
    state.skillDuration = bike.skillDuration;
    // Activating any bike skill cleanly breaks out of hitstun & slowdown!
    state.staggerTimer = 0;
    state.slowTimer = 0;
    events.skillActivated = bike.skillKind;

    if (bike.skillKind === 'nitro') {
      state.speed += 9.5;
      state.stamina = Math.min(100, state.stamina + 14);
    } else if (bike.skillKind === 'takeoff') {
      // Instant Takeoff: crisp controlled lift that clears boardwalk gaps & obstacles while staying inside camera frame!
      state.y = Math.max(state.y, 0.28);
      state.vy = Math.max(6.8, Math.min(8.6, state.vy + 6.8));
      state.grounded = false;
      state.fallingInGap = false;
      state.stamina = Math.min(100, state.stamina + 10);
    } else if (bike.skillKind === 'shield') {
      state.stamina = Math.min(100, state.stamina + 15);
    } else if (bike.skillKind === 'magnet') {
      state.stamina = Math.min(100, state.stamina + 12);
    }
  }

  const skillActive = state.skillTimer > 0;
  const nitroActive = skillActive && bike.skillKind === 'nitro';
  const takeoffActive = skillActive && bike.skillKind === 'takeoff';
  const magnetActive = skillActive && bike.skillKind === 'magnet';
  const shieldActive = skillActive && bike.skillKind === 'shield';

  if (magnetActive) {
    state.stamina = Math.min(100, state.stamina + 9 * dt);
  }

  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.hitFlashTimer > 0) state.hitFlashTimer = Math.max(0, state.hitFlashTimer - dt);
  if (state.staggerTimer > 0) state.staggerTimer = Math.max(0, state.staggerTimer - dt);
  if (state.slowTimer > 0) state.slowTimer = Math.max(0, state.slowTimer - dt);
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) state.combo = 0;
  }

  // Forward speed (downhill undulation adds momentum, post-collision slowTimer noticeably reduces cruise speed!)
  const levelInfo = getLevelInfo(state.z);
  const slopeY = getTrackSlopeY(state.z, trackSeed, themeId);
  const rawSlopeDelta = -slopeY * 9.5;
  const slopeSpeedDelta =
    rawSlopeDelta < 0
      ? Math.max(-1.8, rawSlopeDelta * bike.physics.slopeResistMul)
      : Math.min(2.6, rawSlopeDelta);

  const slowMul =
    state.slowTimer > 0 && !nitroActive && state.boostTimer <= 0 && state.goldenTimer <= 0
      ? 0.58
      : 1.0;

  // Sudden weather resistance (gale headwind / damp sea fog) — Nitro & Golden power straight through!
  const weatherDragMul =
    nitroActive || state.goldenTimer > 0 ? 1.0 : weatherMods.dragMultiplier;

  const targetSpeed =
    ((levelInfo.baseSpeed + theme.speedBonus) * bike.physics.speedMul + slopeSpeedDelta) *
      slowMul *
      weatherDragMul +
    (state.boostTimer > 0 ? BOOST_SPEED_BONUS : 0) +
    (nitroActive ? NITRO_SPEED_BONUS : 0) +
    (takeoffActive ? TAKEOFF_FLIGHT_SPEED_BONUS : 0) +
    (shieldActive ? SHIELD_SPEED_BONUS : 0) +
    (state.goldenTimer > 0 ? GOLDEN_SPEED_BONUS : 0) +
    Math.min(3.2, state.combo * 0.14);

  const speedLerp = 1 - Math.exp(-(nitroActive ? 10.5 : 5.5) * dt);
  state.speed += (targetSpeed - state.speed) * speedLerp;
  if (state.speed > state.maxSpeedReached) state.maxSpeedReached = state.speed;

  // Steering intent (-1 left, +1 right), damped during hitstun (staggerTimer > 0)
  let steerIntent = 0;
  if (input.left) steerIntent -= 1;
  if (input.right) steerIntent += 1;
  if (input.pointerSteer !== null && Math.abs(input.pointerSteer) > 0.01) {
    steerIntent = Math.max(-1.25, Math.min(1.25, input.pointerSteer));
  }
  const staggerActive = state.staggerTimer > 0;
  if (staggerActive) {
    steerIntent *= 0.22;
  }

  const slopeX = getTrackSlopeX(state.z, trackSeed, themeId);
  const curveFollowSpeed = slopeX * state.speed;
  const maxLateralSpeed = 9.4 * bike.physics.lateralMul;

  // Crosswind gale pushes the rider laterally (slightly softened by Offroad Shield / Golden)
  const windPush =
    state.goldenTimer > 0 || shieldActive
      ? weatherMods.lateralForce * 0.25
      : weatherMods.lateralForce;

  const desiredVx =
    (steerIntent !== 0
      ? steerIntent * maxLateralSpeed + curveFollowSpeed * 0.45
      : curveFollowSpeed * (state.z < 30 ? 0.95 : 0.62)) + windPush;

  const steerResponse = staggerActive ? 4.5 : steerIntent !== 0 ? 14 : 8;
  state.vx += (desiredVx - state.vx) * (1 - Math.exp(-steerResponse * dt));

  // Integrate forward & lateral movement
  state.z += state.speed * dt;
  state.x += state.vx * dt;
  state.pedalPhase += state.speed * dt * 1.45;

  // Smooth roll lean & handlebar turn angle (with visible hitstun shudder during stagger!)
  const staggerWobble = staggerActive ? Math.sin(state.elapsedTime * 38) * 0.28 : 0;
  const targetLean = Math.max(
    -0.65,
    Math.min(0.65, -steerIntent * 0.36 - (state.vx - curveFollowSpeed) * 0.025 + staggerWobble)
  );
  state.lean += (targetLean - state.lean) * (1 - Math.exp(-12 * dt));
  state.steerAngle += (steerIntent * 0.32 + staggerWobble * 0.8 - state.steerAngle) * (1 - Math.exp(-14 * dt));

  // Check if currently over an open boardwalk gap (空档)
  const activeGap = getActiveGapAt(state.z, trackSeed, themeId);

  // Jump buffering & generous coyote time (lets players jump right at the lip of a gap!)
  if (input.jumpPressed) {
    state.jumpBufferTimer = 0.14;
  } else if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.grounded && !activeGap) {
    state.coyoteTimer = 0.13;
  } else if (state.coyoteTimer > 0) {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0 && !state.fallingInGap) {
    state.vy = JUMP_VELOCITY * bike.physics.jumpMul;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.jumped = true;
    events.jumpTakeoffVy = state.vy;
  }

  // Variable jump cut if jump key released early while ascending (disabled during Takeoff Flight)
  if (!input.jumpHeld && state.vy > 4.5 && state.boostTimer <= 0 && !takeoffActive) {
    state.vy *= 0.88;
  }

  // Vertical physics with real boardwalk gap drop-through & Instant Takeoff gliding flight!
  if (activeGap && state.y <= 0.02 && state.vy <= 0 && !state.fallingInGap && !takeoffActive) {
    // Stepped off the ledge into the open gap without jumping!
    state.grounded = false;
    state.fallingInGap = true;
  }

  if (!state.grounded || state.y !== 0 || state.vy !== 0 || takeoffActive) {
    state.airTime += dt;
    if (takeoffActive) {
      // Controlled low-altitude aerial glide (~1.65m cruise, hard-capped <= 2.05m) so glider stays cleanly inside viewport!
      const cruiseAlt = input.jumpHeld ? 1.9 : 1.65;
      const maxAlt = 2.05;
      const altErr = cruiseAlt - state.y;
      const desiredVy = Math.max(-2.6, Math.min(6.4, altErr * 5.2));
      state.vy += (desiredVy - state.vy) * (1 - Math.exp(-9.5 * dt));
      state.y += state.vy * dt;
      if (state.y > maxAlt) {
        state.y = maxAlt;
        if (state.vy > 0) state.vy = 0;
      }
    } else {
      const airGravMul = input.jumpHeld && state.vy < 0 ? bike.physics.glideGravityMul : 1.0;
      state.vy -= GRAVITY * airGravMul * dt;
      state.y += state.vy * dt;
    }

    if (!activeGap && !state.fallingInGap && !takeoffActive && state.y <= 0) {
      const landCenter = getTrackCenterX(state.z, trackSeed, themeId);
      const landHalfW = getTrackWidth(state.z, trackSeed, themeId) * 0.5;
      if (Math.abs(state.x - landCenter) > landHalfW + 0.38) {
        // Jumped sideways off the boardwalk and dropped below deck height
        if (mode === 'solo') {
          state.alive = false;
          state.failReason = 'water';
          events.collisionSpeed = state.speed;
          events.fellOff = true;
          return events;
        }
        // In multiplayer: let gravity pull rider off the deck so off-track recovery / DNF watchdog handles it
        state.grounded = false;
        state.fallingInGap = true;
      } else {
        state.y = 0;
        if (state.vy < -2.5) {
          events.landed = true;
          events.landingImpactSpeed = Math.abs(state.vy);
          events.landingAirTime = state.airTime;
          // Clean airborne leap landing awards Smooth! Boost (Offroad Shield gets extra boost!)
          if (state.airTime >= 0.42 && Math.abs(state.lean) < 0.36) {
            events.smoothLanding = true;
            state.boostTimer = Math.max(state.boostTimer, shieldActive ? 1.85 : 1.35);
            state.stamina = Math.min(100, state.stamina + 8);
          }
        }
        state.vy = 0;
        state.grounded = true;
        state.airTime = 0;
      }
    } else if (state.fallingInGap && state.y <= -1.2) {
      // Fell down through a boardwalk gap or off the deck edge into the water below
      if (mode === 'solo') {
        events.collisionSpeed = state.speed;
        events.fellInGap = true;
        state.alive = false;
        state.failReason = 'gap';
        return events;
      }
      // Clamp fall depth in multiplayer while off-track recovery / DNF timer runs
      state.y = -1.2;
      state.vy = 0;
    }
  }

  // Detect successful leap or glide over a boardwalk gap!
  const curSeg = Math.floor(state.z / SEGMENT_LENGTH);
  const segGap = getSegmentGap(curSeg, trackSeed, themeId);
  if (
    segGap &&
    prevZ < segGap.zEnd &&
    state.z >= segGap.zEnd &&
    !state.fallingInGap &&
    state.lastGapSegmentCleared !== curSeg
  ) {
    state.lastGapSegmentCleared = curSeg;
    state.gapsCleared += 1;
    state.stamina = Math.min(100, state.stamina + 6);
    events.clearedGap = true;
  }

  // Check boardwalk lateral boundaries & multiplayer off-track recovery / forced DNF
  const trackCenter = getTrackCenterX(state.z, trackSeed, themeId);
  const halfWidth = getTrackWidth(state.z, trackSeed, themeId) * 0.5;
  const distFromCenter = Math.abs(state.x - trackCenter);
  const isBeyondTrackEdge = distFromCenter > halfWidth + 0.38;

  if (takeoffActive && isBeyondTrackEdge) {
    // Wing Glider active flight gently keeps rider inside the coastal sky corridor
    state.x = trackCenter + Math.sign(state.x - trackCenter) * (halfWidth - 0.35);
    state.vx = 0;
  } else if (mode === 'solo') {
    if (
      isBeyondTrackEdge &&
      (state.grounded || state.y <= 0.12 || distFromCenter > halfWidth + 1.05)
    ) {
        state.alive = false;
        state.failReason = 'water';
        events.collisionSpeed = state.speed;
        events.fellOff = true;
        return events;
      }
    } else {
      // Multiplayer collision correction, recovery to nearest track point, and forced DNF timeout
      const isOffTrackNow = isBeyondTrackEdge || state.fallingInGap || state.y < -0.35;
      if (isOffTrackNow) {
        // If riding off the side on deck, let gravity drop rider off the edge cleanly
        if (isBeyondTrackEdge && state.grounded) {
          state.grounded = false;
          state.fallingInGap = true;
        }
        state.offTrackTimer += dt;
        state.totalOffTrackTime += dt;

        const recoveriesExhausted = state.offTrackRecoveries >= MAX_MP_OFF_TRACK_RECOVERIES;
        const shouldForceDnf =
          state.offTrackTimer >= OFF_TRACK_DNF_TIMEOUT ||
          state.totalOffTrackTime >= TOTAL_OFF_TRACK_DNF_LIMIT ||
          (recoveriesExhausted &&
            (state.offTrackTimer >= OFF_TRACK_POST_RECOVERY_DNF_DELAY || state.y <= -1.1));

        if (shouldForceDnf) {
          events.collisionSpeed = state.speed;
          state.alive = false;
          state.dnf = true;
          state.failReason = 'dnf';
          state.speed = 0;
          events.fellOff = true;
          events.forcedDnf = true;
          return events;
        }

        // Recovery mechanism: reset rider coordinates to nearest safe track point!
        const shouldRecover =
          !recoveriesExhausted &&
          (state.y <= -1.05 ||
            state.offTrackTimer >= OFF_TRACK_RECOVERY_DELAY ||
            distFromCenter > halfWidth + 1.45);

        if (shouldRecover) {
          events.collisionSpeed = state.speed;
          const safePt = findNearestSafeTrackPoint(state.z, trackSeed, themeId);
          state.z = safePt.z;
          state.x = safePt.x;
          state.y = 0.42;
          state.vy = 2.6;
          state.vx = 0;
          state.lean = 0;
          state.steerAngle = 0;
          state.fallingInGap = false;
          state.grounded = false;
          state.offTrackTimer = 0;
          state.offTrackRecoveries += 1;
          state.speed = Math.max(8.5, state.speed * 0.56);
          state.hitFlashTimer = 0.45;
          state.invulnTimer = 1.2;
          events.recoveredToTrack = true;
          events.fellOff = true;
        }
    } else {
      state.offTrackTimer = 0;
      if (state.totalOffTrackTime > 0) {
        state.totalOffTrackTime = Math.max(0, state.totalOffTrackTime - 0.12 * dt);
      }
    }
  }

  // Stamina drain
  const drainScale = state.elapsedTime < 5 ? 0.35 : 1 + (levelInfo.level - 1) * 0.08;
  state.stamina = Math.max(0, state.stamina - STAMINA_DRAIN_PER_SEC * drainScale * dt);

  if (state.stamina <= 0) {
    state.alive = false;
    if (mode === 'multiplayer') state.dnf = true;
    state.failReason = 'stamina';
    return events;
  }

  // Fish collection (Magnet skill & Takeoff Flight expand pickup reach!)
  const fishReachX = magnetActive ? 4.8 : takeoffActive ? 2.15 : 1.25;
  const fishReachZ = magnetActive ? 3.2 : 1.6;
  const fishMaxY = magnetActive || takeoffActive ? 4.9 : 2.75;

  for (let i = 0; i < fishItems.length; i++) {
    const fish = fishItems[i];
    if (fish.collected) continue;
    const dz = Math.abs(fish.z - state.z);
    if (dz > fishReachZ) continue;
    const fx = getTrackCenterX(fish.z, trackSeed, themeId) + fish.laneOffset;
    const dx = Math.abs(fx - state.x);
    if (dx < fishReachX && state.y > -0.5 && state.y < fishMaxY) {
      fish.collected = true;
      state.fishCount += 1;
      state.combo += 1;
      if (state.combo > state.maxComboReached) state.maxComboReached = state.combo;
      state.comboTimer = 3.6;
      state.stamina = Math.min(100, state.stamina + FISH_STAMINA_REFILL);
      events.collectedFish.push(fish);

      // Charge active bike special ability when not currently active
      if (state.skillTimer <= 0) {
        state.skillCharge = Math.min(100, state.skillCharge + bike.skillFishCharge);
      }

      // Charge Golden! Fever Mode gauge
      if (state.goldenTimer <= 0) {
        state.goldenGauge = Math.min(100, state.goldenGauge + GOLDEN_CHARGE_PER_FISH);
        if (state.goldenGauge >= 100) {
          state.goldenTimer = GOLDEN_DURATION;
          state.stamina = 100;
          events.goldenTriggered = true;
        }
      }
    }
  }

  // Hazards & Boost Ramps
  const canSmashHazards = state.goldenTimer > 0 || nitroActive || shieldActive;

  for (let i = 0; i < hazards.length; i++) {
    const hazard = hazards[i];
    if (hazard.triggered) continue;
    const dz = Math.abs(hazard.z - state.z);
    if (dz > 1.25) continue;

    const hx = getHazardWorldX(hazard, trackSeed, state.elapsedTime, themeId);
    const dx = Math.abs(hx - state.x);
    const hitHalfWidth = hazard.width * 0.5 + 0.35;

    if (dx < hitHalfWidth) {
      if (hazard.kind === 'ramp') {
        if (state.y < 0.75) {
          hazard.triggered = true;
          state.boostTimer = BOOST_DURATION;
          state.vy = Math.max(state.vy, 9.6 * bike.physics.jumpMul);
          state.grounded = false;
          state.fallingInGap = false;
          state.stamina = Math.min(100, state.stamina + 14);
          state.rampJumps += 1;
          events.boosted = true;
          events.rampLaunched = true;
          events.jumpTakeoffVy = state.vy;
        }
      } else {
        const cleared = state.y > hazard.height - 0.1;
        if (!cleared && canSmashHazards) {
          // Golden Fever / Nitro Boost / Offroad Shield smashes straight through obstacles!
          hazard.triggered = true;
          events.smashedHazard = hazard;
          events.collisionSpeed = state.speed;
          state.stamina = Math.min(100, state.stamina + 6);
        } else if (!cleared && state.invulnTimer <= 0) {
          const profile = getHazardCollisionProfile(hazard.kind);
          hazard.triggered = true;
          events.hitHazard = hazard;
          events.hitProfile = profile;
          events.collisionSpeed = state.speed;
          state.hitFlashTimer = Math.max(0.35, profile.staggerSec);
          state.staggerTimer = Math.max(state.staggerTimer, profile.staggerSec);
          state.slowTimer = Math.max(state.slowTimer, profile.slowdownSec);
          state.invulnTimer = 1.15;
          state.boostTimer = 0;
          state.combo = 0;
          state.comboTimer = 0;
          state.goldenGauge = Math.max(0, state.goldenGauge - 18);

          // Signature Pelicycle "Slam! A fish bounced out" playful penalty!
          if (state.fishCount > 0) {
            state.fishCount -= 1;
            events.fishBouncedOut = true;
          }

          state.stamina = Math.max(0, state.stamina - profile.staminaPenalty);
          state.speed = Math.max(7.2, state.speed * profile.speedFactor);
          state.vy = profile.knockbackVy;
          state.grounded = false;
          if (state.stamina <= 0) {
            state.alive = false;
            if (mode === 'multiplayer') state.dnf = true;
            state.failReason = 'obstacle';
            return events;
          }
        }
      }
    }
  }

  // Level up notification
  const newLevel = getLevelInfo(state.z).level;
  if (newLevel > prevLevel) {
    events.levelUp = newLevel;
  }

  // Multiplayer race finish check
  if (mode === 'multiplayer' && state.z >= raceGoal) {
    state.finished = true;
    state.finishTime = Number(state.elapsedTime.toFixed(2));
    events.reachedFinish = true;
  }

  return events;
}
