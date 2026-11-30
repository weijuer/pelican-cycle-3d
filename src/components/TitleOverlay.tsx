import React from 'react';
import { Trophy, Sun, CloudRain, Sunset, Bike } from 'lucide-react';
import { getBikePreset, type BikeTypeId } from '../game/bikes';
import { getTrackTheme, type TrackThemeId } from '../game/tracks';
import { BIKE_COLORS, type BikeColorPreset } from '../game/types';
import { WEATHER_LABELS, type WeatherCondition } from '../game/weather';
import { BikeSkillIcon, TrackThemeIcon } from './GarageTrackModal';
import { TitleEmblemSvg } from './HudIcons';

interface TitleOverlayProps {
  bestDistance: number;
  onlineCount: number;
  unlockedAchievementsCount: number;
  totalAchievementsCount: number;
  selectedColor: BikeColorPreset;
  bikeType: BikeTypeId;
  trackTheme: TrackThemeId;
  weather: WeatherCondition;
  onSelectColor: (preset: BikeColorPreset) => void;
  onCycleBike: () => void;
  onCycleTrack: () => void;
  onCycleWeather: () => void;
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenGarage: () => void;
  onOpenAchievements: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  bestDistance,
  onlineCount,
  unlockedAchievementsCount,
  totalAchievementsCount,
  selectedColor,
  bikeType,
  trackTheme,
  weather,
  onSelectColor,
  onCycleBike,
  onCycleTrack,
  onCycleWeather,
  onStartSolo,
  onOpenMultiplayer,
  onOpenGarage,
  onOpenAchievements,
}) => {
  const bikePreset = getBikePreset(bikeType);
  const trackPreset = getTrackTheme(trackTheme);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between px-4 py-5 sm:py-7">
      {/* Upper Negative-Space Coastal Sky Title Lockup */}
      <div className="flex flex-col items-center text-center pt-1 sm:pt-2">
        <TitleEmblemSvg className="w-[330px] sm:w-[460px] h-auto drop-shadow-[0_6px_10px_rgba(20,60,80,0.22)]" />

        <div className="mt-3.5 sm:mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartSolo();
            }}
            className="min-h-[48px] px-7 py-2.5 rounded-2xl bg-[#f46b55] hover:bg-[#e55a44] active:translate-y-0.5 text-white font-bold text-lg tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap"
          >
            开始单人骑行
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMultiplayer();
            }}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#fff8ec] hover:bg-[#ffefd4] active:translate-y-0.5 text-[#25384a] font-bold text-base sm:text-lg tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap"
          >
            多人在线竞技
          </button>

          <button
            type="button"
            data-testid="open-garage-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenGarage();
            }}
            className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#e3f7fc] hover:bg-[#cbf0f9] active:translate-y-0.5 text-[#25384a] font-bold text-base tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <Bike className="w-5 h-5 text-[#0f8da6]" />
            <span>车库与赛道</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAchievements();
            }}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#fff3d1] hover:bg-[#ffe7a8] active:translate-y-0.5 text-[#25384a] font-bold text-base tracking-wide border-[3px] border-[#25384a] shadow-[0_4px_0_#25384a] transition-transform cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <Trophy className="w-5 h-5 text-[#e2821e]" />
            <span>成就</span>
            <span className="font-hud-num text-sm text-[#a65b12]">
              {unlockedAchievementsCount}/{totalAchievementsCount}
            </span>
          </button>
        </div>

        {/* Cruiser color picker + quick Bike / Track / Weather chips in upper sky negative space */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 pointer-events-auto">
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[#25384a] shadow-[0_2px_0_rgba(24,42,58,0.28)]"
            style={{ backgroundColor: 'rgba(255, 249, 238, 0.92)' }}
            role="radiogroup"
            aria-label="选择单车配色"
          >
            <span className="text-xs font-bold text-[#25384a] mr-0.5 whitespace-nowrap">涂装</span>
            {BIKE_COLORS.map((preset) => {
              const active = preset.id === selectedColor.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`单车配色：${preset.name}`}
                  onClick={() => onSelectColor(preset)}
                  className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                    active ? 'scale-110 border-[#25384a] ring-2 ring-[#f46b55]' : 'border-white hover:scale-105'
                  }`}
                  style={{ backgroundColor: preset.bikeHex }}
                  title={preset.name}
                />
              );
            })}
          </div>

          <button
            type="button"
            data-testid="title-bike-toggle"
            data-bike={bikeType}
            aria-label={`切换单车类型：${bikePreset.nameZh}`}
            title={`当前单车：${bikePreset.nameZh}（${bikePreset.skillNameZh}）· 点击快速切换`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleBike();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[#25384a] text-xs font-bold text-[#25384a] shadow-[0_2px_0_rgba(24,42,58,0.28)] cursor-pointer transition-colors hover:bg-[#ffefd4]"
            style={{ backgroundColor: 'rgba(255, 249, 238, 0.92)' }}
          >
            <span
              className="w-4 h-4 rounded flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: bikePreset.accentHex }}
            >
              <BikeSkillIcon kind={bikePreset.skillKind} className="w-3 h-3" />
            </span>
            <span className="whitespace-nowrap">
              {bikePreset.nameZh} · {bikePreset.skillShortZh}
            </span>
          </button>

          <button
            type="button"
            data-testid="title-track-toggle"
            data-track={trackTheme}
            aria-label={`切换关卡赛道：${trackPreset.nameZh}`}
            title={`当前赛道：${trackPreset.nameZh} · 点击快速切换`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleTrack();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[#25384a] text-xs font-bold text-[#25384a] shadow-[0_2px_0_rgba(24,42,58,0.28)] cursor-pointer transition-colors hover:bg-[#ffefd4]"
            style={{ backgroundColor: 'rgba(255, 249, 238, 0.92)' }}
          >
            <span
              className="w-4 h-4 rounded flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: trackPreset.badgeHex }}
            >
              <TrackThemeIcon theme={trackTheme} className="w-3 h-3" />
            </span>
            <span className="whitespace-nowrap">{trackPreset.nameZh}</span>
          </button>

          <button
            type="button"
            data-testid="title-weather-toggle"
            data-weather={weather}
            aria-label={`切换天气：${WEATHER_LABELS[weather].labelZh}`}
            title="点击切换晴天 / 阵雨 / 落日 [V]"
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[#25384a] text-xs font-bold text-[#25384a] shadow-[0_2px_0_rgba(24,42,58,0.28)] cursor-pointer transition-colors hover:bg-[#ffefd4]"
            style={{ backgroundColor: 'rgba(255, 249, 238, 0.92)' }}
          >
            {weather === 'rainy' ? (
              <CloudRain className="w-4 h-4 text-[#4a7694]" />
            ) : weather === 'sunset' ? (
              <Sunset className="w-4 h-4 text-[#e86a38]" />
            ) : (
              <Sun className="w-4 h-4 text-[#e08b16]" />
            )}
            <span className="whitespace-nowrap">{WEATHER_LABELS[weather].labelZh}</span>
          </button>

          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#14374a]">
            {bestDistance > 0 && <span className="font-hud-num">最远 {bestDistance} m</span>}
            {bestDistance > 0 && <span aria-hidden="true">·</span>}
            <span className="font-hud-num">当前在线 {Math.max(1, onlineCount)} 人</span>
          </div>
        </div>
      </div>

      {/* Bottom Safe-Margin Flat Control Hint (leaves 3D pelican 100% clear) */}
      <div className="flex justify-center pb-0.5">
        <p className="text-xs sm:text-sm font-bold text-[#fffdf7] pelicycle-outline-sm text-center whitespace-nowrap">
          A / D 左右转向 · 空格跳跃 · Shift / E 释放技能（氮气加速 / 瞬时起飞）
        </p>
      </div>
    </div>
  );
};

