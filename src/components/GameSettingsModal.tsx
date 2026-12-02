import React, { useMemo, useState } from 'react';
import {
  Award,
  Bike,
  CalendarCheck,
  Camera,
  Check,
  CloudRain,
  Flame,
  Lock,
  Map as MapIcon,
  Settings,
  SlidersHorizontal,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getTrackThemeMedals, type TrackThemeMedalEntry } from '../game/achievements';
import { BIKE_TYPES, type BikeTypeId } from '../game/bikes';
import { CAMERA_PRESETS, type CameraModeId } from '../game/camera';
import type { DailyQuestSummary } from '../game/dailyQuests';
import { TRACK_THEMES, getTrackTheme, type TrackThemeId } from '../game/tracks';
import {
  BIKE_COLORS,
  PELICAN_ACCESSORIES,
  PELICAN_HATS,
  type AchievementMetric,
  type AchievementProgressState,
  type AchievementTier,
  type BikeColorPreset,
} from '../game/types';
import { WEATHER_LABELS, type WeatherCondition } from '../game/weather';
import { BikeSkillIcon, TrackThemeIcon } from './GarageTrackModal';

type SettingsTabId = 'ride' | 'display' | 'achievements';

interface GameSettingsModalProps {
  selectedColor: BikeColorPreset;
  bikeType: BikeTypeId;
  trackTheme: TrackThemeId;
  weather: WeatherCondition;
  cameraMode: CameraModeId;
  muted: boolean;
  showMiniMap: boolean;
  showHeatmap: boolean;
  achievementProgress: AchievementProgressState;
  unlockedAchievementsCount: number;
  totalAchievementsCount: number;
  dailySummary: DailyQuestSummary;
  onSelectColor: (preset: BikeColorPreset) => void;
  onSelectBike: (bike: BikeTypeId) => void;
  onSelectTrack: (track: TrackThemeId) => void;
  onSelectWeather: (weather: WeatherCondition) => void;
  onSelectCamera: (mode: CameraModeId) => void;
  onToggleMute: () => void;
  onToggleMiniMap: () => void;
  onToggleHeatmap: () => void;
  onOpenGarage: () => void;
  onOpenAchievements: () => void;
  onOpenDailyQuests: () => void;
  onClose: () => void;
}

const TIER_META: Record<AchievementTier, { label: string; bg: string; text: string }> = {
  1: { label: 'Lv1 入门', bg: '#e6f7fc', text: '#0d7490' },
  2: { label: 'Lv2 进阶', bg: '#e8faef', text: '#0f7a53' },
  3: { label: 'Lv3 挑战', bg: '#fff2df', text: '#b45309' },
  4: { label: 'Lv4 传说', bg: '#f3e8ff', text: '#6d28d9' },
};

const TRACK_SHORT_LABEL: Record<TrackThemeId, string> = {
  tropical: '椰林湾',
  sakura: '樱花堤',
  volcano: '火山岛',
  glacier: '冰川峡',
};

const WEATHER_OPTIONS: WeatherCondition[] = ['sunny', 'rainy', 'sunset'];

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

export const GameSettingsModal: React.FC<GameSettingsModalProps> = ({
  selectedColor,
  bikeType,
  trackTheme,
  weather,
  cameraMode,
  muted,
  showMiniMap,
  showHeatmap,
  achievementProgress,
  unlockedAchievementsCount,
  totalAchievementsCount,
  dailySummary,
  onSelectColor,
  onSelectBike,
  onSelectTrack,
  onSelectWeather,
  onSelectCamera,
  onToggleMute,
  onToggleMiniMap,
  onToggleHeatmap,
  onOpenGarage,
  onOpenAchievements,
  onOpenDailyQuests,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('ride');
  const [selectedMedalTheme, setSelectedMedalTheme] = useState<TrackThemeId | null>(null);

  const trackMedals = useMemo(
    () => getTrackThemeMedals(achievementProgress),
    [achievementProgress]
  );
  const totalPct = Math.round(
    (unlockedAchievementsCount / Math.max(1, totalAchievementsCount)) * 100
  );

  const activeMedal: TrackThemeMedalEntry | null = selectedMedalTheme
    ? trackMedals.find((m) => m.themeId === selectedMedalTheme) ?? null
    : null;
  const activeMedalTrack = activeMedal ? getTrackTheme(activeMedal.themeId) : null;
  const activeMedalHat = activeMedal?.achievement.hatReward
    ? PELICAN_HATS.find((h) => h.id === activeMedal.achievement.hatReward)
    : null;
  const activeMedalAcc = activeMedal?.achievement.accessoryReward
    ? PELICAN_ACCESSORIES.find((a) => a.id === activeMedal.achievement.accessoryReward)
    : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#122636]/55"
      role="dialog"
      aria-modal="true"
      aria-label="游戏设置"
      data-testid="game-settings-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[660px] max-h-[88vh] flex flex-col rounded-3xl border-[3px] border-[#25384a] bg-[#fffdf6] text-[#25384a] shadow-[0_8px_0_rgba(24,42,58,0.42)] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b-2 border-[#e9dec9] bg-[#fff4da]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-[#21a8bd] text-white flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black leading-tight">游戏设置</h2>
              <p className="text-[11px] sm:text-xs font-bold text-[#5a7284] truncate">
                车辆涂装 · 赛道天气 · 显示偏好 · 成就装扮
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭游戏设置"
            data-testid="close-settings-button"
            className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div
          className="px-4 sm:px-5 pt-3 pb-2 bg-[#fff9ec] border-b border-[#e9dec9] flex items-center gap-1.5"
          role="tablist"
          aria-label="设置分类"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ride'}
            data-testid="settings-tab-ride"
            onClick={() => setActiveTab('ride')}
            className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'ride'
                ? 'border-[#25384a] bg-[#21a8bd] text-white shadow-[0_2px_0_#25384a]'
                : 'border-transparent bg-transparent text-[#4e6a7c] hover:bg-[#f6ecd7]'
            }`}
          >
            <Bike className="w-4 h-4 shrink-0" />
            <span>车辆与赛道</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'display'}
            data-testid="settings-tab-display"
            onClick={() => setActiveTab('display')}
            className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'display'
                ? 'border-[#25384a] bg-[#21a8bd] text-white shadow-[0_2px_0_#25384a]'
                : 'border-transparent bg-transparent text-[#4e6a7c] hover:bg-[#f6ecd7]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>环境与显示</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'achievements'}
            data-testid="settings-tab-achievements"
            onClick={() => setActiveTab('achievements')}
            className={`flex-1 min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'achievements'
                ? 'border-[#25384a] bg-[#21a8bd] text-white shadow-[0_2px_0_#25384a]'
                : 'border-transparent bg-transparent text-[#4e6a7c] hover:bg-[#f6ecd7]'
            }`}
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>成就与装扮</span>
          </button>
        </div>

        {/* Scrollable Tab Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
          {activeTab === 'ride' && (
            <>
              {/* Bike Paint Color */}
              <section aria-label="单车涂装配色">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-black text-[#25384a]">单车涂装配色</h3>
                  <span className="text-xs font-bold text-[#5a7284]">{selectedColor.name}</span>
                </div>
                <div
                  className="grid grid-cols-5 gap-2"
                  role="radiogroup"
                  aria-label="选择单车配色"
                >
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
                        className={`flex flex-col items-center gap-1.5 py-2 px-1.5 rounded-xl border-2 cursor-pointer transition-all ${
                          active
                            ? 'border-[#25384a] bg-[#fff4da] shadow-[0_2px_0_#25384a]'
                            : 'border-[#e5dac4] bg-white hover:bg-[#fff9ec]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full border-2 ${
                            active ? 'border-[#25384a] scale-110' : 'border-white shadow-sm'
                          }`}
                          style={{ backgroundColor: preset.bikeHex }}
                        />
                        <span className="text-[11px] font-bold text-[#25384a] whitespace-nowrap">
                          {preset.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Bike Type Selector */}
              <section aria-label="选择单车车型">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-black text-[#25384a]">单车车型与专属技能</h3>
                  <button
                    type="button"
                    data-testid="open-garage-button"
                    onClick={onOpenGarage}
                    className="text-xs font-extrabold text-[#0f8da6] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    查看详细参数 →
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BIKE_TYPES.map((bike) => {
                    const active = bike.id === bikeType;
                    return (
                      <button
                        key={bike.id}
                        type="button"
                        data-testid={`settings-bike-${bike.id}`}
                        onClick={() => onSelectBike(bike.id)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-2xl border-2 text-left cursor-pointer transition-all ${
                          active
                            ? 'border-[#25384a] bg-[#fff4da] shadow-[0_3px_0_#25384a]'
                            : 'border-[#e5dac4] bg-white hover:bg-[#fff9ec]'
                        }`}
                      >
                        <span
                          className="w-9 h-9 rounded-xl border-2 border-[#25384a] flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: bike.accentHex }}
                        >
                          <BikeSkillIcon kind={bike.skillKind} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs sm:text-sm font-black text-[#25384a] truncate">
                              {bike.nameZh}
                            </span>
                            {active && <Check className="w-4 h-4 text-[#0e8a64] shrink-0 stroke-[3]" />}
                          </div>
                          <div className="text-[11px] font-bold text-[#5a7284] truncate">
                            {bike.skillNameZh}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Track Theme Selector */}
              <section aria-label="选择关卡赛道">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-black text-[#25384a]">关卡赛道主题</h3>
                  <span className="text-xs font-bold text-[#5a7284]">切换后实时预览 3D 场景</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TRACK_THEMES.map((track) => {
                    const active = track.id === trackTheme;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        data-testid={`settings-track-${track.id}`}
                        onClick={() => onSelectTrack(track.id)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-2xl border-2 text-left cursor-pointer transition-all ${
                          active
                            ? 'border-[#25384a] bg-[#e9f8fc] shadow-[0_3px_0_#25384a]'
                            : 'border-[#e5dac4] bg-white hover:bg-[#fff9ec]'
                        }`}
                      >
                        <span
                          className="w-9 h-9 rounded-xl border-2 border-[#25384a] flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: track.badgeHex }}
                        >
                          <TrackThemeIcon theme={track.id} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs sm:text-sm font-black text-[#25384a] truncate">
                              {track.nameZh}
                            </span>
                            {active && <Check className="w-4 h-4 text-[#0e8a64] shrink-0 stroke-[3]" />}
                          </div>
                          <div className="text-[11px] font-bold text-[#5a7284] truncate">
                            {track.difficultyZh}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'display' && (
            <>
              {/* Weather Environment Selector */}
              <section aria-label="海岸天气氛围">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-black text-[#25384a]">海岸天气氛围</h3>
                  <span className="text-xs font-bold text-[#5a7284]">骑行中也可按 V 键切换</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {WEATHER_OPTIONS.map((w) => {
                    const active = weather === w;
                    const meta = WEATHER_LABELS[w];
                    return (
                      <button
                        key={w}
                        type="button"
                        data-testid={`settings-weather-${w}`}
                        onClick={() => onSelectWeather(w)}
                        className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl border-2 cursor-pointer transition-all ${
                          active
                            ? 'border-[#25384a] bg-[#fff4da] shadow-[0_3px_0_#25384a]'
                            : 'border-[#e5dac4] bg-white hover:bg-[#fff9ec]'
                        }`}
                      >
                        {w === 'rainy' ? (
                          <CloudRain className="w-5 h-5 text-[#4a7694]" />
                        ) : w === 'sunset' ? (
                          <Sunset className="w-5 h-5 text-[#e86a38]" />
                        ) : (
                          <Sun className="w-5 h-5 text-[#e08b16]" />
                        )}
                        <span className="text-xs sm:text-sm font-black text-[#25384a] whitespace-nowrap">
                          {meta.labelZh}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Character Camera Perspective Selector */}
              <section aria-label="人物视角模式" data-testid="settings-camera-selector">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-black text-[#25384a]">人物视角模式</h3>
                  <span className="text-xs font-bold text-[#5a7284]">骑行与观战中均可按 C 键切换</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {CAMERA_PRESETS.map((preset) => {
                    const active = cameraMode === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`settings-camera-${preset.id}`}
                        aria-pressed={active}
                        onClick={() => onSelectCamera(preset.id)}
                        className={`flex items-start gap-2.5 p-2.5 rounded-2xl border-2 text-left cursor-pointer transition-all ${
                          active
                            ? 'border-[#25384a] bg-[#e9f8fc] shadow-[0_3px_0_#25384a]'
                            : 'border-[#e5dac4] bg-white hover:bg-[#fff9ec]'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-xl border-2 border-[#25384a] flex items-center justify-center shrink-0 ${
                            active ? 'bg-[#0f4c5c] text-[#ffe484]' : 'bg-[#f4ede0] text-[#3f596c]'
                          }`}
                        >
                          <Camera className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs sm:text-sm font-black text-[#25384a] truncate">
                              {preset.nameZh}
                            </span>
                            {active && <Check className="w-4 h-4 text-[#0e8a64] shrink-0 stroke-[3]" />}
                          </div>
                          <div className="text-[10.5px] font-bold text-[#5a7284] leading-snug mt-0.5">
                            {preset.descZh}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Audio & HUD Display Toggles */}
              <section aria-label="音频与界面开关" className="space-y-2.5">
                <h3 className="text-sm font-black text-[#25384a]">音效与赛道 HUD 显示</h3>

                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl border-2 border-[#e5dac4] bg-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {muted ? (
                      <VolumeX className="w-5 h-5 text-[#64748b] shrink-0" />
                    ) : (
                      <Volume2 className="w-5 h-5 text-[#0f8da6] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-black text-[#25384a]">海滨动态音效与天气声景</div>
                      <div className="text-xs font-bold text-[#5a7284]">包含加速、着陆、碰撞动态音效及环境天气声景（快捷键 M）</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!muted}
                    data-testid="settings-toggle-sound"
                    onClick={onToggleMute}
                    className={`min-w-[68px] px-3 py-1.5 rounded-xl border-2 border-[#25384a] text-xs font-black cursor-pointer whitespace-nowrap transition-colors ${
                      !muted ? 'bg-[#10b981] text-white' : 'bg-[#e2e8f0] text-[#475569]'
                    }`}
                  >
                    {muted ? '已静音' : '开启'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl border-2 border-[#e5dac4] bg-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MapIcon className="w-5 h-5 text-[#0f8da6] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-black text-[#25384a]">实时骑行轨迹小地图</div>
                      <div className="text-xs font-bold text-[#5a7284]">右上角显示弯道走廊、对手位置与终点线（快捷键 T）</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showMiniMap}
                    data-testid="settings-toggle-minimap"
                    onClick={onToggleMiniMap}
                    className={`min-w-[68px] px-3 py-1.5 rounded-xl border-2 border-[#25384a] text-xs font-black cursor-pointer whitespace-nowrap transition-colors ${
                      showMiniMap ? 'bg-[#10b981] text-white' : 'bg-[#e2e8f0] text-[#475569]'
                    }`}
                  >
                    {showMiniMap ? '开启' : '隐藏'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl border-2 border-[#e5dac4] bg-white">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Flame className="w-5 h-5 text-[#f97316] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-black text-[#25384a]">赛道热力图与推荐路线</div>
                      <div className="text-xs font-bold text-[#5a7284]">叠加全场玩家集中路线渐变热区，辅助新手选线（快捷键 H）</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showHeatmap}
                    data-testid="settings-toggle-heatmap"
                    onClick={onToggleHeatmap}
                    className={`min-w-[68px] px-3 py-1.5 rounded-xl border-2 border-[#25384a] text-xs font-black cursor-pointer whitespace-nowrap transition-colors ${
                      showHeatmap ? 'bg-[#f97316] text-white' : 'bg-[#e2e8f0] text-[#475569]'
                    }`}
                  >
                    {showHeatmap ? '开启' : '关闭'}
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'achievements' && (
            <>
              {/* Consolidated Track Achievement Showcase Wall */}
              <section
                data-testid="track-achievement-wall"
                aria-label="赛道成就展示墙"
                className="rounded-2xl border-2 border-[#e5dac4] bg-[#fff9ec] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Award className="w-4 h-4 text-[#e2821e] shrink-0" />
                    <h3 className="text-sm font-black text-[#25384a] whitespace-nowrap">
                      赛道成就展示墙
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-20 sm:w-28 h-2 rounded-full bg-[#e6dcc6] border border-[#25384a]/30 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#23bdd4] to-[#f46b55] transition-all duration-300"
                        style={{ width: `${Math.max(unlockedAchievementsCount > 0 ? 8 : 0, totalPct)}%` }}
                      />
                    </div>
                    <span
                      className="font-hud-num text-xs font-black text-[#17556b] whitespace-nowrap"
                      data-testid="wall-total-progress"
                    >
                      {unlockedAchievementsCount}/{totalAchievementsCount} ({totalPct}%)
                    </span>
                  </div>
                </div>

                <p className="text-xs font-bold text-[#5a7284]">
                  点击下方赛道主题勋章，查看详细解锁条件与专属奖励
                </p>

                <div className="grid grid-cols-4 gap-2">
                  {trackMedals.map((medal) => {
                    const tPreset = getTrackTheme(medal.themeId);
                    const pct = Math.round(medal.progressRatio * 100);
                    return (
                      <button
                        key={medal.themeId}
                        type="button"
                        data-testid={`track-medal-${medal.themeId}`}
                        data-unlocked={medal.unlocked ? 'true' : 'false'}
                        onClick={() => setSelectedMedalTheme(medal.themeId)}
                        className={`group flex flex-col items-center rounded-xl border-2 px-1.5 py-2 transition-transform active:scale-95 cursor-pointer ${
                          medal.unlocked
                            ? 'border-[#25384a] bg-[#fff7dc] hover:bg-[#ffefc0]'
                            : 'border-[#d6cab2] bg-white hover:bg-[#fffaf0]'
                        }`}
                      >
                        <div className="relative">
                          <div
                            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-105 ${
                              medal.unlocked
                                ? 'border-[#25384a] text-white shadow-[0_2px_0_rgba(24,42,58,0.3)]'
                                : 'border-[#8fa3b0] bg-[#dce5eb] text-[#607685]'
                            }`}
                            style={medal.unlocked ? { backgroundColor: tPreset.badgeHex } : undefined}
                          >
                            <TrackThemeIcon theme={medal.themeId} className="w-5 h-5" />
                          </div>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border border-[#25384a] flex items-center justify-center ${
                              medal.unlocked ? 'bg-[#10b981] text-white' : 'bg-[#fffaf0] text-[#6d8290]'
                            }`}
                          >
                            {medal.unlocked ? (
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            ) : (
                              <Lock className="w-2.5 h-2.5" />
                            )}
                          </span>
                        </div>
                        <span className="mt-1.5 text-xs font-black text-[#25384a] whitespace-nowrap">
                          {TRACK_SHORT_LABEL[medal.themeId]}
                        </span>
                        <span
                          className={`font-hud-num text-[10px] font-bold mt-0.5 ${
                            medal.unlocked ? 'text-[#0e8a64]' : 'text-[#6c808e]'
                          }`}
                        >
                          {medal.unlocked ? '已解锁' : `${pct}%`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Daily Cycling Quests Shortcut Card */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-2xl border-2 border-[#e5dac4] bg-[#fff9ec]">
                <div>
                  <div className="text-sm font-black text-[#25384a] flex items-center gap-1.5">
                    <span>每日骑行任务与限定服饰</span>
                    <span className="font-hud-num text-xs px-1.5 py-0.5 rounded-md bg-[#ffe4a6] text-[#9a3412]">
                      {dailySummary.completedCount}/{dailySummary.totalCount}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#5a7284] mt-0.5">
                    完成今日坡道腾跃、Tropical 连击等任务，领取 3D 限定帽饰与披风
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="open-daily-quests-from-settings"
                  onClick={onOpenDailyQuests}
                  className="min-h-[42px] px-4 py-2 rounded-xl border-2 border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-extrabold text-sm shadow-[0_3px_0_#25384a] active:translate-y-0.5 cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>
                    {dailySummary.claimableCount > 0
                      ? `领取奖励 (${dailySummary.claimableCount})`
                      : '查看每日任务'}
                  </span>
                </button>
              </div>

              {/* Entry to full Achievements & 3D Hat/Accessory Wardrobe */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-2xl border-2 border-[#e5dac4] bg-white">
                <div>
                  <div className="text-sm font-black text-[#25384a]">全部成就与鹈鹕 3D 装扮衣柜</div>
                  <div className="text-xs font-bold text-[#5a7284] mt-0.5">
                    查看全部 {totalAchievementsCount} 项成就进度，自由更换已解锁的帽子与配饰
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="open-achievements-from-settings"
                  onClick={onOpenAchievements}
                  className="min-h-[42px] px-4 py-2 rounded-xl border-2 border-[#25384a] bg-[#fff3d1] hover:bg-[#ffe7a8] text-[#25384a] font-extrabold text-sm shadow-[0_3px_0_#25384a] active:translate-y-0.5 cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Trophy className="w-4 h-4 text-[#e2821e]" />
                  <span>打开成就与衣柜</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t-2 border-[#e9dec9] bg-[#fff9ec] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-6 py-2 rounded-xl border-2 border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-extrabold text-sm shadow-[0_3px_0_#25384a] active:translate-y-0.5 cursor-pointer"
          >
            完成设置
          </button>
        </div>
      </div>

      {/* Interactive Medal Detail Popover Modal */}
      {activeMedal && activeMedalTrack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#122636]/55"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeMedalTrack.nameZh}赛道勋章详情`}
          data-testid="medal-detail-popover"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMedalTheme(null);
          }}
        >
          <div className="w-full max-w-[400px] rounded-3xl border-[3px] border-[#25384a] bg-[#fffdf6] text-[#25384a] shadow-[0_8px_0_rgba(24,42,58,0.42)] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b-2 border-[#e9dec9] bg-[#fff4da]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-2xl border-2 border-[#25384a] flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: activeMedalTrack.badgeHex }}
                >
                  <TrackThemeIcon theme={activeMedal.themeId} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-black text-[#c86a17]">赛道主题勋章</span>
                    <span
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-black leading-none"
                      style={{
                        backgroundColor: TIER_META[activeMedal.achievement.tier].bg,
                        color: TIER_META[activeMedal.achievement.tier].text,
                      }}
                    >
                      {TIER_META[activeMedal.achievement.tier].label}
                    </span>
                  </div>
                  <h3 className="text-base font-black truncate leading-tight">
                    {activeMedalTrack.nameZh} · {activeMedal.achievement.titleZh}
                  </h3>
                </div>
              </div>

              <button
                type="button"
                aria-label="关闭勋章说明"
                data-testid="close-medal-popover"
                onClick={() => setSelectedMedalTheme(null)}
                className="w-8 h-8 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-left">
              <div className="rounded-2xl border-2 border-[#e9dec9] bg-[#fff9ec] p-3">
                <div className="flex items-center justify-between text-xs font-black text-[#4e6a7c]">
                  <span>解锁条件 · {activeMedal.achievement.title}</span>
                  <span className={activeMedal.unlocked ? 'text-[#15803d]' : 'text-[#526979]'}>
                    {activeMedal.unlocked ? '已达成' : '未解锁'}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-extrabold text-[#25384a]">
                  {activeMedal.achievement.description}
                </p>

                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#4e6a7c] mb-1">
                    <span>当前达成进度</span>
                    <span className="font-hud-num text-[#25384a]">
                      {Math.min(activeMedal.bestValue, activeMedal.achievement.target)} /{' '}
                      {activeMedal.achievement.target} {formatMetricUnit(activeMedal.achievement.metric)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#e6dcc6] border border-[#25384a]/30 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round(activeMedal.progressRatio * 100)}%`,
                        backgroundColor: activeMedal.unlocked ? '#10b981' : activeMedalTrack.badgeHex,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-[#e9dec9] bg-white p-3 space-y-1 text-xs font-bold text-[#3f596c]">
                <div className="text-[#25384a] font-black">奖励与赛道特色</div>
                <p>{activeMedalTrack.descriptionZh}</p>
                {(activeMedalHat || activeMedalAcc) && (
                  <p className="text-[#b45309]">
                    同步解锁 3D 装扮：
                    {activeMedalHat ? `帽饰「${activeMedalHat.nameZh}」` : ''}
                    {activeMedalAcc ? `配饰「${activeMedalAcc.nameZh}」` : ''}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTrack(activeMedal.themeId);
                    setSelectedMedalTheme(null);
                  }}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl border-2 border-[#25384a] bg-[#21a8bd] hover:bg-[#1993a6] text-white font-bold text-sm shadow-[0_3px_0_#25384a] active:translate-y-0.5 cursor-pointer"
                >
                  切换到该赛道
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMedalTheme(null);
                    onOpenAchievements();
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border-2 border-[#25384a] bg-[#fff3d1] hover:bg-[#ffe7a8] text-[#25384a] font-bold text-sm shadow-[0_3px_0_#25384a] active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                >
                  全部成就
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
