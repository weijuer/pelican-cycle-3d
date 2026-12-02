import type { TrackThemeId } from './tracks';
import type { HazardKind } from './types';

export type BoostSfxKind = 'ramp' | 'smooth' | 'nitro' | 'golden';

export type CollisionSfxKind =
  | Exclude<HazardKind, 'ramp'>
  | 'smash'
  | 'water'
  | 'gap'
  | 'recovery';

export interface BoostSfxInput {
  kind: BoostSfxKind;
  speed: number;
  combo?: number;
  theme?: TrackThemeId;
}

export interface BoostSfxRecipe {
  kind: BoostSfxKind;
  intensity: number; // 0.35..1.0
  pitchScale: number; // 0.9..1.35
  baseFreq: number;
  peakFreq: number;
  harmonicFreq: number;
  harmonicPeakFreq: number;
  duration: number;
  whooshDuration: number;
  whooshFilterStart: number;
  whooshFilterEnd: number;
  whooshGain: number;
  subThumpFreq: number;
  subThumpGain: number;
  chordNotes: number[];
  waveform: OscillatorType;
}

export interface LandingSfxInput {
  impactSpeed: number; // positive m/s downward speed at touchdown
  airTime: number; // seconds spent airborne
  smooth: boolean;
  speed: number;
  theme: TrackThemeId;
}

export interface LandingSfxRecipe {
  intensity: number; // 0.2..1.0
  pitchScale: number;
  thumpFreqStart: number;
  thumpFreqEnd: number;
  thumpGain: number;
  thumpDuration: number;
  surfaceFilterFreq: number;
  surfaceFilterQ: number;
  surfaceNoiseGain: number;
  surfaceNoiseDuration: number;
  woodKnockFreq: number;
  suspensionTwangGain: number;
  suspensionFreq: number;
  smoothSparkleNotes: number[];
}

export interface CollisionSfxInput {
  kind: CollisionSfxKind;
  impactSpeed: number;
  fishBouncedOut?: boolean;
  theme?: TrackThemeId;
}

export interface CollisionSfxRecipe {
  kind: CollisionSfxKind;
  intensity: number; // 0.25..1.0
  pitchScale: number;
  bodyFreqStart: number;
  bodyFreqEnd: number;
  bodyDuration: number;
  bodyGain: number;
  bodyWaveform: OscillatorType;
  noiseFilterFreq: number;
  noiseFilterQ: number;
  noiseGain: number;
  noiseDuration: number;
  clatterDelays: number[];
  accentFreqs: number[];
  fishPopAccent: boolean;
}

export interface JumpSfxInput {
  takeoffVy: number;
  speed: number;
  isRampLaunch: boolean;
  theme?: TrackThemeId;
}

export interface JumpSfxRecipe {
  intensity: number;
  pitchScale: number;
  sweepStart: number;
  sweepEnd: number;
  duration: number;
  gain: number;
  whooshGain: number;
  whooshFilterFreq: number;
  kickboardFreq: number;
  kickboardGain: number;
}

export interface DynamicSfxEventRecord {
  type: 'boost' | 'landing' | 'collision' | 'jump';
  subtype: string;
  intensity: number;
  pitchScale: number;
  timestamp: number;
}

export const SOUND_MUTE_STORAGE_KEY = 'pelicycle_sound_muted_v1';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Parses stored mute preference safely (defaults to unmuted / false).
 */
export function parseStoredMutePreference(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const norm = raw.trim().toLowerCase();
  return norm === '1' || norm === 'true';
}

/**
 * Returns the master bus gain target for the existing sound/mute toggle.
 */
export function computeMasterGainTarget(muted: boolean): number {
  return muted ? 0 : 1;
}

/**
 * Pure mute & cooldown gate ensuring dynamic SFX stay clean when muted or spammed.
 */
export function canEmitDynamicSfx(
  muted: boolean,
  unlocked: boolean,
  nowMs: number,
  lastEmittedMs: number,
  minIntervalMs = 24
): boolean {
  if (muted || !unlocked) return false;
  if (nowMs - lastEmittedMs < minIntervalMs) return false;
  return true;
}

interface SurfaceAcousticProfile {
  filterFreq: number;
  filterQ: number;
  knockFreq: number;
  noiseGainMul: number;
}

const SURFACE_PROFILES: Record<TrackThemeId, SurfaceAcousticProfile> = {
  tropical: {
    filterFreq: 460,
    filterQ: 2.2,
    knockFreq: 188,
    noiseGainMul: 1.0,
  },
  sakura: {
    filterFreq: 640,
    filterQ: 2.6,
    knockFreq: 245,
    noiseGainMul: 0.95,
  },
  volcano: {
    filterFreq: 290,
    filterQ: 1.5,
    knockFreq: 122,
    noiseGainMul: 1.18,
  },
  glacier: {
    filterFreq: 2050,
    filterQ: 1.9,
    knockFreq: 620,
    noiseGainMul: 1.12,
  },
};

export function getSurfaceAcousticProfile(theme: TrackThemeId): SurfaceAcousticProfile {
  return SURFACE_PROFILES[theme] ?? SURFACE_PROFILES.tropical;
}

/**
 * Computes physics-reactive synthesis parameters for boost activation
 * (ramp boosts, smooth-landing boosts, twin-turbo Nitro, and Golden Fever).
 */
export function computeBoostSfxRecipe(input: BoostSfxInput): BoostSfxRecipe {
  const speedNorm = clamp((input.speed - 12) / 22, 0, 1);
  const comboNorm = clamp((input.combo ?? 0) / 16, 0, 1);
  const pitchScale = Number(lerp(0.94, 1.28, speedNorm * 0.72 + comboNorm * 0.28).toFixed(3));

  if (input.kind === 'nitro') {
    const intensity = clamp(0.76 + speedNorm * 0.24, 0.72, 1);
    return {
      kind: 'nitro',
      intensity,
      pitchScale,
      baseFreq: 165 * pitchScale,
      peakFreq: 860 * pitchScale,
      harmonicFreq: 330 * pitchScale,
      harmonicPeakFreq: 1320 * pitchScale,
      duration: 0.44,
      whooshDuration: 0.52,
      whooshFilterStart: 380 + speedNorm * 220,
      whooshFilterEnd: 2950 + speedNorm * 950,
      whooshGain: lerp(0.16, 0.25, intensity),
      subThumpFreq: 84,
      subThumpGain: lerp(0.18, 0.26, intensity),
      chordNotes: [523.25 * pitchScale, 783.99 * pitchScale, 1046.5 * pitchScale],
      waveform: 'sawtooth',
    };
  }

  if (input.kind === 'golden') {
    const intensity = clamp(0.84 + comboNorm * 0.16, 0.8, 1);
    return {
      kind: 'golden',
      intensity,
      pitchScale,
      baseFreq: 261.63 * pitchScale,
      peakFreq: 1046.5 * pitchScale,
      harmonicFreq: 523.25 * pitchScale,
      harmonicPeakFreq: 1567.98 * pitchScale,
      duration: 0.48,
      whooshDuration: 0.56,
      whooshFilterStart: 540,
      whooshFilterEnd: 3400 + comboNorm * 650,
      whooshGain: lerp(0.14, 0.22, intensity),
      subThumpFreq: 96,
      subThumpGain: 0.18,
      chordNotes: [523.25, 659.25, 783.99, 1046.5, 1318.5].map((n) => n * (0.96 + comboNorm * 0.12)),
      waveform: 'triangle',
    };
  }

  if (input.kind === 'smooth') {
    const intensity = clamp(0.48 + speedNorm * 0.32 + comboNorm * 0.2, 0.45, 0.96);
    return {
      kind: 'smooth',
      intensity,
      pitchScale,
      baseFreq: 490 * pitchScale,
      peakFreq: 980 * pitchScale,
      harmonicFreq: 735 * pitchScale,
      harmonicPeakFreq: 1470 * pitchScale,
      duration: 0.24,
      whooshDuration: 0.3,
      whooshFilterStart: 620 + speedNorm * 260,
      whooshFilterEnd: 2450 + speedNorm * 850,
      whooshGain: lerp(0.08, 0.15, intensity),
      subThumpFreq: 118,
      subThumpGain: 0.08,
      chordNotes: [587.33 * pitchScale, 880 * pitchScale, 1174.66 * pitchScale],
      waveform: 'triangle',
    };
  }

  // Default: 'ramp' boost pad / ramp launch surge
  const intensity = clamp(0.58 + speedNorm * 0.3 + comboNorm * 0.12, 0.52, 0.98);
  return {
    kind: 'ramp',
    intensity,
    pitchScale,
    baseFreq: 340 * pitchScale,
    peakFreq: 920 * pitchScale,
    harmonicFreq: 510 * pitchScale,
    harmonicPeakFreq: 1380 * pitchScale,
    duration: 0.32,
    whooshDuration: 0.38,
    whooshFilterStart: 420 + speedNorm * 240,
    whooshFilterEnd: 2600 + speedNorm * 900,
    whooshGain: lerp(0.12, 0.2, intensity),
    subThumpFreq: 102,
    subThumpGain: lerp(0.12, 0.19, intensity),
    chordNotes: [440 * pitchScale, 659.25 * pitchScale, 880 * pitchScale],
    waveform: 'triangle',
  };
}

/**
 * Computes physics-reactive synthesis parameters for landing jumps,
 * scaling impact thud, surface texture, bike suspension rattle, and smooth boost chimes
 * from touchdown vertical speed, air time, and active track surface.
 */
export function computeLandingSfxRecipe(input: LandingSfxInput): LandingSfxRecipe {
  const impactNorm = clamp((Math.abs(input.impactSpeed) - 2.5) / 13.5, 0, 1);
  const airNorm = clamp(input.airTime / 1.2, 0, 1);
  const speedNorm = clamp((input.speed - 12) / 22, 0, 1);
  const energy = clamp(impactNorm * 0.72 + airNorm * 0.28, 0, 1);

  const surface = getSurfaceAcousticProfile(input.theme);
  const intensity = clamp(0.24 + energy * 0.76, 0.24, 1);
  // Harder landings drop pitch lower and punch deeper; light hops sound crisp and higher
  const pitchScale = Number(lerp(1.16, 0.78, energy).toFixed(3));

  const smoothSparkleNotes = input.smooth
    ? [523.25, 783.99, 1046.5, 1318.5].map((n) => n * lerp(0.98, 1.18, speedNorm))
    : [];

  return {
    intensity,
    pitchScale,
    thumpFreqStart: lerp(162, 108, energy),
    thumpFreqEnd: lerp(78, 42, energy),
    thumpGain: lerp(0.08, 0.26, energy),
    thumpDuration: lerp(0.075, 0.185, energy),
    surfaceFilterFreq: surface.filterFreq * lerp(0.92, 1.24, speedNorm),
    surfaceFilterQ: surface.filterQ,
    surfaceNoiseGain: lerp(0.04, 0.16, energy) * surface.noiseGainMul,
    surfaceNoiseDuration: lerp(0.055, 0.145, energy),
    woodKnockFreq: surface.knockFreq * pitchScale,
    suspensionTwangGain: energy > 0.34 ? lerp(0.025, 0.1, (energy - 0.34) / 0.66) : 0,
    suspensionFreq: lerp(290, 210, energy),
    smoothSparkleNotes,
  };
}

/**
 * Computes material-distinct, impact-scaled synthesis parameters for all collisions
 * (obstacles, hazards, power-smashes, water splashes, and multiplayer track recovery).
 */
export function computeCollisionSfxRecipe(input: CollisionSfxInput): CollisionSfxRecipe {
  const speedNorm = clamp((input.impactSpeed - 7) / 20, 0, 1);
  const intensity = clamp(0.38 + speedNorm * 0.62, 0.35, 1);
  const pitchScale = Number(lerp(0.92, 1.18, speedNorm).toFixed(3));
  const fishPopAccent = Boolean(input.fishBouncedOut);

  switch (input.kind) {
    case 'beach_ball':
      return {
        kind: 'beach_ball',
        intensity: clamp(intensity * 0.9, 0.35, 0.95),
        pitchScale,
        bodyFreqStart: 145 * pitchScale,
        bodyFreqEnd: 310 * pitchScale, // upward elastic rubber bounce!
        bodyDuration: 0.22,
        bodyGain: lerp(0.14, 0.22, speedNorm),
        bodyWaveform: 'sine',
        noiseFilterFreq: 520,
        noiseFilterQ: 1.6,
        noiseGain: lerp(0.05, 0.11, speedNorm),
        noiseDuration: 0.06,
        clatterDelays: [],
        accentFreqs: [260 * pitchScale, 390 * pitchScale],
        fishPopAccent,
      };

    case 'scattered_planks':
      return {
        kind: 'scattered_planks',
        intensity,
        pitchScale,
        bodyFreqStart: 220 * pitchScale,
        bodyFreqEnd: 88,
        bodyDuration: 0.16,
        bodyGain: lerp(0.12, 0.2, speedNorm),
        bodyWaveform: 'triangle',
        noiseFilterFreq: 780,
        noiseFilterQ: 2.8,
        noiseGain: lerp(0.12, 0.22, speedNorm),
        noiseDuration: 0.12,
        clatterDelays: [0, 0.048, 0.105],
        accentFreqs: [310 * pitchScale, 245 * pitchScale, 365 * pitchScale],
        fishPopAccent,
      };

    case 'tourist':
      return {
        kind: 'tourist',
        intensity: clamp(0.65 + speedNorm * 0.35, 0.65, 1),
        pitchScale,
        bodyFreqStart: 165,
        bodyFreqEnd: 52,
        bodyDuration: 0.26,
        bodyGain: lerp(0.19, 0.28, speedNorm),
        bodyWaveform: 'sawtooth',
        noiseFilterFreq: 340,
        noiseFilterQ: 1.2,
        noiseGain: lerp(0.14, 0.22, speedNorm),
        noiseDuration: 0.16,
        clatterDelays: [],
        // Playful startled bicycle horn double-honk
        accentFreqs: [466.16, 392.0],
        fishPopAccent,
      };

    case 'seagull':
      return {
        kind: 'seagull',
        intensity: clamp(0.45 + speedNorm * 0.45, 0.42, 0.92),
        pitchScale,
        bodyFreqStart: 1280 * pitchScale,
        bodyFreqEnd: 690 * pitchScale,
        bodyDuration: 0.24,
        bodyGain: lerp(0.1, 0.16, speedNorm),
        bodyWaveform: 'triangle',
        noiseFilterFreq: 1650,
        noiseFilterQ: 2.2,
        noiseGain: lerp(0.08, 0.15, speedNorm),
        noiseDuration: 0.18,
        clatterDelays: [0, 0.06],
        accentFreqs: [1480 * pitchScale, 920 * pitchScale],
        fishPopAccent,
      };

    case 'crab':
      return {
        kind: 'crab',
        intensity: clamp(0.42 + speedNorm * 0.45, 0.4, 0.9),
        pitchScale,
        bodyFreqStart: 320 * pitchScale,
        bodyFreqEnd: 115,
        bodyDuration: 0.15,
        bodyGain: lerp(0.12, 0.19, speedNorm),
        bodyWaveform: 'triangle',
        noiseFilterFreq: 1350,
        noiseFilterQ: 3.1,
        noiseGain: lerp(0.09, 0.16, speedNorm),
        noiseDuration: 0.08,
        clatterDelays: [0, 0.042],
        accentFreqs: [740 * pitchScale, 560 * pitchScale],
        fishPopAccent,
      };

    case 'smash':
      return {
        kind: 'smash',
        intensity: clamp(0.7 + speedNorm * 0.3, 0.68, 1),
        pitchScale,
        bodyFreqStart: 240 * pitchScale,
        bodyFreqEnd: 74,
        bodyDuration: 0.22,
        bodyGain: lerp(0.16, 0.24, speedNorm),
        bodyWaveform: 'sawtooth',
        noiseFilterFreq: 1450,
        noiseFilterQ: 1.4,
        noiseGain: lerp(0.16, 0.26, speedNorm),
        noiseDuration: 0.19,
        clatterDelays: [0, 0.045],
        accentFreqs: [587.33 * pitchScale, 880 * pitchScale, 1174.66 * pitchScale],
        fishPopAccent: false,
      };

    case 'water':
    case 'gap':
      return {
        kind: input.kind,
        intensity: clamp(0.62 + speedNorm * 0.35, 0.6, 1),
        pitchScale,
        bodyFreqStart: 210,
        bodyFreqEnd: 58,
        bodyDuration: 0.28,
        bodyGain: lerp(0.14, 0.22, speedNorm),
        bodyWaveform: 'sine',
        noiseFilterFreq: 980,
        noiseFilterQ: 1.1,
        noiseGain: lerp(0.18, 0.28, speedNorm),
        noiseDuration: 0.34,
        clatterDelays: [0.05, 0.12, 0.2],
        accentFreqs: [420, 560, 740],
        fishPopAccent: false,
      };

    case 'recovery':
      return {
        kind: 'recovery',
        intensity: 0.62,
        pitchScale: 1.0,
        bodyFreqStart: 220,
        bodyFreqEnd: 520,
        bodyDuration: 0.2,
        bodyGain: 0.13,
        bodyWaveform: 'triangle',
        noiseFilterFreq: 1100,
        noiseFilterQ: 1.6,
        noiseGain: 0.1,
        noiseDuration: 0.15,
        clatterDelays: [],
        accentFreqs: [523.25, 659.25],
        fishPopAccent: false,
      };

    case 'barricade':
    default:
      return {
        kind: 'barricade',
        intensity,
        pitchScale,
        bodyFreqStart: 195 * pitchScale,
        bodyFreqEnd: 62,
        bodyDuration: 0.22,
        bodyGain: lerp(0.15, 0.25, speedNorm),
        bodyWaveform: 'sawtooth',
        noiseFilterFreq: 620,
        noiseFilterQ: 1.8,
        noiseGain: lerp(0.13, 0.23, speedNorm),
        noiseDuration: 0.15,
        clatterDelays: [0, 0.055],
        accentFreqs: [290 * pitchScale, 180],
        fishPopAccent,
      };
  }
}

/**
 * Computes dynamic jump / ramp-takeoff sound parameters scaled by vertical takeoff velocity & speed.
 */
export function computeJumpSfxRecipe(input: JumpSfxInput): JumpSfxRecipe {
  const vyNorm = clamp((input.takeoffVy - 8) / 8, 0, 1);
  const speedNorm = clamp((input.speed - 12) / 22, 0, 1);
  const pitchScale = Number(lerp(0.95, 1.24, vyNorm * 0.6 + speedNorm * 0.4).toFixed(3));
  const intensity = clamp(0.45 + vyNorm * 0.35 + (input.isRampLaunch ? 0.2 : 0), 0.45, 1);

  return {
    intensity,
    pitchScale,
    sweepStart: (input.isRampLaunch ? 235 : 265) * pitchScale,
    sweepEnd: (input.isRampLaunch ? 760 : 590) * pitchScale,
    duration: input.isRampLaunch ? 0.22 : 0.15,
    gain: lerp(0.11, 0.17, intensity),
    whooshGain: input.isRampLaunch ? lerp(0.1, 0.16, speedNorm) : lerp(0.03, 0.065, speedNorm),
    whooshFilterFreq: input.isRampLaunch ? 1450 : 980,
    kickboardFreq: input.isRampLaunch ? 165 : 0,
    kickboardGain: input.isRampLaunch ? 0.14 : 0,
  };
}
