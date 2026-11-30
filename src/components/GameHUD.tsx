import React from 'react';
import { Volume2, VolumeX, Pause, Map as MapIcon, LogOut, ArrowUp, Sparkles, Sun, CloudRain, Sunset } from 'lucide-react';
import { getBikePreset } from '../game/bikes';
import { getTrackTheme } from '../game/tracks';
import { PELICAN_ACCESSORIES, PELICAN_HATS, type HudSnapshot } from '../game/types';
import { WEATHER_LABELS } from '../game/weather';
import { FishSvgIcon, PelicanSvgIcon } from './HudIcons';
import { AchievementBadgeIcon } from './AchievementsModal';
import { BikeSkillIcon } from './GarageTrackModal';
import { TrajectoryMiniMap } from './TrajectoryMiniMap';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  showMiniMap: boolean;
  miniMapExpanded: boolean;
  playerColor: string;
  onToggleMute: () => void;
  onToggleMiniMap: () => void;
  onToggleMiniMapExpand: () => void;
  onCycleWeather: () => void;
  onPauseOrExit: () => void;
  onJumpTap: () => void;
  onSkillTap: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  showMiniMap,
  miniMapExpanded,
  playerColor,
  onToggleMute,
  onToggleMiniMap,
  onToggleMiniMapExpand,
  onCycleWeather,
  onPauseOrExit,
  onJumpTap,
  onSkillTap,
}) => {
  const isCriticalStamina = hud.stamina <= 25 && hud.phase === 'playing' && hud.mode === 'solo' && !hud.goldenActive;
  const activeToastHat = hud.activeAchievementToast?.hatReward
    ? PELICAN_HATS.find((h) => h.id === hud.activeAchievementToast?.hatReward)
    : null;
  const activeToastAccessory = hud.activeAchievementToast?.accessoryReward
    ? PELICAN_ACCESSORIES.find((a) => a.id === hud.activeAchievementToast?.accessoryReward)
    : null;
  const bikePreset = getBikePreset(hud.bikeType);
  const trackPreset = getTrackTheme(hud.trackTheme);
  const skillReady = hud.skillCharge >= 100 && !hud.skillActive;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Golden! Fever warm golden screen-edge glow (matches video 00:29-00:31!) */}
      {hud.goldenActive && hud.phase === 'playing' && (
        <div
          className="fixed inset-0 pointer-events-none"
          data-testid="golden-vignette"
          style={{
            boxShadow: 'inset 0 0 92px rgba(248, 200, 48, 0.62)',
          }}
        />
      )}

      {/* Nitro Boost electric-cyan & amber speed-shock edge glow */}
      {hud.nitroActive && hud.phase === 'playing' && (
        <div
          className="fixed inset-0 pointer-events-none"
          data-testid="nitro-vignette"
          style={{
            boxShadow:
              'inset 0 0 110px rgba(34, 211, 238, 0.56), inset 0 0 36px rgba(255, 176, 62, 0.36)',
          }}
        />
      )}

      {/* Sudden Coastal Sea Fog peripheral mist veil (no backdrop-blur over WebGL) */}
      {hud.suddenEvent === 'fog' && hud.phase === 'playing' && (
        <div
          className="fixed inset-0 pointer-events-none"
          data-testid="fog-vignette"
          style={{
            boxShadow: `inset 0 0 150px rgba(226, 241, 246, ${(0.72 * Math.max(0.25, hud.suddenEventIntensity)).toFixed(2)})`,
          }}
        />
      )}

      {/* Sudden Gale Crosswind directional edge pressure highlight */}
      {hud.suddenEvent === 'gale' && hud.phase === 'playing' && (
        <div
          className="fixed inset-0 pointer-events-none"
          data-testid="gale-vignette"
          style={{
            boxShadow:
              hud.suddenEventWindDir > 0
                ? 'inset 72px 0 96px -36px rgba(125, 224, 255, 0.52), inset 0 0 70px rgba(56, 189, 248, 0.25)'
                : 'inset -72px 0 96px -36px rgba(125, 224, 255, 0.52), inset 0 0 70px rgba(56, 189, 248, 0.25)',
          }}
        />
      )}

      {/* Subtle critical low-stamina peripheral red-coral vignette */}
      {isCriticalStamina && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 85px rgba(235, 78, 66, 0.52)',
          }}
        />
      )}

      {/* Floating 3D-projected Multiplayer Rival Nameplates */}
      {hud.mode === 'multiplayer' &&
        hud.rivals.map((r) =>
          r.screenPos?.visible ? (
            <div
              key={r.id}
              className="fixed pointer-events-none -translate-x-1/2 -translate-y-full"
              style={{
                left: `${r.screenPos.x}px`,
                top: `${r.screenPos.y}px`,
              }}
            >
              <div
                className="px-2 py-0.5 rounded-lg border-2 border-[#25384a] text-[11px] font-bold text-white whitespace-nowrap shadow-sm"
                style={{ backgroundColor: r.color }}
              >
                {r.name} · {Math.round(r.z)}m
              </div>
            </div>
          ) : null
        )}

      {/* TOP-LEFT HUD CLUSTER (Matching Pelicycle reference!) */}
      <div className="fixed top-3.5 left-3.5 sm:top-5 sm:left-5 flex flex-col gap-1.5">
        {/* Row 1: Fish Count + Pelican Stamina Bar */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          <div className="flex items-center gap-1.5" aria-label={`收集小鱼 ${hud.fish} 条`}>
            <FishSvgIcon className="w-7 h-6 sm:w-8 sm:h-7 shrink-0" />
            <span
              className="font-hud-num text-2xl sm:text-3xl font-extrabold text-white pelicycle-outline leading-none"
              data-testid="hud-fish"
            >
              {hud.fish}
            </span>
          </div>

          <div className="flex items-center gap-1.5" aria-label={`体力 ${hud.stamina}%`}>
            <PelicanSvgIcon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
            <div className="relative w-28 sm:w-40 h-4 sm:h-[18px] rounded-full border-[2.5px] border-[#25384a] bg-[#2a3b4c]/75 overflow-hidden shadow-[0_2px_0_rgba(25,42,58,0.35)]">
              {/* Delayed trailing drain ghost bar */}
              <div
                className="absolute inset-y-0 left-0 bg-[#ffd5a8] transition-all duration-150"
                style={{ width: `${Math.max(0, Math.min(100, hud.delayedStamina))}%` }}
              />
              {/* Active coral-salmon stamina fill */}
              <div
                className="absolute inset-y-0 left-0 rounded-r-full transition-all duration-75"
                style={{
                  width: `${Math.max(0, Math.min(100, hud.stamina))}%`,
                  backgroundColor: hud.stamina <= 25 ? '#ef4444' : '#f28472',
                }}
              />
            </div>
          </div>
        </div>

        {/* Row 2: Level + 5 circular progress dots (or Multiplayer Rank & Progress) */}
        {hud.mode === 'solo' ? (
          <div className="flex items-center gap-2">
            <span
              className="text-sm sm:text-base font-extrabold text-white pelicycle-outline-sm leading-none"
              data-testid="hud-level"
            >
              第 {hud.level} 关 · {trackPreset.nameZh}
            </span>
            <div className="flex items-center gap-1" aria-label={`关卡进度 ${hud.progressDots}/5`}>
              {[0, 1, 2, 3, 4].map((dotIdx) => {
                const filled = dotIdx < hud.progressDots;
                return (
                  <span
                    key={dotIdx}
                    className={`inline-block w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-[2px] border-[#25384a] ${
                      filled ? 'bg-[#ffe89e]' : 'bg-[#ffffff]/80'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <span
              className="text-sm sm:text-base font-extrabold text-[#ffe89e] pelicycle-outline-sm leading-none font-hud-num"
              data-testid="hud-rank"
            >
              第 {hud.rank} / {hud.totalRacers} 名
            </span>
            <span className="text-xs sm:text-sm font-bold text-white pelicycle-outline-sm font-hud-num">
              剩余 {Math.max(0, hud.raceGoal - hud.distance)} m
            </span>
          </div>
        )}

        {/* Row 3: Distance + Best + Gap counter + live status */}
        <div className="flex items-center gap-3 text-xs sm:text-sm font-bold text-white pelicycle-outline-sm font-hud-num leading-none">
          <span data-testid="hud-distance">{hud.distance} m</span>
          {hud.mode === 'solo' && (
            <span className="text-[#dff6ff]">最高 {hud.bestDistance > 0 ? `${hud.bestDistance} m` : '—'}</span>
          )}
          {hud.gapsCleared > 0 && <span className="text-[#ffd2b0]">跃过空档 {hud.gapsCleared}</span>}
          {hud.suddenEvent === 'gale' && (
            <span className="text-[#9ae6ff]" data-testid="hud-sudden-event">
              强风横推 {hud.suddenEventWindDir > 0 ? '→' : '←'}
            </span>
          )}
          {hud.suddenEvent === 'fog' && (
            <span className="text-[#e6f7ff]" data-testid="hud-sudden-event">
              海滨迷雾
            </span>
          )}
          {hud.nitroActive ? (
            <span className="text-[#7ef2ff]">氮气全开!</span>
          ) : hud.staggerActive ? (
            <span className="text-[#ff9c88]">硬直减速!</span>
          ) : hud.slowActive ? (
            <span className="text-[#ffd29d]">减速中</span>
          ) : hud.boostActive && !hud.goldenActive ? (
            <span className="text-[#7ef2ff]">冲刺加速!</span>
          ) : null}
        </div>

        {/* Row 4: Golden! Fever Gauge (matches video 00:29-00:31 "✨ golden" bar!) */}
        {(hud.goldenActive || hud.goldenProgress >= 18) && hud.phase === 'playing' && (
          <div className="mt-1 flex items-center gap-1.5" data-testid="golden-bar">
            <div className="relative flex items-center gap-1.5 px-2.5 py-1 rounded-full border-[2.5px] border-[#25384a] bg-[#fff5d4] shadow-[0_3px_0_rgba(25,42,58,0.35)]">
              <Sparkles className="w-3.5 h-3.5 text-[#d9870c] shrink-0" />
              <span className="text-[11px] font-black text-[#7d4905] leading-none whitespace-nowrap">
                {hud.goldenActive ? 'golden · 无敌' : 'golden'}
              </span>
              <div className="w-16 sm:w-20 h-2.5 rounded-full bg-[#e6d19a] border border-[#25384a]/40 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${Math.max(4, Math.min(100, hud.goldenProgress))}%`,
                    backgroundColor: hud.goldenActive ? '#f59e0b' : '#f6c43c',
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* LIVE ACHIEVEMENT & NEW HAT UNLOCKED TOAST (styled after video 00:29 "new hat!" card!) */}
      {hud.activeAchievementToast && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-[400px] flex justify-center"
          role="status"
          aria-live="polite"
          data-testid="achievement-toast"
        >
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl border-[3px] border-[#25384a] bg-[#fffdf7] text-[#25384a] shadow-[0_6px_0_rgba(25,42,58,0.42)] -rotate-1">
            <div
              className="w-11 h-11 rounded-xl border-2 border-[#25384a] flex items-center justify-center shrink-0 text-white"
              style={{ backgroundColor: hud.activeAchievementToast.accentHex }}
            >
              <AchievementBadgeIcon kind={hud.activeAchievementToast.icon} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-black tracking-wide uppercase text-[#e65a44] leading-none">
                {activeToastHat
                  ? '解锁新帽子 · NEW HAT!'
                  : activeToastAccessory
                    ? '解锁新配饰 · NEW GEAR!'
                    : '成就解锁 · ACHIEVEMENT'}
              </div>
              <div className="mt-0.5 text-sm sm:text-base font-black text-[#25384a] leading-tight truncate">
                {hud.activeAchievementToast.titleZh} · {hud.activeAchievementToast.title}
              </div>
              <div className="text-[11px] font-bold text-[#4e6a7c] leading-snug truncate">
                {activeToastHat
                  ? `已自动佩戴：${activeToastHat.nameZh} (${activeToastHat.nameEn})`
                  : activeToastAccessory
                    ? `已自动佩戴：${activeToastAccessory.nameZh} (${activeToastAccessory.nameEn})`
                    : hud.activeAchievementToast.description}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOP-RIGHT UTILITY BUTTONS + LIVE CYCLING TRAJECTORY MINI-MAP */}
      <div className="fixed top-3.5 right-3.5 sm:top-5 sm:right-5 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            data-testid="weather-toggle"
            data-weather={hud.weather}
            aria-label={`切换天气：${WEATHER_LABELS[hud.weather].labelZh} (${WEATHER_LABELS[hud.weather].labelEn})`}
            title={`天气：${WEATHER_LABELS[hud.weather].labelZh} [V]`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            className={`w-10 h-10 rounded-xl border-2 border-[#25384a] flex items-center justify-center shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer ${
              hud.weather === 'rainy'
                ? 'bg-[#6488a3] text-white hover:bg-[#557891]'
                : hud.weather === 'sunset'
                  ? 'bg-[#f48c55] text-white hover:bg-[#e57c45]'
                  : 'bg-[#fff9ef] text-[#e08b16] hover:bg-[#ffefd4]'
            }`}
          >
            {hud.weather === 'rainy' ? (
              <CloudRain className="w-5 h-5" />
            ) : hud.weather === 'sunset' ? (
              <Sunset className="w-5 h-5" />
            ) : (
              <Sun className="w-5 h-5" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? '开启声音' : '静音'}
            title="声音 [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 rounded-xl border-2 border-[#25384a] bg-[#fff9ef] hover:bg-[#ffefd4] text-[#25384a] flex items-center justify-center shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={showMiniMap ? '隐藏轨迹地图' : '显示轨迹地图'}
            title="骑行轨迹 [T]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMiniMap();
            }}
            className={`w-10 h-10 rounded-xl border-2 border-[#25384a] flex items-center justify-center shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer ${
              showMiniMap
                ? 'bg-[#21a8bd] text-white hover:bg-[#1a93a6]'
                : 'bg-[#fff9ef] text-[#25384a] hover:bg-[#ffefd4]'
            }`}
          >
            <MapIcon className="w-5 h-5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.mode === 'solo' ? '暂停游戏' : '退出房间'}
            title={hud.mode === 'solo' ? '暂停 [P]' : '退出比赛'}
            onClick={(e) => {
              e.currentTarget.blur();
              onPauseOrExit();
            }}
            className="w-10 h-10 rounded-xl border-2 border-[#25384a] bg-[#fff9ef] hover:bg-[#ffefd4] text-[#25384a] flex items-center justify-center shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer"
          >
            {hud.mode === 'solo' ? <Pause className="w-5 h-5" /> : <LogOut className="w-5 h-5" />}
          </button>
        </div>

        {showMiniMap && (
          <TrajectoryMiniMap
            playerPos={hud.playerPos}
            trail={hud.trail}
            rivals={hud.rivals}
            trackSeed={hud.trackSeed}
            trackTheme={hud.trackTheme}
            mode={hud.mode}
            raceGoal={hud.raceGoal}
            playerColor={playerColor}
            expanded={miniMapExpanded}
            onToggleExpand={onToggleMiniMapExpand}
          />
        )}
      </div>

      {/* CENTER TRANSIENT CALLOUTS: Level Up / Golden! / Smooth! / Slam! / Fish Frenzy! Combo */}
      {hud.phase === 'playing' && hud.calloutBanner?.visible ? (
        <div className="fixed top-[19%] left-1/2 -translate-x-1/2 text-center pointer-events-none" data-testid="callout-banner">
          <div
            className="text-4xl sm:text-5xl font-black tracking-wide pelicycle-outline-lg"
            style={{
              color:
                hud.calloutBanner.kind === 'golden'
                  ? '#ffe45e'
                  : hud.calloutBanner.kind === 'skill'
                    ? '#7ef2ff'
                    : hud.calloutBanner.kind === 'weather'
                      ? '#a5f3fc'
                      : hud.calloutBanner.kind === 'slam'
                        ? '#ff9d8a'
                        : '#ffe8c2',
            }}
          >
            {hud.calloutBanner.title}
          </div>
          <div className="mt-1 text-base sm:text-lg font-extrabold text-white pelicycle-outline-sm">
            {hud.calloutBanner.subtitle}
          </div>
        </div>
      ) : hud.levelBanner?.visible && hud.phase === 'playing' ? (
        <div className="fixed top-[19%] left-1/2 -translate-x-1/2 text-center pointer-events-none">
          <div
            className="text-4xl sm:text-5xl font-black tracking-wide pelicycle-outline-lg"
            style={{ color: '#ffe5c4' }}
          >
            第 {hud.levelBanner.level} 关!
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold text-white pelicycle-outline-sm">
            {hud.levelBanner.subtitle}
          </div>
        </div>
      ) : hud.combo >= 3 && hud.phase === 'playing' ? (
        <div className="fixed top-[15%] left-1/2 -translate-x-1/2 text-center pointer-events-none" data-testid="fish-frenzy-combo">
          <div
            className="text-3xl sm:text-4xl font-black font-hud-num tracking-tight pelicycle-outline-lg leading-none"
            style={{ color: hud.combo >= 15 ? '#ffe359' : '#fff2cf' }}
          >
            ×{hud.combo}
          </div>
          <div className="mt-0.5 text-sm sm:text-base font-extrabold text-white pelicycle-outline-sm leading-none">
            连吃狂潮! Fish frenzy!
          </div>
        </div>
      ) : null}

      {/* MULTIPLAYER COUNTDOWN BANNER */}
      {hud.phase === 'countdown' && (
        <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none">
          <div
            className="text-7xl sm:text-8xl font-black text-[#ffe6a7] pelicycle-outline-lg font-hud-num"
            data-testid="countdown-number"
          >
            {hud.countdownValue > 0 ? hud.countdownValue : '出发!'}
          </div>
          <p className="mt-2 text-lg font-bold text-white pelicycle-outline-sm">
            全员同一海岸木栈道 · 目标 {hud.raceGoal} m
          </p>
        </div>
      )}

      {/* BOTTOM-RIGHT TOUCH-FRIENDLY SKILL + JUMP BUTTONS (WeChat mini-game thumb ergonomics) */}
      {hud.phase === 'playing' && (
        <div className="fixed bottom-5 right-5 pointer-events-auto flex items-end gap-3">
          {/* Active Bike Skill Button (Nitro / Takeoff / Magnet / Shield) */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="skill-button"
            data-skill={bikePreset.skillKind}
            data-ready={skillReady ? 'true' : 'false'}
            aria-label={`${bikePreset.skillNameZh} ${hud.skillActive ? '激活中' : `${hud.skillCharge}%`}`}
            title={`${bikePreset.skillNameZh} [Shift / E]`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onSkillTap();
            }}
            onClick={(e) => {
              e.currentTarget.blur();
            }}
            className={`relative w-16 h-16 sm:w-[62px] sm:h-[62px] rounded-full border-[3px] border-[#25384a] overflow-hidden flex flex-col items-center justify-center shadow-[0_4px_0_#25384a] transition-transform cursor-pointer ${
              hud.skillActive || skillReady ? 'active:scale-95 ring-2 ring-[#ffe88a]' : 'opacity-90'
            }`}
            style={{ backgroundColor: '#1e3244' }}
          >
            {/* Vertical charge / active duration fill */}
            <div
              className="absolute inset-x-0 bottom-0 transition-all duration-100"
              style={{
                height: `${Math.max(0, Math.min(100, hud.skillProgress))}%`,
                backgroundColor: hud.skillActive ? '#fbbf24' : bikePreset.accentHex,
                opacity: skillReady || hud.skillActive ? 0.96 : 0.65,
              }}
            />
            <div className="relative z-10 flex flex-col items-center justify-center text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">
              <BikeSkillIcon kind={bikePreset.skillKind} className="w-5 h-5 -mb-0.5" />
              <span className="text-[11px] font-black leading-none mt-0.5">{bikePreset.skillShortZh}</span>
              <span className="text-[9px] font-bold font-hud-num leading-none mt-0.5">
                {hud.skillActive ? '生效中' : skillReady ? 'Shift' : `${hud.skillCharge}%`}
              </span>
            </div>
          </button>

          {/* Primary Jump Button */}
          <button
            type="button"
            tabIndex={-1}
            aria-label="跳跃"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJumpTap();
            }}
            onClick={(e) => {
              e.currentTarget.blur();
            }}
            className="w-16 h-16 sm:w-14 sm:h-14 rounded-full border-[3px] border-[#25384a] bg-[#f46b55]/95 hover:bg-[#e65b45] active:scale-95 text-white flex flex-col items-center justify-center shadow-[0_4px_0_#25384a] cursor-pointer"
          >
            <ArrowUp className="w-5 h-5 -mb-0.5" />
            <span className="text-[11px] font-extrabold leading-none">跳跃</span>
          </button>
        </div>
      )}
    </div>
  );
};
