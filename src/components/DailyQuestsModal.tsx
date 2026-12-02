import React, { useMemo } from 'react';
import {
  CalendarCheck,
  Check,
  Clock,
  Gift,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DAILY_ALL_CLEAR_REWARD,
  getDailyQuestSummary,
  getTimeUntilDailyReset,
  LIMITED_DAILY_ACCESSORY_IDS,
  LIMITED_DAILY_HAT_IDS,
  type DailyQuestEntry,
  type DailyQuestReward,
  type DailyQuestState,
} from '../game/dailyQuests';
import { getTrackTheme, type TrackThemeId } from '../game/tracks';
import {
  PELICAN_ACCESSORIES,
  PELICAN_HATS,
  type PelicanAccessoryId,
  type PelicanHatId,
} from '../game/types';
import { AchievementBadgeIcon } from './AchievementsModal';

interface DailyQuestsModalProps {
  dailyState: DailyQuestState;
  currentTrack: TrackThemeId;
  equippedHat: PelicanHatId;
  equippedAccessory: PelicanAccessoryId;
  onClaimQuest: (questId: string) => void;
  onClaimBonus: () => void;
  onEquipHat: (hat: PelicanHatId) => void;
  onEquipAccessory: (acc: PelicanAccessoryId) => void;
  onGoChallenge: (requiredTrack?: TrackThemeId) => void;
  onClose: () => void;
}

function getRewardLabel(reward: DailyQuestReward): {
  kindLabel: string;
  nameZh: string;
  nameEn: string;
} {
  if (reward.kind === 'hat') {
    const preset = PELICAN_HATS.find((h) => h.id === reward.id);
    return {
      kindLabel: '限定帽饰',
      nameZh: preset?.nameZh ?? reward.id,
      nameEn: preset?.nameEn ?? '',
    };
  }
  const preset = PELICAN_ACCESSORIES.find((a) => a.id === reward.id);
  return {
    kindLabel: '限定配饰',
    nameZh: preset?.nameZh ?? reward.id,
    nameEn: preset?.nameEn ?? '',
  };
}

export const DailyQuestsModal: React.FC<DailyQuestsModalProps> = ({
  dailyState,
  currentTrack,
  equippedHat,
  equippedAccessory,
  onClaimQuest,
  onClaimBonus,
  onEquipHat,
  onEquipAccessory,
  onGoChallenge,
  onClose,
}) => {
  const summary = useMemo(() => getDailyQuestSummary(dailyState), [dailyState]);
  const resetHint = useMemo(() => getTimeUntilDailyReset(), []);
  const bonusRewardMeta = getRewardLabel(DAILY_ALL_CLEAR_REWARD);

  const isRewardOwned = (reward: DailyQuestReward) =>
    reward.kind === 'hat'
      ? dailyState.unlockedHats.includes(reward.id)
      : dailyState.unlockedAccessories.includes(reward.id);

  const isRewardEquipped = (reward: DailyQuestReward) =>
    reward.kind === 'hat' ? equippedHat === reward.id : equippedAccessory === reward.id;

  const handleEquipReward = (reward: DailyQuestReward) => {
    if (reward.kind === 'hat') onEquipHat(reward.id);
    else onEquipAccessory(reward.id);
  };

  const renderQuestAction = (quest: DailyQuestEntry) => {
    const equipped = isRewardEquipped(quest.reward);

    if (quest.completed && !quest.claimed) {
      return (
        <button
          type="button"
          data-testid={`claim-daily-quest-${quest.id}`}
          onClick={() => onClaimQuest(quest.id)}
          className="px-3.5 py-1.5 rounded-xl border-2 border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white text-xs font-black shadow-[0_2px_0_#25384a] cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
        >
          <Gift className="w-3.5 h-3.5" />
          <span>领取限定服饰</span>
        </button>
      );
    }

    if (quest.claimed) {
      return (
        <button
          type="button"
          data-testid={`equip-daily-reward-${quest.id}`}
          onClick={() => handleEquipReward(quest.reward)}
          className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
            equipped
              ? 'border-[#15803d] bg-[#dcfce7] text-[#166534]'
              : 'border-[#25384a] bg-[#fff3d1] hover:bg-[#ffe7a8] text-[#25384a]'
          }`}
        >
          {equipped ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{equipped ? '已佩戴' : '立即佩戴'}</span>
        </button>
      );
    }

    const needsTrackSwitch = Boolean(quest.requiredTrack && currentTrack !== quest.requiredTrack);
    return (
      <button
        type="button"
        data-testid={`go-daily-quest-${quest.id}`}
        onClick={() => onGoChallenge(quest.requiredTrack)}
        className="px-3 py-1.5 rounded-xl border-2 border-[#25384a] bg-[#e3f7fc] hover:bg-[#cbf0f9] text-[#17556b] text-xs font-extrabold cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
      >
        <Play className="w-3 h-3 fill-current" />
        <span>{needsTrackSwitch ? '切赛道出发' : '前往挑战'}</span>
      </button>
    );
  };

  const bonusOwned = isRewardOwned(DAILY_ALL_CLEAR_REWARD);
  const bonusEquipped = isRewardEquipped(DAILY_ALL_CLEAR_REWARD);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#0f3748]/60"
      role="dialog"
      aria-modal="true"
      aria-label="每日骑行任务"
      data-testid="daily-quests-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[660px] max-h-[91vh] flex flex-col rounded-3xl border-[3px] border-[#25384a] bg-[#fffdf6] text-[#25384a] shadow-[0_8px_0_rgba(24,42,58,0.44)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b-2 border-[#e9dec9] bg-[#fff4da]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl border-2 border-[#25384a] bg-[#f46b55] text-white flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black leading-tight">每日骑行任务</h2>
                <span className="px-2 py-0.5 rounded-md border border-[#25384a]/30 bg-white text-[11px] font-black font-hud-num text-[#0f7490]">
                  {dailyState.dateKey}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-bold text-[#5a7284] flex items-center gap-2 flex-wrap">
                <span className="font-hud-num">
                  今日已完成 {summary.completedCount} / {summary.totalCount}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#1289a1]" />
                  {resetHint}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="关闭每日任务"
            data-testid="close-daily-quests-button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5">
          {/* Grand 3/3 Daily All-Clear Bonus Chest */}
          <div
            className="rounded-2xl border-2 border-[#25384a] bg-gradient-to-r from-[#fff3cf] via-[#fff9e8] to-[#e6f7fc] p-3.5 shadow-[0_3px_0_rgba(24,42,58,0.18)]"
            data-testid="daily-all-clear-banner"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#e07b16] shrink-0" />
                  <span className="text-sm font-black text-[#25384a]">
                    今日全清终极大奖 · {bonusRewardMeta.kindLabel}「{bonusRewardMeta.nameZh}」
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-[#4e6a7c]">
                  完成今日全部 {summary.totalCount} 项骑行挑战即可永久解锁 3D 限定皇冠装扮
                </p>
              </div>

              {summary.bonusClaimable ? (
                <button
                  type="button"
                  data-testid="claim-daily-bonus-button"
                  onClick={onClaimBonus}
                  className="px-4 py-2 rounded-xl border-2 border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white text-xs font-black shadow-[0_3px_0_#25384a] cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Gift className="w-4 h-4" />
                  <span>领取终极限定</span>
                </button>
              ) : bonusOwned ? (
                <button
                  type="button"
                  data-testid="equip-daily-bonus-button"
                  onClick={() => handleEquipReward(DAILY_ALL_CLEAR_REWARD)}
                  className={`px-3.5 py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer whitespace-nowrap shrink-0 ${
                    bonusEquipped
                      ? 'border-[#15803d] bg-[#dcfce7] text-[#166534]'
                      : 'border-[#25384a] bg-white hover:bg-[#fff3d1] text-[#25384a]'
                  }`}
                >
                  {bonusEquipped ? '已佩戴珊瑚王冠' : '佩戴珊瑚王冠'}
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-xl border border-[#25384a]/30 bg-white/85 text-xs font-black font-hud-num text-[#0f7490] whitespace-nowrap shrink-0 self-start sm:self-center">
                  进度 {summary.completedCount} / {summary.totalCount}
                </span>
              )}
            </div>

            <div className="mt-2.5 h-2.5 w-full rounded-full bg-[#e6dcc6] border border-[#25384a]/30 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#f46b55] via-[#f59e0b] to-[#1289a1] transition-all duration-300"
                style={{
                  width: `${Math.round((summary.completedCount / Math.max(1, summary.totalCount)) * 100)}%`,
                }}
              />
            </div>
          </div>

          {/* 3 Daily Quest Cards */}
          <div className="space-y-2.5" data-testid="daily-quests-list">
            {dailyState.quests.map((quest) => {
              const pct = Math.min(100, Math.round((quest.progress / Math.max(1, quest.target)) * 100));
              const rewardMeta = getRewardLabel(quest.reward);
              const reqTrackMeta = quest.requiredTrack ? getTrackTheme(quest.requiredTrack) : null;

              return (
                <div
                  key={quest.id}
                  data-testid={`daily-quest-card-${quest.id}`}
                  data-completed={quest.completed ? 'true' : 'false'}
                  data-claimed={quest.claimed ? 'true' : 'false'}
                  className={`rounded-2xl border-2 p-3.5 transition-colors ${
                    quest.completed && !quest.claimed
                      ? 'border-[#f46b55] bg-[#fff5f2] shadow-[0_3px_0_rgba(244,107,85,0.28)]'
                      : quest.claimed
                        ? 'border-[#15803d]/50 bg-[#f4fbf6]'
                        : 'border-[#dfd2ba] bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-11 h-11 rounded-xl border-2 border-[#25384a] flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: quest.accentHex }}
                    >
                      <AchievementBadgeIcon kind={quest.icon} className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-sm sm:text-base font-black text-[#25384a] leading-tight">
                              {quest.titleZh}
                            </h3>
                            {reqTrackMeta && (
                              <span
                                className="px-1.5 py-0.5 rounded-md text-[10px] font-black text-white"
                                style={{ backgroundColor: reqTrackMeta.badgeHex }}
                              >
                                Tropical · {reqTrackMeta.nameZh}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs font-bold text-[#4e6a7c]">
                            {quest.descriptionZh}
                          </p>
                        </div>

                        <div className="shrink-0">{renderQuestAction(quest)}</div>
                      </div>

                      {/* Progress Bar + Limited Outfit Reward Tag */}
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="inline-flex items-center gap-1 text-[#b45309] font-extrabold">
                          <Gift className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {rewardMeta.kindLabel}：{rewardMeta.nameZh}
                          </span>
                        </span>
                        <span className="font-hud-num text-[#25384a] font-black">
                          {quest.progress} / {quest.target} {quest.unitZh}
                        </span>
                      </div>

                      <div className="mt-1 h-2 w-full rounded-full bg-[#e8dfd0] border border-[#25384a]/25 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: quest.completed ? '#10b981' : quest.accentHex,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Limited Daily Outfit Showcase Shelf (1-Click 3D Equip) */}
          <div className="rounded-2xl border-2 border-[#e5dac4] bg-[#fff9ec] p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-black text-[#25384a]">
                每日任务限定 3D 服饰图鉴（永久保留 · 随时佩戴）
              </span>
              <span className="text-[11px] font-bold font-hud-num text-[#5a7284]">
                已收藏 {dailyState.unlockedHats.length + dailyState.unlockedAccessories.length} /{' '}
                {LIMITED_DAILY_HAT_IDS.length + LIMITED_DAILY_ACCESSORY_IDS.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-2" data-testid="daily-limited-wardrobe">
              {LIMITED_DAILY_HAT_IDS.map((hatId) => {
                const preset = PELICAN_HATS.find((h) => h.id === hatId);
                if (!preset) return null;
                const owned = dailyState.unlockedHats.includes(hatId);
                const equipped = equippedHat === hatId;
                return (
                  <button
                    key={hatId}
                    type="button"
                    disabled={!owned}
                    onClick={() => owned && onEquipHat(hatId)}
                    className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                      equipped
                        ? 'border-[#25384a] bg-[#ffe9a8] text-[#25384a] shadow-[0_2px_0_#25384a] cursor-pointer'
                        : owned
                          ? 'border-[#25384a]/70 bg-white hover:bg-[#fff3d1] text-[#25384a] cursor-pointer'
                          : 'border-[#dcd1bc] bg-[#f3ede1] text-[#8a9aa5] cursor-not-allowed'
                    }`}
                  >
                    {equipped && <Check className="w-3.5 h-3.5 text-[#0d7a53] stroke-[3]" />}
                    <span>{preset.nameZh}</span>
                    <span className="text-[10px] font-black text-[#c2410c]">
                      {owned ? '帽饰' : '未解锁'}
                    </span>
                  </button>
                );
              })}

              {LIMITED_DAILY_ACCESSORY_IDS.map((accId) => {
                const preset = PELICAN_ACCESSORIES.find((a) => a.id === accId);
                if (!preset) return null;
                const owned = dailyState.unlockedAccessories.includes(accId);
                const equipped = equippedAccessory === accId;
                return (
                  <button
                    key={accId}
                    type="button"
                    disabled={!owned}
                    onClick={() => owned && onEquipAccessory(accId)}
                    className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                      equipped
                        ? 'border-[#25384a] bg-[#d9f5ff] text-[#25384a] shadow-[0_2px_0_#25384a] cursor-pointer'
                        : owned
                          ? 'border-[#25384a]/70 bg-white hover:bg-[#e8f8fd] text-[#25384a] cursor-pointer'
                          : 'border-[#dcd1bc] bg-[#f3ede1] text-[#8a9aa5] cursor-not-allowed'
                    }`}
                  >
                    {equipped && <Check className="w-3.5 h-3.5 text-[#0284c7] stroke-[3]" />}
                    <span>{preset.nameZh}</span>
                    <span className="text-[10px] font-black text-[#0f7490]">
                      {owned ? '配饰' : '未解锁'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
