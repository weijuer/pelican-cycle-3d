export type WeatherCondition = 'sunny' | 'rainy' | 'sunset';

export const WEATHER_ORDER: WeatherCondition[] = ['sunny', 'rainy', 'sunset'];
export const WEATHER_CYCLE_SECONDS = 26; // auto-advances every 26s of gameplay
export const WEATHER_BLEND_SECONDS = 4.2; // smooth cinematic transition duration

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface WeatherLightingSample {
  skyZenith: RgbColor;
  skyMid: RgbColor;
  skyHorizon: RgbColor;
  skyNadir: RgbColor;
  bgColor: RgbColor;
  fogColor: RgbColor;
  fogNear: number;
  fogFar: number;
  sunColor: RgbColor;
  sunIntensity: number;
  sunOffset: [number, number, number];
  hemiSkyColor: RgbColor;
  hemiGroundColor: RgbColor;
  hemiIntensity: number;
  rimColor: RgbColor;
  rimIntensity: number;
  environmentIntensity: number;
  exposure: number;
  oceanTint: RgbColor;
  oceanRoughness: number;
  woodRoughness: number;
  sandTint: RgbColor;
  rainOpacity: number;
  sunsetDiscOpacity: number;
}

export interface WeatherLabelInfo {
  id: WeatherCondition;
  labelZh: string;
  labelEn: string;
}

export const WEATHER_LABELS: Record<WeatherCondition, WeatherLabelInfo> = {
  sunny: { id: 'sunny', labelZh: '晴朗海风', labelEn: 'Sunny' },
  rainy: { id: 'rainy', labelZh: '热带阵雨', labelEn: 'Rainy' },
  sunset: { id: 'sunset', labelZh: '落日橘海', labelEn: 'Sunset' },
};

function hexToRgb(hex: number): RgbColor {
  return {
    r: ((hex >> 16) & 0xff) / 255,
    g: ((hex >> 8) & 0xff) / 255,
    b: (hex & 0xff) / 255,
  };
}

export function rgbToCss(c: RgbColor): string {
  const r = Math.round(Math.max(0, Math.min(1, c.r)) * 255);
  const g = Math.round(Math.max(0, Math.min(1, c.g)) * 255);
  const b = Math.round(Math.max(0, Math.min(1, c.b)) * 255);
  return `rgb(${r}, ${g}, ${b})`;
}

export const WEATHER_PRESETS: Record<WeatherCondition, WeatherLightingSample> = {
  sunny: {
    skyZenith: hexToRgb(0x0c88c9),
    skyMid: hexToRgb(0x2fb4e3),
    skyHorizon: hexToRgb(0xe4fbff),
    skyNadir: hexToRgb(0x0784a4),
    bgColor: hexToRgb(0xa6ebf8),
    fogColor: hexToRgb(0xc6f4fc),
    fogNear: 105,
    fogFar: 255,
    sunColor: hexToRgb(0xfff4d6),
    sunIntensity: 1.42,
    sunOffset: [22, 42, 18],
    hemiSkyColor: hexToRgb(0x98e6fc),
    hemiGroundColor: hexToRgb(0xe8c484),
    hemiIntensity: 0.84,
    rimColor: hexToRgb(0x7be0ff),
    rimIntensity: 0.35,
    environmentIntensity: 0.44,
    exposure: 0.96,
    oceanTint: hexToRgb(0xffffff),
    oceanRoughness: 0.25,
    woodRoughness: 0.78,
    sandTint: hexToRgb(0xffffff),
    rainOpacity: 0,
    sunsetDiscOpacity: 0,
  },
  rainy: {
    skyZenith: hexToRgb(0x2e465e),
    skyMid: hexToRgb(0x56738c),
    skyHorizon: hexToRgb(0xaec2cf),
    skyNadir: hexToRgb(0x234c61),
    bgColor: hexToRgb(0x88a7ba),
    fogColor: hexToRgb(0x97b3c4),
    fogNear: 46,
    fogFar: 162,
    sunColor: hexToRgb(0xc7dff5),
    sunIntensity: 0.78,
    sunOffset: [12, 34, 10],
    hemiSkyColor: hexToRgb(0x8aa8c2),
    hemiGroundColor: hexToRgb(0x66747d),
    hemiIntensity: 0.92,
    rimColor: hexToRgb(0x98d2f2),
    rimIntensity: 0.56,
    environmentIntensity: 0.34,
    exposure: 0.86,
    oceanTint: hexToRgb(0x8bb2c4),
    oceanRoughness: 0.13,
    woodRoughness: 0.32,
    sandTint: hexToRgb(0xd4cfbf),
    rainOpacity: 0.72,
    sunsetDiscOpacity: 0,
  },
  sunset: {
    skyZenith: hexToRgb(0x313c7d),
    skyMid: hexToRgb(0xe26f58),
    skyHorizon: hexToRgb(0xffd27d),
    skyNadir: hexToRgb(0x9b4658),
    bgColor: hexToRgb(0xf7aa74),
    fogColor: hexToRgb(0xf7b278),
    fogNear: 70,
    fogFar: 210,
    sunColor: hexToRgb(0xff9a4d),
    sunIntensity: 1.56,
    sunOffset: [-34, 15, -24],
    hemiSkyColor: hexToRgb(0xffb580),
    hemiGroundColor: hexToRgb(0x87525e),
    hemiIntensity: 0.72,
    rimColor: hexToRgb(0xffd86b),
    rimIntensity: 0.72,
    environmentIntensity: 0.48,
    exposure: 0.98,
    oceanTint: hexToRgb(0xf4b692),
    oceanRoughness: 0.19,
    woodRoughness: 0.68,
    sandTint: hexToRgb(0xffdec2),
    rainOpacity: 0,
    sunsetDiscOpacity: 0.95,
  },
};

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  return {
    r: lerpNum(a.r, b.r, t),
    g: lerpNum(a.g, b.g, t),
    b: lerpNum(a.b, b.b, t),
  };
}

export function smoothstep01(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Pure interpolation between two WeatherLightingSamples for smooth atmospheric blending.
 */
export function blendWeatherLighting(
  from: WeatherCondition,
  to: WeatherCondition,
  rawT: number
): WeatherLightingSample {
  const a = WEATHER_PRESETS[from];
  const b = WEATHER_PRESETS[to];
  const t = smoothstep01(rawT);
  if (t <= 0) return a;
  if (t >= 1) return b;

  return {
    skyZenith: lerpRgb(a.skyZenith, b.skyZenith, t),
    skyMid: lerpRgb(a.skyMid, b.skyMid, t),
    skyHorizon: lerpRgb(a.skyHorizon, b.skyHorizon, t),
    skyNadir: lerpRgb(a.skyNadir, b.skyNadir, t),
    bgColor: lerpRgb(a.bgColor, b.bgColor, t),
    fogColor: lerpRgb(a.fogColor, b.fogColor, t),
    fogNear: lerpNum(a.fogNear, b.fogNear, t),
    fogFar: lerpNum(a.fogFar, b.fogFar, t),
    sunColor: lerpRgb(a.sunColor, b.sunColor, t),
    sunIntensity: lerpNum(a.sunIntensity, b.sunIntensity, t),
    sunOffset: [
      lerpNum(a.sunOffset[0], b.sunOffset[0], t),
      lerpNum(a.sunOffset[1], b.sunOffset[1], t),
      lerpNum(a.sunOffset[2], b.sunOffset[2], t),
    ],
    hemiSkyColor: lerpRgb(a.hemiSkyColor, b.hemiSkyColor, t),
    hemiGroundColor: lerpRgb(a.hemiGroundColor, b.hemiGroundColor, t),
    hemiIntensity: lerpNum(a.hemiIntensity, b.hemiIntensity, t),
    rimColor: lerpRgb(a.rimColor, b.rimColor, t),
    rimIntensity: lerpNum(a.rimIntensity, b.rimIntensity, t),
    environmentIntensity: lerpNum(a.environmentIntensity, b.environmentIntensity, t),
    exposure: lerpNum(a.exposure, b.exposure, t),
    oceanTint: lerpRgb(a.oceanTint, b.oceanTint, t),
    oceanRoughness: lerpNum(a.oceanRoughness, b.oceanRoughness, t),
    woodRoughness: lerpNum(a.woodRoughness, b.woodRoughness, t),
    sandTint: lerpRgb(a.sandTint, b.sandTint, t),
    rainOpacity: lerpNum(a.rainOpacity, b.rainOpacity, t),
    sunsetDiscOpacity: lerpNum(a.sunsetDiscOpacity, b.sunsetDiscOpacity, t),
  };
}

export function getNextWeather(current: WeatherCondition): WeatherCondition {
  const idx = WEATHER_ORDER.indexOf(current);
  return WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
}

export interface WeatherCycleState {
  from: WeatherCondition;
  target: WeatherCondition;
  blendT: number; // 0..1 progress from `from` -> `target`
  holdTimer: number; // seconds elapsed in current `target` state
}

export function createWeatherCycleState(initial: WeatherCondition = 'sunny'): WeatherCycleState {
  return {
    from: initial,
    target: initial,
    blendT: 1,
    holdTimer: 0,
  };
}

/**
 * Advances dynamic weather state by `dt` seconds.
 * When `autoCycle` is true, automatically progresses sunny -> rainy -> sunset -> sunny.
 */
export function stepWeatherCycle(
  state: WeatherCycleState,
  dt: number,
  autoCycle: boolean,
  cycleSeconds = WEATHER_CYCLE_SECONDS,
  blendSeconds = WEATHER_BLEND_SECONDS
): { changed: boolean; lighting: WeatherLightingSample } {
  let changed = false;

  if (state.blendT < 1) {
    state.blendT = Math.min(1, state.blendT + dt / Math.max(0.1, blendSeconds));
    changed = true;
    if (state.blendT >= 1) {
      state.from = state.target;
    }
  } else if (autoCycle) {
    state.holdTimer += dt;
    if (state.holdTimer >= cycleSeconds) {
      state.holdTimer = 0;
      state.from = state.target;
      state.target = getNextWeather(state.target);
      state.blendT = 0;
      changed = true;
    }
  }

  return {
    changed,
    lighting: blendWeatherLighting(state.from, state.target, state.blendT),
  };
}

/**
 * Transitions immediately or smoothly to a requested weather target.
 */
export function setWeatherCycleTarget(
  state: WeatherCycleState,
  next: WeatherCondition,
  instant = false
): WeatherLightingSample {
  if (instant) {
    state.from = next;
    state.target = next;
    state.blendT = 1;
    state.holdTimer = 0;
  } else {
    state.from = state.blendT >= 0.5 ? state.target : state.from;
    state.target = next;
    state.blendT = 0;
    state.holdTimer = 0;
  }
  return blendWeatherLighting(state.from, state.target, state.blendT);
}
