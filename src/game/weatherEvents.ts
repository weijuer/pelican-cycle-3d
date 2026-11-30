export type SuddenWeatherEventKind = 'none' | 'gale' | 'fog';

export interface SuddenWeatherEventState {
  activeKind: SuddenWeatherEventKind;
  windDirection: -1 | 1;
  remainingSec: number;
  durationSec: number;
  intensity: number; // 0..1 smooth ramp in/out
  cooldownSec: number;
  eventsSurvived: number;
}

export interface WeatherEventPhysicsModifiers {
  lateralForce: number; // m/s lateral wind push during crosswind gale
  dragMultiplier: number; // speed multiplier (e.g. 0.86 in gale, 0.92 in fog)
  fogNearOverride: number | null;
  fogFarOverride: number | null;
  windAudioBoost: number; // 0..1 extra procedural wind howl gain
}

export interface SuddenWeatherEventStepResult {
  started: SuddenWeatherEventKind | null;
  ended: SuddenWeatherEventKind | null;
  modifiers: WeatherEventPhysicsModifiers;
}

export const NEUTRAL_WEATHER_EVENT_MODIFIERS: WeatherEventPhysicsModifiers = {
  lateralForce: 0,
  dragMultiplier: 1.0,
  fogNearOverride: null,
  fogFarOverride: null,
  windAudioBoost: 0,
};

export function createSuddenWeatherEventState(): SuddenWeatherEventState {
  return {
    activeKind: 'none',
    windDirection: 1,
    remainingSec: 0,
    durationSec: 0,
    intensity: 0,
    cooldownSec: 11,
    eventsSurvived: 0,
  };
}

export function getWeatherEventModifiers(
  state: SuddenWeatherEventState
): WeatherEventPhysicsModifiers {
  if (state.activeKind === 'none' || state.intensity <= 0.001) {
    return NEUTRAL_WEATHER_EVENT_MODIFIERS;
  }

  const k = Math.max(0, Math.min(1, state.intensity));

  if (state.activeKind === 'gale') {
    return {
      lateralForce: state.windDirection * 3.25 * k,
      dragMultiplier: 1 - 0.14 * k,
      fogNearOverride: null,
      fogFarOverride: null,
      windAudioBoost: 0.85 * k,
    };
  }

  // Dense coastal sea fog: dramatically pulls fog visibility inward & adds damp rolling resistance
  return {
    lateralForce: 0,
    dragMultiplier: 1 - 0.08 * k,
    fogNearOverride: 16,
    fogFarOverride: 74,
    windAudioBoost: 0.18 * k,
  };
}

/**
 * Force-trigger a sudden weather event (used for testing/preview query params or scripted drama).
 */
export function forceSuddenWeatherEvent(
  state: SuddenWeatherEventState,
  kind: SuddenWeatherEventKind,
  windDirection: -1 | 1 = 1,
  durationSec = 9.0
): WeatherEventPhysicsModifiers {
  if (kind === 'none') {
    state.activeKind = 'none';
    state.remainingSec = 0;
    state.durationSec = 0;
    state.intensity = 0;
    state.cooldownSec = 14;
    return NEUTRAL_WEATHER_EVENT_MODIFIERS;
  }
  state.activeKind = kind;
  state.windDirection = windDirection;
  state.durationSec = durationSec;
  state.remainingSec = durationSec;
  state.intensity = 1;
  state.cooldownSec = 0;
  return getWeatherEventModifiers(state);
}

/**
 * Advance the sudden weather event state machine during long-distance runs.
 * Only triggers once distance >= 120m (Level 2+) so early play stays calm and welcoming.
 */
export function stepSuddenWeatherEvent(
  state: SuddenWeatherEventState,
  dt: number,
  distance: number,
  level: number,
  isPlaying: boolean,
  rng: () => number = Math.random
): SuddenWeatherEventStepResult {
  let started: SuddenWeatherEventKind | null = null;
  let ended: SuddenWeatherEventKind | null = null;

  if (!isPlaying) {
    if (state.activeKind === 'none') {
      state.intensity = Math.max(0, state.intensity - dt * 1.5);
    }
    return { started, ended, modifiers: getWeatherEventModifiers(state) };
  }

  if (state.activeKind !== 'none') {
    state.remainingSec = Math.max(0, state.remainingSec - dt);
    const elapsed = state.durationSec - state.remainingSec;

    // Smooth 1.2s ramp-in & 1.6s ramp-out envelope
    const fadeIn = Math.min(1, elapsed / 1.2);
    const fadeOut = Math.min(1, state.remainingSec / 1.6);
    state.intensity = Math.max(0, Math.min(fadeIn, fadeOut));

    if (state.remainingSec <= 0) {
      ended = state.activeKind;
      state.activeKind = 'none';
      state.intensity = 0;
      state.eventsSurvived += 1;
      // Shorter cooldown at higher levels so long runs stay thrilling yet fair
      const baseCooldown = Math.max(12, 22 - Math.min(8, (level - 1) * 1.6));
      state.cooldownSec = baseCooldown + rng() * 6;
    }

    return { started, ended, modifiers: getWeatherEventModifiers(state) };
  }

  // Idle state: wait until distance >= 120m (Level 2+) before triggering sudden coastal weather
  if (distance >= 120) {
    state.cooldownSec = Math.max(0, state.cooldownSec - dt);
    if (state.cooldownSec <= 0) {
      const kind: SuddenWeatherEventKind = rng() < 0.54 ? 'gale' : 'fog';
      state.activeKind = kind;
      state.windDirection = rng() < 0.5 ? -1 : 1;
      state.durationSec = 7.5 + Math.min(3.0, (level - 1) * 0.45) + rng() * 1.8;
      state.remainingSec = state.durationSec;
      state.intensity = 0.08;
      started = kind;
    }
  }

  return { started, ended, modifiers: getWeatherEventModifiers(state) };
}
