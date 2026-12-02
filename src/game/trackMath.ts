import { getTrackTheme, type TrackThemeId } from './tracks.ts';
import type { BoardwalkGap, FishItem, HazardItem, HazardKind, LevelInfo, TrailPoint } from './types.ts';

export const BOARDWALK_BASE_WIDTH = 5.4;
export const BOARDWALK_DECK_Y = 1.35;
export const SEGMENT_LENGTH = 20;
export const DEFAULT_RACE_GOAL = 1200; // meters for online multiplayer race

/**
 * Deterministic seeded PRNG (Mulberry32) so multiplayer peers generate
 * identical coastal islands, fish trails, and obstacles from `trackSeed`.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smooth coastal boardwalk centerline X(z) with a dead-straight gentle opening
 * (0..25m) so the player spawns facing a clear open boardwalk and survives the
 * opening seconds without input.
 */
export function getTrackCenterX(
  z: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): number {
  if (z <= 0) return 0;
  const theme = getTrackTheme(themeId);
  const s1 = ((seed % 997) / 997) * Math.PI * 2;
  const s2 = (((seed * 7) % 991) / 991) * Math.PI * 2;
  const s3 = (((seed * 13) % 983) / 983) * Math.PI * 2;

  // Smooth ramp-in over the first 40 meters so launch is predictable
  const ramp = Math.min(1, Math.max(0, (z - 12) / 36));
  const smoothRamp = ramp * ramp * (3 - 2 * ramp);

  const primaryWave = Math.sin(z * 0.017 + s1) * 7.5;
  const secondaryWave = Math.sin(z * 0.039 + s2) * 3.1;
  const driftWave = Math.cos(z * 0.0085 + s3) * 4.5 - Math.cos(s3) * 4.5;

  return smoothRamp * theme.curveScale * (primaryWave + secondaryWave + driftWave);
}

/**
 * Derivative dX/dZ of the boardwalk centerline for steering alignment & tangents.
 */
export function getTrackSlopeX(
  z: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): number {
  const eps = 0.5;
  return (getTrackCenterX(z + eps, seed, themeId) - getTrackCenterX(z - eps, seed, themeId)) / (2 * eps);
}

/**
 * Boardwalk deck width narrows very subtly at higher levels while remaining
 * generous and navigable (>= 4.35m wide, > 2.5x rider width).
 */
export function getTrackWidth(
  z: number,
  _seed: number,
  themeId: TrackThemeId = 'tropical'
): number {
  const theme = getTrackTheme(themeId);
  if (z < 60) return BOARDWALK_BASE_WIDTH + 0.5 + theme.widthBonus * 0.5;
  const level = getLevelInfo(z).level;
  const narrow = Math.min(0.85, (level - 1) * 0.11);
  return Math.max(4.35, BOARDWALK_BASE_WIDTH + theme.widthBonus - narrow);
}

/**
 * Pronounced coastal boardwalk undulations (rolling hills, humped bridges & dips)
 * that ramp smoothly after the opening 35m and scale with track theme elevation intensity!
 */
export function getTrackElevation(
  z: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): number {
  if (z <= 12) return BOARDWALK_DECK_Y;
  const theme = getTrackTheme(themeId);
  const phaseA = ((seed % 313) / 313) * Math.PI * 2;
  const phaseB = (((seed * 11) % 307) / 307) * Math.PI * 2;
  const ramp = Math.min(1, (z - 12) / 48);
  const smoothRamp = ramp * ramp * (3 - 2 * ramp);

  // Intensity scales gently with distance for progressive difficulty
  const intensity = (1 + Math.min(0.65, Math.max(0, (z - 120) / 500))) * theme.elevationScale;

  const rollingHill = Math.sin(z * 0.042 + phaseA) * 0.92;
  const bridgeHump = Math.sin(z * 0.088 + phaseB) * 0.42;
  const microUndulation = Math.cos(z * 0.019 + phaseA * 0.7) * 0.45;

  // Keep deck cleanly above the sandy peninsula (>= 0.95m) while cresting into thrilling hills!
  return Math.max(
    0.95,
    BOARDWALK_DECK_Y + 0.45 * smoothRamp * theme.elevationScale + smoothRamp * intensity * (rollingHill + bridgeHump + microUndulation)
  );
}

/**
 * Vertical slope dY/dZ of the boardwalk for natural bicycle pitch tilt and jump arc feel.
 */
export function getTrackSlopeY(
  z: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): number {
  const eps = 0.5;
  return (getTrackElevation(z + eps, seed, themeId) - getTrackElevation(z - eps, seed, themeId)) / (2 * eps);
}

/**
 * Deterministic jumpable boardwalk gap (空档 / broken bridge planks) per 20m segment.
 * Never spawns in segments 0..2 (first 60m) so the opening stays welcoming;
 * starts appearing cleanly from segment 3+ with difficulty & track-theme scaled frequency.
 */
export function getSegmentGap(
  segmentIndex: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): BoardwalkGap | null {
  if (segmentIndex < 3) return null;

  const theme = getTrackTheme(themeId);
  const rng = createSeededRng((seed * 2654435761) ^ (segmentIndex * 40503) ^ 0x2c1b3c6d);
  const zStartBase = segmentIndex * SEGMENT_LENGTH;
  const level = getLevelInfo(zStartBase).level;

  // Guarantee a dramatic first gap on segment 3 (around 70m) so players quickly experience jumping gaps,
  // never spawn two back-to-back segments!
  if (segmentIndex > 3 && getSegmentGap(segmentIndex - 1, seed, themeId) !== null) {
    return null;
  }

  const gapChance =
    segmentIndex === 3
      ? 1.0
      : Math.max(0.18, Math.min(0.68, 0.28 + (level - 1) * 0.06 + theme.gapChanceBoost));
  if (rng() > gapChance) return null;

  // Width stays well within jump range (~6.5m..9.5m horizontal jump travel)
  const width = Math.min(5.1, 3.35 + (level - 1) * 0.25 + rng() * 0.55);
  const localStart = 7.5 + rng() * (SEGMENT_LENGTH - width - 11.5);
  const zStart = zStartBase + localStart;
  return {
    segmentIndex,
    zStart,
    zEnd: zStart + width,
    width,
  };
}

/**
 * Returns the active BoardwalkGap if world Z falls inside an open boardwalk chasm, else null.
 */
export function getActiveGapAt(
  z: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): BoardwalkGap | null {
  if (z < 60) return null;
  const seg = Math.floor(z / SEGMENT_LENGTH);
  const gap = getSegmentGap(seg, seed, themeId);
  if (gap && z > gap.zStart + 0.15 && z < gap.zEnd - 0.15) {
    return gap;
  }
  return null;
}

/**
 * Sandy peninsula island half-width around the boardwalk center.
 */
export function getIslandHalfWidth(z: number, seed: number): number {
  const s = ((seed % 577) / 577) * Math.PI * 2;
  return 12.5 + Math.sin(z * 0.022 + s) * 3.4 + Math.cos(z * 0.051 + s * 1.3) * 1.4;
}

const LEVEL_SUBTITLES = [
  '迎着海风出发吧！',
  '海风渐起，稍微加速',
  '注意栈道横行的螃蟹',
  '再快一点！保持节奏',
  '海鸥低空掠过，灵巧闪避',
  '冲浪加速带已全面开启',
  '弯道变急，稳住车把',
  '疾风鹈鹕模式启动！',
  '海滨传奇冲刺阶段',
  '极限海岸大师！',
];

/**
 * Compute Pelicycle level (every 100m), 5 circular progress dots within the level,
 * cruise speed, and level-up banner subtitle.
 */
export function getLevelInfo(distance: number): LevelInfo {
  const safeDist = Math.max(0, distance);
  const level = Math.floor(safeDist / 100) + 1;
  const within = safeDist % 100;
  const progressDots = Math.min(5, Math.floor((within / 100) * 5));
  // Approachable opening speed (14.5 m/s) ramping smoothly up to 26.5 m/s
  const baseSpeed = Math.min(26.5, 14.5 + (level - 1) * 1.35);
  const subtitle = LEVEL_SUBTITLES[Math.min(LEVEL_SUBTITLES.length - 1, level - 1)];
  return { level, progressDots, baseSpeed, subtitle };
}

/**
 * Deterministically generate fish pickups and hazards for a given 20m track segment.
 * Segment 0 and 1 (0..40m) contain welcoming center-lane fish and ZERO hazards so
 * the player always has a joyful, safe opening.
 */
export function generateSegmentEntities(
  segmentIndex: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): { fish: FishItem[]; hazards: HazardItem[] } {
  const fish: FishItem[] = [];
  const hazards: HazardItem[] = [];

  if (segmentIndex < 0) return { fish, hazards };

  const theme = getTrackTheme(themeId);
  const rng = createSeededRng((seed * 73856093) ^ (segmentIndex * 19349663) ^ 0x9e3779b9);
  const zStart = segmentIndex * SEGMENT_LENGTH;
  const width = getTrackWidth(zStart + SEGMENT_LENGTH * 0.5, seed, themeId);
  const usableHalf = width * 0.5 - 0.85;

  // Welcoming rhythmic Fish Frenzy stream on opening segments 0..2 (first 60m hazard-free)
  if (segmentIndex === 0) {
    for (let i = 0; i < 6; i++) {
      fish.push({
        id: segmentIndex * 100 + i,
        z: 6.5 + i * 2.35,
        laneOffset: 0,
        collected: false,
        colorIndex: i % 3,
      });
    }
    return { fish, hazards };
  }

  if (segmentIndex === 1) {
    for (let i = 0; i < 7 + theme.fishCountBonus; i++) {
      fish.push({
        id: segmentIndex * 100 + i,
        z: zStart + 2.0 + i * (16.5 / Math.max(6, 7 + theme.fishCountBonus)),
        laneOffset: Math.sin(i * 0.65) * 0.75,
        collected: false,
        colorIndex: i % 3,
      });
    }
    return { fish, hazards };
  }

  const gap = getSegmentGap(segmentIndex, seed, themeId);

  // Flowing Fish Frenzy stream along a smooth guiding S-curve (arches cleanly over gaps!)
  const arcSign = rng() > 0.5 ? 1 : -1;
  const fishCount = 6 + Math.floor(rng() * 3) + theme.fishCountBonus;
  const laneAnchor = (rng() * 1.4 - 0.7) * usableHalf;
  for (let i = 0; i < fishCount; i++) {
    const t = i / Math.max(1, fishCount - 1);
    const fz = zStart + 1.8 + t * (SEGMENT_LENGTH - 3.6);
    const offset = Math.max(
      -usableHalf,
      Math.min(usableHalf, laneAnchor + Math.sin(t * Math.PI) * arcSign * 0.95)
    );
    fish.push({
      id: segmentIndex * 100 + i,
      z: fz,
      laneOffset: offset,
      collected: false,
      colorIndex: (i + Math.floor(rng() * 2)) % 3,
    });
  }

  // Opening segment 2 (40..60m) stays hazard-free so Level 1 starts smoothly before ramps & gaps
  if (segmentIndex === 2) {
    return { fish, hazards };
  }

  // Difficulty & dynamic obstacle roster escalate smoothly by Level (1 level = 100m = 5 segments):
  // - Level 1 (0..99m):   Gentle intro with classic barricade/crab only (NO dynamic obstacles yet)
  // - Level 2 (100..199m): Unlocks scattered_planks (mild slowdown hazard)
  // - Level 3 (200..299m): Unlocks beach_ball (bouncing cross-deck stun) + seagulls + occasional 2nd hazard
  // - Level 4+ (300m+):    Unlocks tourist NPCs (strolling hitstun) + progressively denser rhythm
  const level = getLevelInfo(zStart).level;
  const unlockedDynamic = getUnlockedDynamicObstaclesForLevel(level);
  const hazardChance =
    level === 1
      ? 0.42
      : level === 2
        ? 0.54
        : level === 3
          ? 0.72
          : Math.min(0.9, 0.74 + (level - 4) * 0.05);

  const isNearGap = (hz: number) =>
    gap !== null && hz >= gap.zStart - 3.6 && hz <= gap.zEnd + 3.6;

  // Boost ramp frequency scales with track theme (Volcano & Glacier feature extra jump ramps!)
  const rampMod = theme.rampChanceBoost > 0.12 ? 3 : 4;
  if (segmentIndex >= 3 && segmentIndex % rampMod === 0 && rng() < Math.min(0.96, 0.78 + theme.rampChanceBoost)) {
    const rampZ = gap ? Math.max(zStart + 2.2, gap.zStart - 2.4) : zStart + 10;
    const rampLane = (rng() * 1.1 - 0.55) * usableHalf;
    hazards.push({
      id: segmentIndex * 100 + 50,
      kind: 'ramp',
      z: rampZ,
      laneOffset: rampLane,
      width: 1.65,
      height: 0.45,
      phase: 0,
      triggered: false,
    });
  }

  const pickHazardForLevel = (roll: number): HazardKind => {
    if (level <= 1) {
      return roll < 0.58 ? 'barricade' : 'crab';
    }
    if (level === 2) {
      if (roll < 0.45) return 'scattered_planks';
      if (roll < 0.74) return 'barricade';
      return 'crab';
    }
    if (level === 3) {
      if (roll < 0.44) return 'beach_ball';
      if (roll < 0.68) return 'scattered_planks';
      if (roll < 0.82) return 'barricade';
      if (roll < 0.92) return 'seagull';
      return 'crab';
    }
    // Level 4+: full escalating dynamic roster including strolling tourist NPCs!
    const dynamicWeight = Math.min(0.76, 0.62 + (level - 4) * 0.04);
    if (roll < dynamicWeight) {
      const idx = Math.min(
        unlockedDynamic.length - 1,
        Math.floor((roll / dynamicWeight) * unlockedDynamic.length)
      );
      return unlockedDynamic[idx];
    }
    const rem = (roll - dynamicWeight) / Math.max(0.01, 1 - dynamicWeight);
    if (rem < 0.42) return 'barricade';
    if (rem < 0.75) return 'seagull';
    return 'crab';
  };

  if (rng() < hazardChance) {
    const kind = pickHazardForLevel(rng());

    let hazardZ = zStart + 6 + rng() * 9;
    if (isNearGap(hazardZ)) {
      // Shift safely away from the gap takeoff/landing zone so gaps stay fair!
      hazardZ = gap && gap.zStart - zStart > 8 ? zStart + 3.2 : zStart + SEGMENT_LENGTH - 2.6;
    }

    if (!isNearGap(hazardZ)) {
      let hazardOffset = laneAnchor > 0 ? -usableHalf * 0.55 : usableHalf * 0.55;
      if (kind === 'crab' || kind === 'beach_ball') {
        hazardOffset = 0; // crabs & beach balls roam across the full deck width
      } else if (kind === 'tourist') {
        hazardOffset = (rng() > 0.5 ? 1 : -1) * Math.min(0.9, usableHalf * 0.45);
      } else {
        hazardOffset += (rng() - 0.5) * 0.6;
        hazardOffset = Math.max(-usableHalf, Math.min(usableHalf, hazardOffset));
      }

      const dims = getHazardDimensions(kind);
      hazards.push({
        id: segmentIndex * 100 + 60,
        kind,
        z: hazardZ,
        laneOffset: hazardOffset,
        width: dims.width,
        height: dims.height,
        phase: rng() * Math.PI * 2,
        triggered: false,
      });
    }
  }

  // Secondary obstacle unlocks starting at Level 3+ and ramps up across later levels (always clear of gaps)
  const secondaryChance =
    level < 3 ? 0 : Math.min(0.56, 0.18 + (level - 3) * 0.09);
  if (secondaryChance > 0 && rng() < secondaryChance) {
    const hz = zStart + 16.4;
    if (!isNearGap(hz)) {
      const kind = pickHazardForLevel(rng());
      const laneOffset =
        kind === 'crab' || kind === 'beach_ball'
          ? 0
          : (rng() * 1.4 - 0.7) * usableHalf;
      const dims = getHazardDimensions(kind);
      hazards.push({
        id: segmentIndex * 100 + 70,
        kind,
        z: hz,
        laneOffset,
        width: dims.width,
        height: dims.height,
        phase: rng() * Math.PI * 2,
        triggered: false,
      });
    }
  }

  return { fish, hazards };
}

/**
 * Pure progression curve defining which dynamic obstacles are unlocked at each game level.
 * Level 1 stays free of dynamic obstacles so early gameplay stays accessible and builds rhythm.
 */
export function getUnlockedDynamicObstaclesForLevel(level: number): HazardKind[] {
  if (level <= 1) return [];
  if (level === 2) return ['scattered_planks'];
  if (level === 3) return ['scattered_planks', 'beach_ball'];
  return ['scattered_planks', 'beach_ball', 'tourist'];
}

function getHazardDimensions(kind: HazardKind): { width: number; height: number } {
  switch (kind) {
    case 'scattered_planks':
      return { width: 1.58, height: 0.46 };
    case 'beach_ball':
      return { width: 0.96, height: 0.92 };
    case 'tourist':
      return { width: 0.88, height: 1.38 };
    case 'barricade':
      return { width: 1.55, height: 0.9 };
    case 'crab':
      return { width: 0.95, height: 0.55 };
    case 'seagull':
      return { width: 1.15, height: 0.95 };
    default:
      return { width: 1.5, height: 0.5 };
  }
}

export interface HazardCollisionProfile {
  speedFactor: number;
  slowdownSec: number;
  staggerSec: number;
  staminaPenalty: number;
  knockbackVy: number;
  calloutTitle: string;
  calloutSubtitle: string;
}

/**
 * Pure per-obstacle collision impact profile (slowdown, hitstun/stagger, stamina drain & HUD callout).
 */
export function getHazardCollisionProfile(kind: HazardKind): HazardCollisionProfile {
  switch (kind) {
    case 'scattered_planks':
      return {
        speedFactor: 0.52,
        slowdownSec: 1.45,
        staggerSec: 0.3,
        staminaPenalty: 14,
        knockbackVy: 2.8,
        calloutTitle: '颠簸木板! SLOW!',
        calloutSubtitle: '车轮打滑 · 速度骤降！',
      };
    case 'beach_ball':
      return {
        speedFactor: 0.62,
        slowdownSec: 1.15,
        staggerSec: 0.5,
        staminaPenalty: 16,
        knockbackVy: 5.4,
        calloutTitle: '弹飞沙滩球! STUN!',
        calloutSubtitle: '剧烈弹跳 · 车把硬直！',
      };
    case 'tourist':
      return {
        speedFactor: 0.48,
        slowdownSec: 1.6,
        staggerSec: 0.62,
        staminaPenalty: 22,
        knockbackVy: 4.1,
        calloutTitle: '撞到游客! STAGGER!',
        calloutSubtitle: '紧急避让 · 硬直减速！',
      };
    default:
      return {
        speedFactor: 0.6,
        slowdownSec: 1.05,
        staggerSec: 0.34,
        staminaPenalty: 28,
        knockbackVy: 4.4,
        calloutTitle: 'Slam! 撞击减速',
        calloutSubtitle: '稳住节奏继续冲刺',
      };
  }
}

/**
 * Compute dynamic lane X position of a hazard at time `elapsedTime`
 * (crabs scuttle, seagulls swoop, beach balls roll/bounce unpredictably,
 * tourist NPCs stroll laterally across the boardwalk, scattered planks rattle slightly).
 */
export function getHazardWorldX(
  hazard: HazardItem,
  trackSeed: number,
  elapsedTime: number,
  themeId: TrackThemeId = 'tropical'
): number {
  const center = getTrackCenterX(hazard.z, trackSeed, themeId);
  const halfW = getTrackWidth(hazard.z, trackSeed, themeId) * 0.5 - 0.65;

  if (hazard.kind === 'crab') {
    const patrol = Math.sin(elapsedTime * 2.1 + hazard.phase) * Math.min(1.6, halfW);
    return center + patrol;
  }
  if (hazard.kind === 'seagull') {
    const swoop = Math.sin(elapsedTime * 2.8 + hazard.phase) * Math.min(1.85, halfW);
    return center + swoop;
  }
  if (hazard.kind === 'beach_ball') {
    // Unpredictable dual-harmonic rolling bounce across the boardwalk width
    const rollX =
      (Math.sin(elapsedTime * 2.35 + hazard.phase) * 0.72 +
        Math.sin(elapsedTime * 1.15 + hazard.phase * 1.7) * 0.28) *
      Math.min(1.9, halfW);
    return center + rollX;
  }
  if (hazard.kind === 'tourist') {
    // Strolling tourist wanders side-to-side with organic sightseeing pauses
    const strollPhase = elapsedTime * 1.35 + hazard.phase;
    const wander =
      (Math.sin(strollPhase) + Math.sin(strollPhase * 2) * 0.18) * Math.min(1.35, halfW * 0.82);
    const clamped = Math.max(-halfW, Math.min(halfW, hazard.laneOffset * 0.35 + wander));
    return center + clamped;
  }
  if (hazard.kind === 'scattered_planks') {
    // Subtle gust rattle
    const rattle = Math.sin(elapsedTime * 3.2 + hazard.phase) * 0.08;
    return center + hazard.laneOffset + rattle;
  }
  return center + hazard.laneOffset;
}

/**
 * Dynamic vertical bounce / hover offset above boardwalk surface for lively hazards.
 */
export function getHazardWorldYOffset(hazard: HazardItem, elapsedTime: number): number {
  if (hazard.kind === 'beach_ball') {
    // Playful elastic bounce arc
    return Math.abs(Math.sin(elapsedTime * 4.4 + hazard.phase)) * 0.78;
  }
  if (hazard.kind === 'seagull') {
    return 0.78 + Math.sin(elapsedTime * 5 + hazard.phase) * 0.14;
  }
  if (hazard.kind === 'tourist') {
    return Math.abs(Math.sin(elapsedTime * 6.5 + hazard.phase)) * 0.09;
  }
  return 0;
}

/**
 * Append a new cycling trajectory point only when the rider has moved
 * at least `minStepMeters` forward or laterally, keeping memory bounded
 * while preserving sharp steering curves.
 */
export function appendTrailPoint(
  trail: TrailPoint[],
  point: TrailPoint,
  minStepMeters = 0.85,
  maxPoints = 900
): TrailPoint[] {
  const last = trail[trail.length - 1];
  if (last) {
    const dx = point.x - last.x;
    const dz = point.z - last.z;
    if (dx * dx + dz * dz < minStepMeters * minStepMeters) {
      return trail;
    }
  }
  const next = trail.length >= maxPoints ? trail.slice(trail.length - maxPoints + 1) : trail.slice();
  next.push(point);
  return next;
}

export interface TrailSummaryStats {
  totalDistance: number;
  avgSpeedKmh: number;
  maxSpeedKmh: number;
  totalSwerve: number;
}

export function computeTrailStats(trail: TrailPoint[]): TrailSummaryStats {
  if (trail.length < 2) {
    return { totalDistance: 0, avgSpeedKmh: 0, maxSpeedKmh: 0, totalSwerve: 0 };
  }
  let dist = 0;
  let swerve = 0;
  let speedSum = 0;
  let maxSpeed = 0;
  for (let i = 0; i < trail.length; i++) {
    const pt = trail[i];
    speedSum += pt.speed;
    if (pt.speed > maxSpeed) maxSpeed = pt.speed;
    if (i > 0) {
      const prev = trail[i - 1];
      const dx = pt.x - prev.x;
      const dz = pt.z - prev.z;
      dist += Math.hypot(dx, dz);
      swerve += Math.abs(dx);
    }
  }
  const avgMs = speedSum / trail.length;
  return {
    totalDistance: Math.round(dist),
    avgSpeedKmh: Math.round(avgMs * 3.6),
    maxSpeedKmh: Math.round(maxSpeed * 3.6),
    totalSwerve: Math.round(swerve),
  };
}

/**
 * Computes the nearest safe boardwalk centerline point for recovery when a rider
 * jumps or drifts off the track. Automatically skips forward past any open gap.
 */
export function findNearestSafeTrackPoint(
  z: number,
  seed: number,
  themeId: TrackThemeId = 'tropical'
): { x: number; z: number } {
  let safeZ = Math.max(0, Number.isFinite(z) ? z : 0);
  const gap = getActiveGapAt(safeZ, seed, themeId);
  if (gap) {
    safeZ = gap.zEnd + 1.25;
  } else {
    // Also guard if sitting right on the leading lip of a gap
    const seg = Math.floor(safeZ / SEGMENT_LENGTH);
    const segGap = getSegmentGap(seg, seed, themeId);
    if (segGap && safeZ >= segGap.zStart - 0.6 && safeZ <= segGap.zEnd + 0.4) {
      safeZ = segGap.zEnd + 1.25;
    }
  }
  const safeX = getTrackCenterX(safeZ, seed, themeId);
  return { x: safeX, z: safeZ };
}

export interface RankableRacer {
  id: string;
  z: number;
  finished: boolean;
  finishTime: number | null;
  alive?: boolean;
  dnf?: boolean;
}

/**
 * Deterministic competitive ranking:
 * 1) Finished players rank first ordered by lowest finishTime;
 * 2) Active (alive & not DNF) racers rank ahead of eliminated/DNF racers;
 * 3) Within each group, rank by highest distance Z.
 */
export function sortRaceRankings<T extends RankableRacer>(racers: T[]): T[] {
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    const aAlive = a.alive !== false && !a.dnf;
    const bAlive = b.alive !== false && !b.dnf;
    if (aAlive !== bAlive) {
      return aAlive ? -1 : 1;
    }
    return b.z - a.z;
  });
}

/**
 * Authoritative multiplayer room completion rule:
 * Ends the race when every participant is finished/DNF, when all human players
 * have finished or been marked DNF, or when the safety timeout is reached.
 */
export function shouldFinishMultiplayerRoom(
  players: Array<{ isBot: boolean; finished: boolean; alive: boolean; dnf?: boolean }>,
  elapsedSec: number
): boolean {
  if (elapsedSec > 180) return true;
  if (players.length === 0) return true;

  let allDone = true;
  let anyHuman = false;
  let allHumansDone = true;
  let anyHumanEliminated = false;

  for (const p of players) {
    const eliminated = !p.alive || Boolean(p.dnf);
    const done = p.finished || eliminated;
    if (!done) allDone = false;
    if (!p.isBot) {
      anyHuman = true;
      if (!done) allHumansDone = false;
      if (eliminated && !p.finished) anyHumanEliminated = true;
    }
  }

  if (allDone) return true;
  if (anyHuman && allHumansDone && (anyHumanEliminated || elapsedSec > 3)) {
    return true;
  }
  return false;
}

