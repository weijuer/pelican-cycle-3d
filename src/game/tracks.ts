import type { RgbColor } from './weather.ts';

export type TrackThemeId = 'tropical' | 'volcano' | 'sakura' | 'glacier';

export interface TrackThemePreset {
  id: TrackThemeId;
  nameZh: string;
  nameEn: string;
  difficultyZh: string;
  difficultyStars: number; // 1..4
  descriptionZh: string;
  badgeHex: string;
  // Route geometry & gameplay rhythm modifiers
  curveScale: number;
  elevationScale: number;
  widthBonus: number;
  gapChanceBoost: number;
  speedBonus: number;
  fishCountBonus: number;
  rampChanceBoost: number;
  // 3D Biome surface palette (multiplies cleanly with Sunny/Rainy/Sunset weather!)
  palette: {
    woodTint: RgbColor;
    woodDarkHex: number;
    railHex: number;
    sandTint: RgbColor;
    oceanTint: RgbColor;
    foamHex: number;
    skyAccentTint: RgbColor;
  };
}

function hexRgb(hex: number): RgbColor {
  return {
    r: ((hex >> 16) & 0xff) / 255,
    g: ((hex >> 8) & 0xff) / 255,
    b: (hex & 0xff) / 255,
  };
}

export const TRACK_THEMES: TrackThemePreset[] = [
  {
    id: 'tropical',
    nameZh: '阳光椰林湾',
    nameEn: 'Sunny Cove',
    difficultyZh: '标准海滨',
    difficultyStars: 2,
    descriptionZh: '经典热带椰林木栈道，曲线舒展、沙岸明朗，最适合轻松驰骋',
    badgeHex: '#17a7bd',
    curveScale: 1.0,
    elevationScale: 1.0,
    widthBonus: 0,
    gapChanceBoost: 0,
    speedBonus: 0,
    fishCountBonus: 0,
    rampChanceBoost: 0,
    palette: {
      woodTint: hexRgb(0xffffff),
      woodDarkHex: 0x7d5736,
      railHex: 0xfbf8f2,
      sandTint: hexRgb(0xffffff),
      oceanTint: hexRgb(0xffffff),
      foamHex: 0xe6fbff,
      skyAccentTint: hexRgb(0xffffff),
    },
  },
  {
    id: 'volcano',
    nameZh: '火山熔岩礁',
    nameEn: 'Volcano Reef',
    difficultyZh: '陡坡竞速',
    difficultyStars: 3,
    descriptionZh: '玄武岩黑礁与发光熔岩晶柱，起伏陡坡更刺激、跳台加速更频繁',
    badgeHex: '#e65539',
    curveScale: 1.26,
    elevationScale: 1.45,
    widthBonus: -0.15,
    gapChanceBoost: 0.08,
    speedBonus: 0.8,
    fishCountBonus: 0,
    rampChanceBoost: 0.18,
    palette: {
      woodTint: hexRgb(0xc28a74),
      woodDarkHex: 0x452822,
      railHex: 0xf7b98f,
      sandTint: hexRgb(0x6e605b),
      oceanTint: hexRgb(0xd99b82),
      foamHex: 0xffc694,
      skyAccentTint: hexRgb(0xffdfd2),
    },
  },
  {
    id: 'sakura',
    nameZh: '霓虹樱花港',
    nameEn: 'Sakura Harbor',
    difficultyZh: '鱼群狂潮',
    difficultyStars: 2,
    descriptionZh: '落樱滨海与朱红鸟居灯笼栈道，赛道更宽敞、小鱼连击超爽快',
    badgeHex: '#ec6b9b',
    curveScale: 1.08,
    elevationScale: 0.92,
    widthBonus: 0.45,
    gapChanceBoost: -0.04,
    speedBonus: 0.35,
    fishCountBonus: 2,
    rampChanceBoost: 0.1,
    palette: {
      woodTint: hexRgb(0xffdfe8),
      woodDarkHex: 0x8f4c5e,
      railHex: 0xfff5f8,
      sandTint: hexRgb(0xffe9ef),
      oceanTint: hexRgb(0xcff3ff),
      foamHex: 0xfff2f7,
      skyAccentTint: hexRgb(0xfff0f5),
    },
  },
  {
    id: 'glacier',
    nameZh: '极光冰川桥',
    nameEn: 'Glacier Bridge',
    difficultyZh: '极速断桥',
    difficultyStars: 4,
    descriptionZh: '晶莹雪原冰山与企鹅聚落，极速冰道叠加密集断桥，专治高手',
    badgeHex: '#3b82f6',
    curveScale: 1.18,
    elevationScale: 1.18,
    widthBonus: -0.18,
    gapChanceBoost: 0.16,
    speedBonus: 1.35,
    fishCountBonus: 1,
    rampChanceBoost: 0.14,
    palette: {
      woodTint: hexRgb(0xcceeff),
      woodDarkHex: 0x496d8a,
      railHex: 0xf0fbff,
      sandTint: hexRgb(0xf2fbff),
      oceanTint: hexRgb(0x9bd3ff),
      foamHex: 0xffffff,
      skyAccentTint: hexRgb(0xe8f6ff),
    },
  },
];

export function getTrackTheme(id: TrackThemeId): TrackThemePreset {
  return TRACK_THEMES.find((t) => t.id === id) ?? TRACK_THEMES[0];
}

export function getNextTrackTheme(current: TrackThemeId): TrackThemeId {
  const idx = TRACK_THEMES.findIndex((t) => t.id === current);
  return TRACK_THEMES[(idx + 1) % TRACK_THEMES.length].id;
}
