import { smoothstep01, type WeatherCondition } from './weather';

export interface WeatherAudioMix {
  oceanSurfGain: number;
  surfFilterFreq: number;
  rainPatterGain: number;
  rainDropRate: number;
  thunderChancePerSec: number;
  birdChirpChancePerSec: number;
  eveningChorusGain: number;
  eveningChimeChancePerSec: number;
}

export const WEATHER_AUDIO_PRESETS: Record<WeatherCondition, WeatherAudioMix> = {
  sunny: {
    oceanSurfGain: 0.048,
    surfFilterFreq: 520,
    rainPatterGain: 0,
    rainDropRate: 0,
    thunderChancePerSec: 0,
    birdChirpChancePerSec: 0.44,
    eveningChorusGain: 0,
    eveningChimeChancePerSec: 0,
  },
  rainy: {
    oceanSurfGain: 0.062,
    surfFilterFreq: 690,
    rainPatterGain: 0.145,
    rainDropRate: 6.5,
    thunderChancePerSec: 0.145,
    birdChirpChancePerSec: 0.015,
    eveningChorusGain: 0,
    eveningChimeChancePerSec: 0,
  },
  sunset: {
    oceanSurfGain: 0.068,
    surfFilterFreq: 370,
    rainPatterGain: 0,
    rainDropRate: 0,
    thunderChancePerSec: 0,
    birdChirpChancePerSec: 0.12,
    eveningChorusGain: 0.052,
    eveningChimeChancePerSec: 0.18,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Smoothly blends continuous ambient audio layer gains and event rates between two weather states.
 */
export function blendWeatherAudioMix(
  from: WeatherCondition,
  to: WeatherCondition,
  rawT: number
): WeatherAudioMix {
  const a = WEATHER_AUDIO_PRESETS[from];
  const b = WEATHER_AUDIO_PRESETS[to];
  const t = smoothstep01(rawT);
  if (t <= 0) return a;
  if (t >= 1) return b;

  return {
    oceanSurfGain: lerp(a.oceanSurfGain, b.oceanSurfGain, t),
    surfFilterFreq: lerp(a.surfFilterFreq, b.surfFilterFreq, t),
    rainPatterGain: lerp(a.rainPatterGain, b.rainPatterGain, t),
    rainDropRate: lerp(a.rainDropRate, b.rainDropRate, t),
    thunderChancePerSec: lerp(a.thunderChancePerSec, b.thunderChancePerSec, t),
    birdChirpChancePerSec: lerp(a.birdChirpChancePerSec, b.birdChirpChancePerSec, t),
    eveningChorusGain: lerp(a.eveningChorusGain, b.eveningChorusGain, t),
    eveningChimeChancePerSec: lerp(a.eveningChimeChancePerSec, b.eveningChimeChancePerSec, t),
  };
}

export interface AmbientEventSchedulerState {
  birdCooldown: number;
  thunderCooldown: number;
  dropletAccum: number;
  chimeCooldown: number;
}

export interface AmbientAudioEvents {
  birdChirp: boolean;
  seagullCall: boolean;
  thunderIntensity: number; // 0 if none, 0.55..1.0 when thunder claps
  rainDroplet: boolean;
  eveningChime: boolean;
}

export function createAmbientSchedulerState(): AmbientEventSchedulerState {
  return {
    birdCooldown: 0.9,
    thunderCooldown: 1.6,
    dropletAccum: 0,
    chimeCooldown: 1.4,
  };
}

/**
 * Advances weather-driven ambient sound event cooldowns and emits one-shot acoustic cues.
 */
export function stepAmbientEventTimers(
  state: AmbientEventSchedulerState,
  mix: WeatherAudioMix,
  dt: number,
  rng: () => number = Math.random
): AmbientAudioEvents {
  const events: AmbientAudioEvents = {
    birdChirp: false,
    seagullCall: false,
    thunderIntensity: 0,
    rainDroplet: false,
    eveningChime: false,
  };

  if (dt <= 0) return events;

  // Peaceful coastal songbirds & distant seagulls (most lively in sunny weather)
  state.birdCooldown = Math.max(0, state.birdCooldown - dt);
  if (mix.birdChirpChancePerSec > 0.02 && state.birdCooldown <= 0) {
    if (rng() < mix.birdChirpChancePerSec * dt * 2.2) {
      if (rng() < 0.28) {
        events.seagullCall = true;
      } else {
        events.birdChirp = true;
      }
      state.birdCooldown = 1.6 + rng() * 2.6;
    }
  }

  // Rolling thunderclaps during heavy rain
  state.thunderCooldown = Math.max(0, state.thunderCooldown - dt);
  if (mix.thunderChancePerSec > 0.04 && state.thunderCooldown <= 0) {
    if (rng() < mix.thunderChancePerSec * dt * 2.4) {
      events.thunderIntensity = 0.58 + rng() * 0.42;
      state.thunderCooldown = 5.2 + rng() * 5.8;
    }
  }

  // Tactile individual rain droplets over the rain patter bed
  if (mix.rainDropRate > 0.2) {
    state.dropletAccum += mix.rainDropRate * dt;
    if (state.dropletAccum >= 1) {
      state.dropletAccum -= 1;
      events.rainDroplet = true;
    }
  } else {
    state.dropletAccum = 0;
  }

  // Warm coastal evening chimes at sunset
  state.chimeCooldown = Math.max(0, state.chimeCooldown - dt);
  if (mix.eveningChimeChancePerSec > 0.03 && state.chimeCooldown <= 0) {
    if (rng() < mix.eveningChimeChancePerSec * dt * 2.1) {
      events.eveningChime = true;
      state.chimeCooldown = 3.2 + rng() * 3.8;
    }
  }

  return events;
}
