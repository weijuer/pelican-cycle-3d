import React from 'react';
import { CalendarCheck, Settings } from 'lucide-react';
import { getBikePreset, type BikeTypeId } from '../game/bikes';
import type { DailyQuestSummary } from '../game/dailyQuests';
import { getTrackTheme, type TrackThemeId } from '../game/tracks';
import { TitleEmblemSvg } from './HudIcons';

interface TitleOverlayProps {
  bestDistance: number;
  onlineCount: number;
  bikeType: BikeTypeId;
  trackTheme: TrackThemeId;
  dailySummary: DailyQuestSummary;
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenDailyQuests: () => void;
  onOpenSettings: () => void;
}

/**
 * Clean, uncluttered coastal title screen keeping strictly the essential entry actions
 * (Solo Ride, Online Multiplayer, Game Settings) while leaving the live 3D boardwalk
 * and pelican cyclist unobstructed.
 */
export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestDistance,
  onlineCount,
  bikeType,
  trackTheme,
  dailySummary,
  onStartSolo,
  onOpenMultiplayer,
  onOpenDailyQuests,
  onOpenSettings,
}) => {
  const bikePreset = getBikePreset(bikeType);
  const trackPreset = getTrackTheme(trackTheme);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-8">
      {/* Upper Negative-Space Coastal Sky Title Lockup */}
      <div className="flex flex-col items-center text-center">
        <TitleEmblemSvg className="w-[min(310px,84vw)] sm:w-[440px] h-auto drop-shadow-[0_6px_10px_rgba(20,60,80,0.22)]" />

        {/* Essential Actions Only: Solo, Multiplayer, Settings */}
        <div className="mt-4 sm:mt-5 w-full max-w-[340px] sm:max-w-none flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3.5 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartSolo();
            }}
            className="min-h-[48px] sm:min-h-[52px] px-7 py-2.5 rounded-2xl bg-[#f46b55] hover:bg-[#e55a44] active:translate-y-0.5 text-white font-bold text-base sm:text-lg tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap"
          >
            开始单人骑行
          </button>

          <div className="grid grid-cols-3 sm:flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMultiplayer();
              }}
              className="min-h-[46px] sm:min-h-[52px] px-3 sm:px-5 py-2.5 rounded-2xl bg-[#fff8ec] hover:bg-[#ffefd4] active:translate-y-0.5 text-[#25384a] font-bold text-xs sm:text-base tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap"
            >
              多人在线竞技
            </button>

            <button
              type="button"
              data-testid="open-daily-quests-button"
              aria-label="打开每日骑行任务"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDailyQuests();
              }}
              className="relative min-h-[46px] sm:min-h-[52px] px-3 sm:px-4 py-2.5 rounded-2xl bg-[#fff1d0] hover:bg-[#ffe4a6] active:translate-y-0.5 text-[#25384a] font-bold text-xs sm:text-base tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5"
            >
              <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5 text-[#e65a44] shrink-0" />
              <span>每日任务</span>
              <span className="font-hud-num text-[11px] font-black text-[#b45309]">
                {dailySummary.completedCount}/{dailySummary.totalCount}
              </span>
              {dailySummary.claimableCount > 0 && (
                <span
                  data-testid="daily-claimable-badge"
                  className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#ef4444] border-2 border-[#25384a] text-white text-[10px] font-black font-hud-num flex items-center justify-center"
                >
                  {dailySummary.claimableCount}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="open-settings-button"
              aria-label="打开游戏设置"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="min-h-[46px] sm:min-h-[52px] px-3 sm:px-4 py-2.5 rounded-2xl bg-[#e3f7fc] hover:bg-[#cbf0f9] active:translate-y-0.5 text-[#25384a] font-bold text-xs sm:text-base tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-[#0f8da6] shrink-0" />
              <span>游戏设置</span>
            </button>
          </div>
        </div>

        {/* Quiet Single-Line Unboxed Metadata Summary */}
        <div
          className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-bold text-[#14374a]"
          data-testid="title-summary-line"
        >
          <span>{trackPreset.nameZh}</span>
          <span aria-hidden="true">·</span>
          <span>{bikePreset.nameZh}</span>
          {bestDistance > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-hud-num">最远 {bestDistance} m</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-hud-num">在线 {Math.max(1, onlineCount)} 人</span>
        </div>
      </div>

      {/* Bottom Safe-Margin Flat Control Hint */}
      <div className="flex justify-center pb-0.5">
        <p className="hidden sm:block text-xs sm:text-sm font-bold text-[#fffdf7] pelicycle-outline-sm text-center whitespace-nowrap">
          A / D 左右转向 · 空格跳跃 · Shift / E 释放技能 · C 切换视角
        </p>
        <p className="block sm:hidden text-[11px] font-bold text-[#fffdf7] pelicycle-outline-sm text-center">
          左下角按键转向 · 右下角跳跃与释放技能
        </p>
      </div>
    </div>
  );
};
