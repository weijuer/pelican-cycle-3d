import React from 'react';
import { ArrowUpRight, Check, Crown, Fish, Flame, Trophy, Wind, X, Zap } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import {
  PELICAN_ACCESSORIES,
  PELICAN_HATS,
  type AchievementIconKind,
  type AchievementMetric,
  type AchievementProgressState,
  type AchievementTier,
  type PelicanAccessoryId,
  type PelicanHatId,
} from '../game/types';

interface AchievementsModalProps {
  progress: AchievementProgressState;
  equippedHat: PelicanHatId;
  unlockedHats: PelicanHatId[];
  equippedAccessory: PelicanAccessoryId;
  unlockedAccessories: PelicanAccessoryId[];
  onSelectHat: (hat: PelicanHatId) => void;
  onSelectAccessory: (acc: PelicanAccessoryId) => void;
  onClose: () => void;
}

export const AchievementBadgeIcon: React.FC<{
  kind: AchievementIconKind;
  className?: string;
}> = ({ kind, className = 'w-5 h-5' }) => {
  switch (kind) {
    case 'fish':
      return <Fish className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'leap':
      return <ArrowUpRight className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'wind':
      return <Wind className={className} />;
  }
};

function formatMetricUnit(metric: AchievementMetric): string {
  switch (metric) {
    case 'distance':
      return 'm';
    case 'fish':
      return '条';
    case 'combo':
      return '连吃';
    case 'maxSpeedKmh':
      return 'km/h';
    case 'gapsCleared':
      return '次';
    case 'weatherEventsSurvived':
      return '次';
  }
}

function getTierBadge(tier: AchievementTier): { label: string; bg: string; text: string } {
  switch (tier) {
    case 1:
      return { label: 'Lv1 入门', bg: '#e6f6ff', text: '#0369a1' };
    case 2:
      return { label: 'Lv2 进阶', bg: '#ecfdf5', text: '#047857' };
    case 3:
      return { label: 'Lv3 挑战', bg: '#fff3e0', text: '#c2410c' };
    case 4:
      return { label: 'Lv4 传说', bg: '#f3e8ff', text: '#7e22ce' };
  }
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  progress,
  equippedHat,
  unlockedHats,
  equippedAccessory,
  unlockedAccessories,
  onSelectHat,
  onSelectAccessory,
  onClose,
}) => {
  const unlockedSet = new Set(progress.unlockedIds);
  const unlockedCount = unlockedSet.size;
  const unlockedHatSet = new Set(unlockedHats);
  const unlockedAccessorySet = new Set(unlockedAccessories);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(15, 55, 72, 0.56)' }}
      role="dialog"
      aria-modal="true"
      aria-label="成就徽章与装扮衣橱"
    >
      <div className="w-full max-w-[680px] max-h-[90vh] overflow-y-auto rounded-3xl border-[3px] border-[#25384a] bg-[#fffaf0] text-[#25384a] shadow-[0_8px_0_rgba(25,42,58,0.42)] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black tracking-tight flex items-center gap-2">
              <Trophy className="w-6 h-6 text-[#e88a23]" />
              <span>海滨成就与装扮衣橱</span>
            </h2>
            <p className="mt-0.5 text-sm font-semibold text-[#4e6a7c] font-hud-num">
              已解锁 {unlockedCount} / {ACHIEVEMENTS.length} 项阶梯挑战 · 达成即解锁 3D 帽饰与配饰
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭成就列表"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unlockable 3D Pelican Wardrobe: 8 Hats + 6 Combinable Accessories */}
        <div className="mt-4 rounded-2xl border-2 border-[#25384a]/80 bg-white p-3.5 space-y-3 shadow-[0_3px_0_rgba(25,42,58,0.16)]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#25384a]">鹈鹕帽饰 · 3D 实时佩戴 ({PELICAN_HATS.length}款)</span>
              <span className="text-[11px] font-bold text-[#5a7485] font-hud-num">
                已解锁 {unlockedHats.length} / {PELICAN_HATS.length}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5" data-testid="wardrobe-hats">
              {PELICAN_HATS.map((hat) => {
                const isOwned = unlockedHatSet.has(hat.id);
                const isEquipped = equippedHat === hat.id;
                return (
                  <button
                    key={hat.id}
                    type="button"
                    disabled={!isOwned}
                    onClick={() => isOwned && onSelectHat(hat.id)}
                    title={isOwned ? `佩戴 ${hat.nameZh}` : hat.unlockHint}
                    className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                      isEquipped
                        ? 'border-[#25384a] bg-[#fff0c4] text-[#25384a] shadow-[0_2px_0_#25384a] cursor-pointer'
                        : isOwned
                          ? 'border-[#25384a]/60 bg-[#fffaf0] hover:bg-[#ffefd4] text-[#25384a] cursor-pointer'
                          : 'border-[#ddd3bf] bg-[#f4efe4] text-[#8d9ba5] cursor-not-allowed'
                    }`}
                  >
                    {isEquipped && <Check className="w-3.5 h-3.5 text-[#0d7a53]" />}
                    <span>{hat.nameZh}</span>
                    {hat.limitedDaily && (
                      <span className="text-[9.5px] font-black px-1 py-0.5 rounded bg-[#f46b55]/15 text-[#c2410c]">
                        限定
                      </span>
                    )}
                    {!isOwned && !hat.limitedDaily && (
                      <span className="text-[10px] font-bold">Lv{hat.tier}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#ece2cf]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#25384a]">海滨配饰 · 可与帽饰混搭 ({PELICAN_ACCESSORIES.length}款)</span>
              <span className="text-[11px] font-bold text-[#5a7485] font-hud-num">
                已解锁 {unlockedAccessories.length} / {PELICAN_ACCESSORIES.length}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5" data-testid="wardrobe-accessories">
              {PELICAN_ACCESSORIES.map((acc) => {
                const isOwned = unlockedAccessorySet.has(acc.id);
                const isEquipped = equippedAccessory === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={!isOwned}
                    onClick={() => isOwned && onSelectAccessory(acc.id)}
                    title={isOwned ? `佩戴 ${acc.nameZh}` : acc.unlockHint}
                    className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                      isEquipped
                        ? 'border-[#25384a] bg-[#dff7ff] text-[#25384a] shadow-[0_2px_0_#25384a] cursor-pointer'
                        : isOwned
                          ? 'border-[#25384a]/60 bg-[#fffaf0] hover:bg-[#e8f8fd] text-[#25384a] cursor-pointer'
                          : 'border-[#ddd3bf] bg-[#f4efe4] text-[#8d9ba5] cursor-not-allowed'
                    }`}
                  >
                    {isEquipped && <Check className="w-3.5 h-3.5 text-[#0284c7]" />}
                    <span>{acc.nameZh}</span>
                    {acc.limitedDaily && (
                      <span className="text-[9.5px] font-black px-1 py-0.5 rounded bg-[#0ea5e9]/15 text-[#0369a1]">
                        限定
                      </span>
                    )}
                    {!isOwned && !acc.limitedDaily && (
                      <span className="text-[10px] font-bold">Lv{acc.tier}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 12 Tiered Achievements Grid */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="achievements-grid">
          {ACHIEVEMENTS.map((item) => {
            const isUnlocked = unlockedSet.has(item.id);
            const rawBest = progress.bestValues[item.id] ?? 0;
            const displayValue = isUnlocked ? Math.max(rawBest, item.target) : Math.min(rawBest, item.target);
            const pct = Math.max(0, Math.min(100, Math.round((displayValue / item.target) * 100)));
            const unit = formatMetricUnit(item.metric);
            const tierBadge = getTierBadge(item.tier);
            const rewardHat = item.hatReward ? PELICAN_HATS.find((h) => h.id === item.hatReward) : null;
            const rewardAcc = item.accessoryReward
              ? PELICAN_ACCESSORIES.find((a) => a.id === item.accessoryReward)
              : null;

            return (
              <div
                key={item.id}
                data-achievement-id={item.id}
                data-unlocked={isUnlocked ? 'true' : 'false'}
                className={`rounded-2xl border-2 p-3 transition-colors ${
                  isUnlocked
                    ? 'border-[#25384a] bg-white shadow-[0_3px_0_rgba(25,42,58,0.2)]'
                    : 'border-[#dfd2ba] bg-[#f8f2e4]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className="w-10 h-10 rounded-xl border-2 border-[#25384a] flex items-center justify-center shrink-0 text-white"
                    style={{
                      backgroundColor: isUnlocked ? item.accentHex : '#8ca0ad',
                    }}
                  >
                    <AchievementBadgeIcon kind={item.icon} className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-black text-sm leading-tight truncate">
                        {item.titleZh}
                      </span>
                      <span
                        className="text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0"
                        style={{ backgroundColor: tierBadge.bg, color: tierBadge.text }}
                      >
                        {tierBadge.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#3c5666] leading-snug">
                      {item.description}
                    </p>
                    {(rewardHat || rewardAcc) && (
                      <div className="mt-1 text-[11px] font-extrabold text-[#b45309]">
                        奖励：{rewardHat ? `帽饰·${rewardHat.nameZh}` : `配饰·${rewardAcc?.nameZh}`}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold font-hud-num text-[#4e6a7c]">
                    <span>{isUnlocked ? '已达成' : '进度'}</span>
                    <span>
                      {displayValue} / {item.target} {unit}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded-full bg-[#e6dcc8] border border-[#25384a]/30 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isUnlocked ? item.accentHex : '#579ab0',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-2xl border-[3px] border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-bold text-sm shadow-[0_3px_0_#25384a] cursor-pointer"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
};
