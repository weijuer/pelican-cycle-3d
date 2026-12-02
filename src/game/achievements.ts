import type { TrackThemeId } from './tracks.ts';
import type {
  AchievementDefinition,
  AchievementProgressState,
  AchievementToast,
  PelicanAccessoryId,
  PelicanHatId,
} from './types.ts';

export const ACHIEVEMENT_STORAGE_KEY = 'pelicycle_achievements_v2';

/**
 * 12 escalating coastal cycling achievements across 4 difficulty tiers (Lv1 入门 -> Lv4 传说).
 * Higher tiers demand stronger combos, speed, gap leaps, long distance, and sudden-weather mastery,
 * unlocking richer 3D Pelican Hats and combinable 3D Accessories!
 */
export const ACHIEVEMENTS: AchievementDefinition[] = [
  // ---- Tier 1: 入门 ----
  {
    id: 'first_bite',
    code: 'FIRST_BITE',
    title: 'Fresh Catch',
    titleZh: '初尝鲜鱼',
    description: '单局收集 12 条海滨小鱼',
    metric: 'fish',
    target: 12,
    tier: 1,
    accentHex: '#2ec4e6',
    icon: 'fish',
    hatReward: 'bucket',
    trackThemeReward: 'tropical',
  },
  {
    id: 'combo_master',
    code: 'COMBO_MASTER',
    title: 'Combo Master',
    titleZh: '连吃大师',
    description: '达成 10 连吃小鱼不断档',
    metric: 'combo',
    target: 10,
    tier: 1,
    accentHex: '#f59e0b',
    icon: 'flame',
    hatReward: 'straw',
  },
  // ---- Tier 2: 进阶 ----
  {
    id: 'speedster',
    code: 'SPEEDSTER',
    title: 'Speedster',
    titleZh: '极速飞翼',
    description: '骑行时速突破 85 km/h',
    metric: 'maxSpeedKmh',
    target: 85,
    tier: 2,
    accentHex: '#0ea5e9',
    icon: 'zap',
    accessoryReward: 'sunglasses',
  },
  {
    id: 'gap_jumper',
    code: 'GAP_JUMPER',
    title: 'Gap Jumper',
    titleZh: '飞跃断桥',
    description: '单局凌空跃过 4 处木栈道空档',
    metric: 'gapsCleared',
    target: 4,
    tier: 2,
    accentHex: '#f46b55',
    icon: 'leap',
    hatReward: 'captain',
    trackThemeReward: 'sakura',
  },
  {
    id: 'storm_rider',
    code: 'STORM_RIDER',
    title: 'Storm Rider',
    titleZh: '逆风骑手',
    description: '单局成功穿越 1 次突发强风或迷雾',
    metric: 'weatherEventsSurvived',
    target: 1,
    tier: 2,
    accentHex: '#0284c7',
    icon: 'wind',
    accessoryReward: 'goggles',
  },
  // ---- Tier 3: 挑战 ----
  {
    id: 'distance_king',
    code: 'DISTANCE_KING',
    title: 'Distance King',
    titleZh: '远航王者',
    description: '单局海滨骑行突破 450 米',
    metric: 'distance',
    target: 450,
    tier: 3,
    accentHex: '#10b981',
    icon: 'trophy',
    hatReward: 'aviator',
    trackThemeReward: 'volcano',
  },
  {
    id: 'combo_god',
    code: 'COMBO_GOD',
    title: 'Frenzy Virtuoso',
    titleZh: '狂潮之神',
    description: '单局达成 20 连吃狂潮不中断',
    metric: 'combo',
    target: 20,
    tier: 3,
    accentHex: '#ec4899',
    icon: 'flame',
    accessoryReward: 'lei',
  },
  {
    id: 'sky_acrobat',
    code: 'SKY_ACROBAT',
    title: 'Sky Acrobat',
    titleZh: '断桥飞侠',
    description: '单局连续跃过 8 处木栈道空档',
    metric: 'gapsCleared',
    target: 8,
    tier: 3,
    accentHex: '#d97706',
    icon: 'leap',
    hatReward: 'pirate',
  },
  {
    id: 'mach_pelican',
    code: 'MACH_PELICAN',
    title: 'Mach Pelican',
    titleZh: '音速鹈鹕',
    description: '极限冲刺时速突破 105 km/h',
    metric: 'maxSpeedKmh',
    target: 105,
    tier: 3,
    accentHex: '#6366f1',
    icon: 'zap',
    accessoryReward: 'cape',
  },
  // ---- Tier 4: 传说 ----
  {
    id: 'ocean_legend',
    code: 'OCEAN_LEGEND',
    title: 'Coastal Legend',
    titleZh: '海岸传奇',
    description: '单局收集 55 条小鱼或突破 800 米',
    metric: 'distance',
    target: 800,
    tier: 4,
    accentHex: '#8b5cf6',
    icon: 'crown',
    hatReward: 'crown',
    trackThemeReward: 'glacier',
  },
  {
    id: 'tempest_master',
    code: 'TEMPEST_MASTER',
    title: 'Tempest Master',
    titleZh: '风暴主宰',
    description: '单局顶住 3 次突发强风或迷雾挑战',
    metric: 'weatherEventsSurvived',
    target: 3,
    tier: 4,
    accentHex: '#06b6d4',
    icon: 'wind',
    accessoryReward: 'star_wings',
  },
  {
    id: 'coastal_emperor',
    code: 'COASTAL_EMPEROR',
    title: 'Coastal Emperor',
    titleZh: '海滨帝王',
    description: '单局极限远征突破 1200 米',
    metric: 'distance',
    target: 1200,
    tier: 4,
    accentHex: '#eab308',
    icon: 'trophy',
    hatReward: 'poseidon',
  },
];

export function getUnlockedHats(state: AchievementProgressState): PelicanHatId[] {
  const unlockedSet = new Set(state.unlockedIds);
  const hats: PelicanHatId[] = ['none'];
  for (const def of ACHIEVEMENTS) {
    if (def.hatReward && unlockedSet.has(def.id) && !hats.includes(def.hatReward)) {
      hats.push(def.hatReward);
    }
  }
  return hats;
}

export function getUnlockedAccessories(state: AchievementProgressState): PelicanAccessoryId[] {
  const unlockedSet = new Set(state.unlockedIds);
  const accs: PelicanAccessoryId[] = ['none'];
  for (const def of ACHIEVEMENTS) {
    if (def.accessoryReward && unlockedSet.has(def.id) && !accs.includes(def.accessoryReward)) {
      accs.push(def.accessoryReward);
    }
  }
  return accs;
}

export interface TrackThemeMedalEntry {
  themeId: TrackThemeId;
  achievement: AchievementDefinition;
  unlocked: boolean;
  bestValue: number;
  progressRatio: number;
}

const TRACK_MEDAL_ORDER: TrackThemeId[] = ['tropical', 'sakura', 'volcano', 'glacier'];

export function getUnlockedTrackRewards(state: AchievementProgressState): TrackThemeId[] {
  const unlockedSet = new Set(state.unlockedIds);
  const rewards: TrackThemeId[] = [];
  for (const themeId of TRACK_MEDAL_ORDER) {
    const def = ACHIEVEMENTS.find((a) => a.trackThemeReward === themeId);
    if (def && unlockedSet.has(def.id)) {
      rewards.push(themeId);
    }
  }
  return rewards;
}

export function getTrackThemeMedals(state: AchievementProgressState): TrackThemeMedalEntry[] {
  const unlockedSet = new Set(state.unlockedIds);
  const entries: TrackThemeMedalEntry[] = [];
  for (const themeId of TRACK_MEDAL_ORDER) {
    const achievement = ACHIEVEMENTS.find((a) => a.trackThemeReward === themeId);
    if (!achievement) continue;
    const unlocked = unlockedSet.has(achievement.id);
    const bestValue = state.bestValues[achievement.id] ?? 0;
    const progressRatio = unlocked
      ? 1
      : Math.max(0, Math.min(1, bestValue / Math.max(1, achievement.target)));
    entries.push({
      themeId,
      achievement,
      unlocked,
      bestValue,
      progressRatio,
    });
  }
  return entries;
}

export interface RunPerformanceSample {
  distance: number;
  fish: number;
  combo: number;
  maxSpeedKmh: number;
  gapsCleared: number;
  weatherEventsSurvived?: number;
}

export function createInitialAchievementState(): AchievementProgressState {
  const bestValues: Record<string, number> = {};
  for (const a of ACHIEVEMENTS) {
    bestValues[a.id] = 0;
  }
  return {
    unlockedIds: [],
    bestValues,
  };
}

export function loadAchievementState(): AchievementProgressState {
  const base = createInitialAchievementState();
  try {
    const raw =
      localStorage.getItem(ACHIEVEMENT_STORAGE_KEY) ??
      localStorage.getItem('pelicycle_achievements_v1');
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<AchievementProgressState>;
    const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
    const unlockedIds = Array.isArray(parsed.unlockedIds)
      ? parsed.unlockedIds.filter((id): id is string => typeof id === 'string' && validIds.has(id))
      : [];
    const bestValues = { ...base.bestValues };
    if (parsed.bestValues && typeof parsed.bestValues === 'object') {
      for (const a of ACHIEVEMENTS) {
        const v = Number(parsed.bestValues[a.id]);
        if (Number.isFinite(v) && v >= 0) {
          bestValues[a.id] = v;
        }
      }
    }
    return { unlockedIds, bestValues };
  } catch {
    return base;
  }
}

export function saveAchievementState(state: AchievementProgressState): void {
  try {
    localStorage.setItem(ACHIEVEMENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function getMetricValue(
  sample: RunPerformanceSample,
  metric: AchievementDefinition['metric']
): number {
  switch (metric) {
    case 'distance':
      return Math.floor(sample.distance);
    case 'fish':
      return sample.fish;
    case 'combo':
      return sample.combo;
    case 'maxSpeedKmh':
      return Math.round(sample.maxSpeedKmh);
    case 'gapsCleared':
      return sample.gapsCleared;
    case 'weatherEventsSurvived':
      return sample.weatherEventsSurvived ?? 0;
  }
}

/**
 * Pure achievement evaluation step.
 * Updates persisted best values and returns any newly unlocked achievements as toast items.
 */
export function evaluateAchievements(
  prevState: AchievementProgressState,
  sample: RunPerformanceSample,
  nowMs: number
): {
  nextState: AchievementProgressState;
  newlyUnlocked: AchievementToast[];
  changed: boolean;
} {
  const unlockedSet = new Set(prevState.unlockedIds);
  const nextBest = { ...prevState.bestValues };
  const newlyUnlocked: AchievementToast[] = [];
  let changed = false;

  for (const def of ACHIEVEMENTS) {
    let val = getMetricValue(sample, def.metric);
    // Special dual condition for Coastal Legend (800m OR 55 fish)
    if (def.id === 'ocean_legend' && sample.fish >= 55) {
      val = Math.max(val, def.target);
    }

    if (val > (nextBest[def.id] ?? 0)) {
      nextBest[def.id] = val;
      changed = true;
    }

    if (!unlockedSet.has(def.id) && val >= def.target) {
      unlockedSet.add(def.id);
      changed = true;
      newlyUnlocked.push({
        id: def.id,
        title: def.title,
        titleZh: def.titleZh,
        description: def.description,
        accentHex: def.accentHex,
        icon: def.icon,
        hatReward: def.hatReward,
        accessoryReward: def.accessoryReward,
        trackThemeReward: def.trackThemeReward,
        unlockedAt: nowMs,
      });
    }
  }

  return {
    nextState: changed
      ? { unlockedIds: Array.from(unlockedSet), bestValues: nextBest }
      : prevState,
    newlyUnlocked,
    changed,
  };
}
