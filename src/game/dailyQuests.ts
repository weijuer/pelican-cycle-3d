import type { TrackThemeId } from './tracks.ts';
import type {
  AchievementIconKind,
  AchievementProgressState,
  AchievementToast,
  PelicanAccessoryId,
  PelicanHatId,
} from './types.ts';
import {
  getUnlockedAccessories as getAchievementAccessories,
  getUnlockedHats as getAchievementHats,
} from './achievements.ts';

export const DAILY_QUEST_STORAGE_KEY = 'pelicycle_daily_quests_v1';

export type DailyQuestMetric =
  | 'rampJumps'
  | 'tropicalCombo'
  | 'fish'
  | 'distance'
  | 'gapsCleared'
  | 'maxSpeedKmh';

export type DailyQuestReward =
  | { kind: 'hat'; id: PelicanHatId }
  | { kind: 'accessory'; id: PelicanAccessoryId };

export interface DailyQuestDefinition {
  id: string;
  titleZh: string;
  titleEn: string;
  descriptionZh: string;
  metric: DailyQuestMetric;
  target: number;
  unitZh: string;
  requiredTrack?: TrackThemeId;
  accentHex: string;
  icon: AchievementIconKind;
  reward: DailyQuestReward;
  /** true = accumulates across rides today; false = tracks best single-ride peak today */
  cumulative: boolean;
}

export interface DailyQuestEntry extends DailyQuestDefinition {
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface DailyQuestState {
  dateKey: string;
  quests: DailyQuestEntry[];
  bonusClaimed: boolean;
  /** Permanently unlocked limited-edition daily outfits (preserved across day rollovers) */
  unlockedHats: PelicanHatId[];
  unlockedAccessories: PelicanAccessoryId[];
}

export interface DailyRunDeltaSample {
  trackTheme: TrackThemeId;
  rampJumpsDelta: number;
  fishDelta: number;
  distanceDelta: number;
  gapsClearedDelta: number;
  comboPeak: number;
  maxSpeedKmhPeak: number;
}

export interface DailyQuestSummary {
  completedCount: number;
  totalCount: number;
  claimableCount: number;
  allCompleted: boolean;
  bonusClaimable: boolean;
}

export const DAILY_ALL_CLEAR_REWARD: DailyQuestReward = {
  kind: 'hat',
  id: 'coral_crown',
};

const CORE_RAMP_QUEST: DailyQuestDefinition = {
  id: 'daily_ramp_leaps',
  titleZh: '坡道腾跃达人',
  titleEn: 'Ramp Launch Pro',
  descriptionZh: '累计完成 3 次木栈道加速坡道腾跃',
  metric: 'rampJumps',
  target: 3,
  unitZh: '次',
  accentHex: '#f46b55',
  icon: 'leap',
  reward: { kind: 'hat', id: 'sunset_visor' },
  cumulative: true,
};

const CORE_TROPICAL_COMBO_QUEST: DailyQuestDefinition = {
  id: 'daily_tropical_combo',
  titleZh: '椰林连击狂潮',
  titleEn: 'Tropical Combo Ace',
  descriptionZh: '在 Tropical 热带椰林湾赛道达成 8 Combo 连吃',
  metric: 'tropicalCombo',
  target: 8,
  unitZh: '连击',
  requiredTrack: 'tropical',
  accentHex: '#1289a1',
  icon: 'flame',
  reward: { kind: 'accessory', id: 'tropical_scarf' },
  cumulative: false,
};

const ROTATING_THIRD_QUEST_POOL: DailyQuestDefinition[] = [
  {
    id: 'daily_coastal_cruise',
    titleZh: '海岸长途巡航',
    titleEn: 'Coastal Cruiser',
    descriptionZh: '今日累计骑行推进 350 米海滨栈道',
    metric: 'distance',
    target: 350,
    unitZh: 'm',
    accentHex: '#0ea5e9',
    icon: 'trophy',
    reward: { kind: 'accessory', id: 'neon_cape' },
    cumulative: true,
  },
  {
    id: 'daily_fish_harvest',
    titleZh: '鲜鱼大丰收',
    titleEn: 'Fresh Catch Haul',
    descriptionZh: '今日累计收集 18 条海滨跃水小鱼',
    metric: 'fish',
    target: 18,
    unitZh: '条',
    accentHex: '#f59e0b',
    icon: 'fish',
    reward: { kind: 'accessory', id: 'neon_cape' },
    cumulative: true,
  },
  {
    id: 'daily_gap_vault',
    titleZh: '飞跃木桥空档',
    titleEn: 'Boardwalk Vaulter',
    descriptionZh: '今日累计凌空跃过 3 处木栈道空档',
    metric: 'gapsCleared',
    target: 3,
    unitZh: '处',
    accentHex: '#8b5cf6',
    icon: 'zap',
    reward: { kind: 'accessory', id: 'neon_cape' },
    cumulative: true,
  },
];

export const LIMITED_DAILY_HAT_IDS: PelicanHatId[] = ['sunset_visor', 'coral_crown'];
export const LIMITED_DAILY_ACCESSORY_IDS: PelicanAccessoryId[] = ['tropical_scarf', 'neon_cape'];

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTimeUntilDailyReset(now: Date = new Date()): string {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}小时 ${String(minutes).padStart(2, '0')}分后刷新`;
}

function hashDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Deterministically builds today's 3 cycling quests:
 * 1) Ramp Jumps ('完成 3 次坡道腾跃') -> Sunset Visor
 * 2) Tropical Track Combo ('在 Tropical 赛道达成 8 Combo') -> Tropical Surf Scarf
 * 3) Rotating daily distance / fish / gap quest -> Aurora Surf Cape
 */
export function generateDailyQuestsForDate(dateKey: string): DailyQuestDefinition[] {
  const thirdIdx = hashDateKey(dateKey) % ROTATING_THIRD_QUEST_POOL.length;
  return [
    { ...CORE_RAMP_QUEST },
    { ...CORE_TROPICAL_COMBO_QUEST },
    { ...ROTATING_THIRD_QUEST_POOL[thirdIdx] },
  ];
}

export function createDailyQuestState(
  dateKey: string,
  preservedHats: PelicanHatId[] = [],
  preservedAccessories: PelicanAccessoryId[] = []
): DailyQuestState {
  const defs = generateDailyQuestsForDate(dateKey);
  return {
    dateKey,
    quests: defs.map((def) => ({
      ...def,
      progress: 0,
      completed: false,
      claimed: false,
    })),
    bonusClaimed: false,
    unlockedHats: Array.from(new Set(preservedHats)),
    unlockedAccessories: Array.from(new Set(preservedAccessories)),
  };
}

export function loadDailyQuestState(now: Date = new Date()): DailyQuestState {
  const todayKey = getLocalDateKey(now);
  try {
    const raw = localStorage.getItem(DAILY_QUEST_STORAGE_KEY);
    if (!raw) return createDailyQuestState(todayKey);
    const parsed = JSON.parse(raw) as Partial<DailyQuestState>;
    const validHatSet = new Set<PelicanHatId>(LIMITED_DAILY_HAT_IDS);
    const validAccSet = new Set<PelicanAccessoryId>(LIMITED_DAILY_ACCESSORY_IDS);

    const preservedHats = Array.isArray(parsed.unlockedHats)
      ? parsed.unlockedHats.filter((id): id is PelicanHatId => validHatSet.has(id))
      : [];
    const preservedAccessories = Array.isArray(parsed.unlockedAccessories)
      ? parsed.unlockedAccessories.filter((id): id is PelicanAccessoryId => validAccSet.has(id))
      : [];

    if (parsed.dateKey !== todayKey || !Array.isArray(parsed.quests)) {
      return createDailyQuestState(todayKey, preservedHats, preservedAccessories);
    }

    const base = createDailyQuestState(todayKey, preservedHats, preservedAccessories);
    const savedById = new Map<string, Partial<DailyQuestEntry>>();
    for (const q of parsed.quests) {
      if (q && typeof q.id === 'string') {
        savedById.set(q.id, q);
      }
    }

    const mergedQuests: DailyQuestEntry[] = base.quests.map((def) => {
      const saved = savedById.get(def.id);
      if (!saved) return def;
      const progress = Number.isFinite(Number(saved.progress))
        ? Math.max(0, Math.min(def.target, Math.floor(Number(saved.progress))))
        : 0;
      const completed = Boolean(saved.completed) || progress >= def.target;
      const claimed = completed && Boolean(saved.claimed);
      return {
        ...def,
        progress: completed ? def.target : progress,
        completed,
        claimed,
      };
    });

    const allCompleted = mergedQuests.every((q) => q.completed);
    return {
      dateKey: todayKey,
      quests: mergedQuests,
      bonusClaimed: allCompleted && Boolean(parsed.bonusClaimed),
      unlockedHats: base.unlockedHats,
      unlockedAccessories: base.unlockedAccessories,
    };
  } catch {
    return createDailyQuestState(todayKey);
  }
}

export function saveDailyQuestState(state: DailyQuestState): void {
  try {
    localStorage.setItem(DAILY_QUEST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore restricted storage errors
  }
}

/**
 * Pure daily quest evaluator called during live rides with incremental deltas and live peaks.
 */
export function evaluateDailyQuestProgress(
  prevState: DailyQuestState,
  sample: DailyRunDeltaSample,
  nowMs: number
): {
  nextState: DailyQuestState;
  newlyCompleted: AchievementToast[];
  changed: boolean;
} {
  let changed = false;
  const newlyCompleted: AchievementToast[] = [];

  const nextQuests = prevState.quests.map((quest) => {
    if (quest.completed) return quest;
    if (quest.requiredTrack && sample.trackTheme !== quest.requiredTrack) {
      return quest;
    }

    let nextProgress = quest.progress;
    switch (quest.metric) {
      case 'rampJumps':
        if (sample.rampJumpsDelta > 0) {
          nextProgress = Math.min(quest.target, quest.progress + sample.rampJumpsDelta);
        }
        break;
      case 'tropicalCombo':
        if (sample.trackTheme === 'tropical' && sample.comboPeak > quest.progress) {
          nextProgress = Math.min(quest.target, Math.floor(sample.comboPeak));
        }
        break;
      case 'fish':
        if (sample.fishDelta > 0) {
          nextProgress = Math.min(quest.target, quest.progress + sample.fishDelta);
        }
        break;
      case 'distance':
        if (sample.distanceDelta > 0) {
          nextProgress = Math.min(quest.target, quest.progress + sample.distanceDelta);
        }
        break;
      case 'gapsCleared':
        if (sample.gapsClearedDelta > 0) {
          nextProgress = Math.min(quest.target, quest.progress + sample.gapsClearedDelta);
        }
        break;
      case 'maxSpeedKmh':
        if (sample.maxSpeedKmhPeak > quest.progress) {
          nextProgress = Math.min(quest.target, Math.round(sample.maxSpeedKmhPeak));
        }
        break;
    }

    if (nextProgress === quest.progress) return quest;

    changed = true;
    const completed = nextProgress >= quest.target;
    if (completed) {
      newlyCompleted.push({
        id: `daily_${quest.id}_${prevState.dateKey}`,
        title: quest.titleEn,
        titleZh: quest.titleZh,
        description: `${quest.descriptionZh} · 点击每日任务领取限定服饰`,
        accentHex: quest.accentHex,
        icon: quest.icon,
        source: 'daily_quest',
        hatReward: quest.reward.kind === 'hat' ? quest.reward.id : undefined,
        accessoryReward: quest.reward.kind === 'accessory' ? quest.reward.id : undefined,
        unlockedAt: nowMs,
      });
    }

    return {
      ...quest,
      progress: nextProgress,
      completed,
    };
  });

  if (!changed) {
    return { nextState: prevState, newlyCompleted: [], changed: false };
  }

  return {
    nextState: {
      ...prevState,
      quests: nextQuests,
    },
    newlyCompleted,
    changed: true,
  };
}

function addRewardToState(
  state: DailyQuestState,
  reward: DailyQuestReward
): { unlockedHats: PelicanHatId[]; unlockedAccessories: PelicanAccessoryId[] } {
  const unlockedHats =
    reward.kind === 'hat' && !state.unlockedHats.includes(reward.id)
      ? [...state.unlockedHats, reward.id]
      : state.unlockedHats;
  const unlockedAccessories =
    reward.kind === 'accessory' && !state.unlockedAccessories.includes(reward.id)
      ? [...state.unlockedAccessories, reward.id]
      : state.unlockedAccessories;
  return { unlockedHats, unlockedAccessories };
}

export function claimDailyQuestReward(
  state: DailyQuestState,
  questId: string
): {
  nextState: DailyQuestState;
  claimedReward: DailyQuestReward | null;
} {
  const targetQuest = state.quests.find((q) => q.id === questId);
  if (!targetQuest || !targetQuest.completed || targetQuest.claimed) {
    return { nextState: state, claimedReward: null };
  }

  const nextQuests = state.quests.map((q) =>
    q.id === questId ? { ...q, claimed: true } : q
  );
  const { unlockedHats, unlockedAccessories } = addRewardToState(state, targetQuest.reward);

  return {
    nextState: {
      ...state,
      quests: nextQuests,
      unlockedHats,
      unlockedAccessories,
    },
    claimedReward: targetQuest.reward,
  };
}

export function claimDailyAllClearBonus(state: DailyQuestState): {
  nextState: DailyQuestState;
  claimedReward: DailyQuestReward | null;
} {
  const allCompleted = state.quests.length > 0 && state.quests.every((q) => q.completed);
  if (!allCompleted || state.bonusClaimed) {
    return { nextState: state, claimedReward: null };
  }

  const { unlockedHats, unlockedAccessories } = addRewardToState(state, DAILY_ALL_CLEAR_REWARD);

  return {
    nextState: {
      ...state,
      bonusClaimed: true,
      unlockedHats,
      unlockedAccessories,
    },
    claimedReward: DAILY_ALL_CLEAR_REWARD,
  };
}

export function getDailyQuestSummary(state: DailyQuestState): DailyQuestSummary {
  const totalCount = state.quests.length;
  const completedCount = state.quests.filter((q) => q.completed).length;
  const allCompleted = totalCount > 0 && completedCount === totalCount;
  const bonusClaimable = allCompleted && !state.bonusClaimed;
  const questClaimable = state.quests.filter((q) => q.completed && !q.claimed).length;

  return {
    completedCount,
    totalCount,
    claimableCount: questClaimable + (bonusClaimable ? 1 : 0),
    allCompleted,
    bonusClaimable,
  };
}

export function mergeUnlockedHats(
  achievementState: AchievementProgressState,
  dailyState: DailyQuestState
): PelicanHatId[] {
  const merged = new Set<PelicanHatId>(getAchievementHats(achievementState));
  for (const h of dailyState.unlockedHats) {
    merged.add(h);
  }
  return Array.from(merged);
}

export function mergeUnlockedAccessories(
  achievementState: AchievementProgressState,
  dailyState: DailyQuestState
): PelicanAccessoryId[] {
  const merged = new Set<PelicanAccessoryId>(getAchievementAccessories(achievementState));
  for (const a of dailyState.unlockedAccessories) {
    merged.add(a);
  }
  return Array.from(merged);
}
