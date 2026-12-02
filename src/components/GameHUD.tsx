import React, { useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Pause,
  Map as MapIcon,
  LogOut,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Sun,
  CloudRain,
  Sunset,
  Eye,
  Crosshair,
  Camera,
} from 'lucide-react';
import type { HeatmapBucketTuple } from '../game/heatmap';
import { getBikePreset } from '../game/bikes';
import { getCameraPreset } from '../game/camera';
import {
  buildSpectatorRoster,
  cycleSpectatorTarget,
  resolveSpectatorTarget,
} from '../game/spectator';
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
  showHeatmap: boolean;
  heatmapBuckets: HeatmapBucketTuple[];
  playerColor: string;
  onToggleMute: () => void;
  onToggleMiniMap: () => void;
  onToggleMiniMapExpand: () => void;
  onToggleHeatmap: () => void;
  onCycleWeather: () => void;
  onCycleCamera: () => void;
  onPauseOrExit: () => void;
  onSteerChange: (dir: 'left' | 'right', active: boolean) => void;
  onJumpChange: (active: boolean) => void;
  onSkillTap: () => void;
  onSelectSpectateTarget?: (playerId: string) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  showMiniMap,
  miniMapExpanded,
  showHeatmap,
  heatmapBuckets,
  playerColor,
  onToggleMute,
  onToggleMiniMap,
  onToggleMiniMapExpand,
  onToggleHeatmap,
  onCycleWeather,
  onCycleCamera,
  onPauseOrExit,
  onSteerChange,
  onJumpChange,
  onSkillTap,
  onSelectSpectateTarget,
}) => {
  const [steerLeftPressed, setSteerLeftPressed] = useState(false);
  const [steerRightPressed, setSteerRightPressed] = useState(false);

  const isCriticalStamina =
    !hud.spectating && hud.stamina <= 25 && hud.phase === 'playing' && !hud.goldenActive;
  const activeToastHat = hud.activeAchievementToast?.hatReward
    ? PELICAN_HATS.find((h) => h.id === hud.activeAchievementToast?.hatReward)
    : null;
  const activeToastAccessory = hud.activeAchievementToast?.accessoryReward
    ? PELICAN_ACCESSORIES.find((a) => a.id === hud.activeAchievementToast?.accessoryReward)
    : null;
  const bikePreset = getBikePreset(hud.bikeType);
  const trackPreset = getTrackTheme(hud.trackTheme);
  const cameraPreset = getCameraPreset(hud.cameraMode);
  const skillReady = hud.skillCharge >= 100 && !hud.skillActive;

  const spectatorRoster = useMemo(
    () => (hud.spectating ? buildSpectatorRoster(hud.rivals, hud.raceGoal) : []),
    [hud.spectating, hud.rivals, hud.raceGoal]
  );
  const lockedSpectateTarget = useMemo(
    () =>
      hud.spectating ? resolveSpectatorTarget(spectatorRoster, hud.spectateTargetId) : null,
    [hud.spectating, spectatorRoster, hud.spectateTargetId]
  );

  const handleSteerDown = (dir: 'left' | 'right') => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
    if (dir === 'left') setSteerLeftPressed(true);
    else setSteerRightPressed(true);
    onSteerChange(dir, true);
  };

  const handleSteerUp = (dir: 'left' | 'right') => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (dir === 'left') setSteerLeftPressed(false);
    else setSteerRightPressed(false);
    onSteerChange(dir, false);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
      {/* Golden! Fever warm golden screen-edge glow */}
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
        hud.rivals.map((r) => {
          const isLocked = Boolean(hud.spectating && lockedSpectateTarget?.id === r.id);
          return r.screenPos?.visible ? (
            <div
              key={r.id}
              className="fixed pointer-events-none -translate-x-1/2 -translate-y-full"
              style={{
                left: `${r.screenPos.x}px`,
                top: `${r.screenPos.y}px`,
              }}
            >
              <div
                className={`px-2 py-0.5 rounded-lg border-2 text-[11px] font-bold text-white whitespace-nowrap shadow-sm ${
                  isLocked ? 'border-[#ffe484] ring-2 ring-[#ffe484]/70 scale-105' : 'border-[#25384a]'
                } ${r.alive && !r.dnf ? '' : 'opacity-75'}`}
                style={{ backgroundColor: r.alive && !r.dnf ? r.color : '#64748b' }}
              >
                {isLocked ? '◎ ' : ''}
                {r.name} · {r.alive && !r.dnf ? `${Math.round(r.z)}m` : 'DNF'}
              </div>
            </div>
          ) : null;
        })}

      {/* TOP-LEFT HUD CLUSTER (Mobile-safe compact width so it never overlaps Top-Right controls) */}
      <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 sm:top-5 sm:left-5 flex flex-col gap-1.5 max-w-[62vw] sm:max-w-none">
        {hud.spectating ? (
          <>
            {/* Spectator Mode Status Header */}
            <div
              className="flex flex-col gap-0.5"
              data-testid="spectator-header"
            >
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border-2 border-[#25384a] bg-[#0f4c5c] text-[#ffe484] text-[11px] sm:text-xs font-black tracking-wide shadow-[0_2px_0_rgba(24,42,58,0.4)]">
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  观战模式
                </span>
                {lockedSpectateTarget && (
                  <span
                    className="text-xs sm:text-base font-extrabold text-white pelicycle-outline-sm font-hud-num truncate"
                    data-testid="spectator-locked-summary"
                  >
                    第 {lockedSpectateTarget.rank}/{lockedSpectateTarget.totalRacers} 名 ·{' '}
                    {lockedSpectateTarget.name}
                  </span>
                )}
              </div>
              {lockedSpectateTarget && (
                <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-[#e2f8ff] pelicycle-outline-sm font-hud-num">
                  <span>
                    {Math.round(lockedSpectateTarget.z)}m / {hud.raceGoal}m (
                    {lockedSpectateTarget.progressPct}%)
                  </span>
                  <span>{lockedSpectateTarget.speedKmh} km/h</span>
                </div>
              )}
            </div>

            {/* Interactive Spectator Player List (click any racer to lock camera & trajectory) */}
            <div
              className="pointer-events-auto mt-1 w-[212px] sm:w-[244px] rounded-2xl border-2 border-[#25384a] overflow-hidden shadow-[0_4px_0_rgba(24,42,58,0.38)]"
              style={{ backgroundColor: 'rgba(13, 62, 79, 0.88)' }}
              data-testid="spectator-player-list"
              aria-label="观战选手列表"
            >
              <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/15">
                <span className="text-[11px] font-extrabold text-[#e8fbff] tracking-wide">
                  选手列表 ({spectatorRoster.length})
                </span>
                <span className="text-[10px] font-bold text-[#a9e4f5]">点击锁定轨迹</span>
              </div>

              <div className="max-h-[42vh] overflow-y-auto p-1.5 flex flex-col gap-1">
                {spectatorRoster.map((entry) => {
                  const isLocked = lockedSpectateTarget?.id === entry.id;
                  const rankColor =
                    entry.rank === 1
                      ? 'text-[#ffe484]'
                      : entry.rank === 2
                        ? 'text-[#e2eef5]'
                        : entry.rank === 3
                          ? 'text-[#f8b982]'
                          : 'text-[#9bd4e6]';
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      tabIndex={-1}
                      data-testid={`spectator-player-${entry.id}`}
                      data-player-name={entry.name}
                      data-player-rank={entry.rank}
                      aria-pressed={isLocked}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectSpectateTarget?.(entry.id);
                      }}
                      className={`w-full text-left px-2 py-1.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${
                        isLocked
                          ? 'bg-[#1a7a93] border-[#ffe484] text-white shadow-[0_2px_0_rgba(12,35,48,0.45)]'
                          : 'bg-black/20 border-white/10 text-[#def6ff] hover:bg-white/12 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-5 text-[11px] font-black font-hud-num shrink-0 ${rankColor}`}
                        >
                          #{entry.rank}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/90 shrink-0"
                          style={{ backgroundColor: entry.color }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] sm:text-xs font-extrabold truncate">
                              {entry.name}
                            </span>
                            {isLocked && (
                              <Crosshair className="w-3 h-3 text-[#ffe484] shrink-0" />
                            )}
                          </div>
                          <div className="text-[9.5px] font-bold font-hud-num text-[#b8e7f5] leading-tight">
                            {Math.round(entry.z)}m · {entry.progressPct}%
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-hud-num">
                        {entry.finished ? (
                          <span className="text-[10px] font-black text-[#86efac]">完赛</span>
                        ) : entry.dnf ? (
                          <span className="text-[10px] font-black text-[#fca5a5]">DNF</span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#e6f9ff]">
                            {entry.speedKmh} km/h
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <>
        {/* Row 1: Fish Count + Pelican Stamina Bar */}
        <div className="flex items-center gap-2 sm:gap-3.5">
          <div className="flex items-center gap-1 sm:gap-1.5" aria-label={`收集小鱼 ${hud.fish} 条`}>
            <FishSvgIcon className="w-6 h-5 sm:w-8 sm:h-7 shrink-0" />
            <span
              className="font-hud-num text-xl sm:text-3xl font-extrabold text-white pelicycle-outline leading-none"
              data-testid="hud-fish"
            >
              {hud.fish}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5" aria-label={`体力 ${hud.stamina}%`}>
            <PelicanSvgIcon className="w-5 h-5 sm:w-7 sm:h-7 shrink-0" />
            <div className="relative w-20 sm:w-40 h-3.5 sm:h-[18px] rounded-full border-[2.5px] border-[#25384a] bg-[#2a3b4c]/75 overflow-hidden shadow-[0_2px_0_rgba(25,42,58,0.35)]">
              <div
                className="absolute inset-y-0 left-0 bg-[#ffd5a8] transition-all duration-150"
                style={{ width: `${Math.max(0, Math.min(100, hud.delayedStamina))}%` }}
              />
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
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <span
              className="text-xs sm:text-base font-extrabold text-white pelicycle-outline-sm leading-none whitespace-nowrap"
              data-testid="hud-level"
            >
              第 {hud.level} 关 · {trackPreset.nameZh}
            </span>
            <div className="flex items-center gap-0.5 sm:gap-1" aria-label={`关卡进度 ${hud.progressDots}/5`}>
              {[0, 1, 2, 3, 4].map((dotIdx) => {
                const filled = dotIdx < hud.progressDots;
                return (
                  <span
                    key={dotIdx}
                    className={`inline-block w-2 h-2 sm:w-3 sm:h-3 rounded-full border-[1.5px] sm:border-[2px] border-[#25384a] ${
                      filled ? 'bg-[#ffe89e]' : 'bg-[#ffffff]/80'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-xs sm:text-base font-extrabold text-[#ffe89e] pelicycle-outline-sm leading-none font-hud-num"
              data-testid="hud-rank"
            >
              第 {hud.rank} / {hud.totalRacers} 名
            </span>
            {hud.dnf ? (
              <span
                className="px-2 py-0.5 rounded-md border-2 border-[#25384a] bg-[#e5483b] text-white text-[10px] sm:text-xs font-black tracking-wide leading-none shadow-sm"
                data-testid="hud-dnf-badge"
              >
                DNF · 未完赛
              </span>
            ) : (
              <>
                <span className="text-[11px] sm:text-sm font-bold text-white pelicycle-outline-sm font-hud-num">
                  剩余 {Math.max(0, hud.raceGoal - hud.distance)} m
                </span>
                {hud.offTrackRecoveries > 0 && (
                  <span
                    className="px-1.5 py-0.5 rounded-md border border-[#25384a] bg-[#fff3d1] text-[#b45309] text-[10px] font-black leading-none"
                    data-testid="hud-recovery-count"
                  >
                    赛道恢复 {Math.max(0, hud.maxOffTrackRecoveries - hud.offTrackRecoveries)}/{hud.maxOffTrackRecoveries}
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {/* Row 3: Distance + Best + Gap counter + live status */}
        <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] sm:text-sm font-bold text-white pelicycle-outline-sm font-hud-num leading-none">
          <span data-testid="hud-distance">{hud.distance} m</span>
          {hud.mode === 'solo' && (
            <span className="text-[#dff6ff]">最高 {hud.bestDistance > 0 ? `${hud.bestDistance} m` : '—'}</span>
          )}
          {hud.gapsCleared > 0 && <span className="text-[#ffd2b0]">空档 {hud.gapsCleared}</span>}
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

        {/* Row 4: Golden! Fever Gauge */}
        {(hud.goldenActive || hud.goldenProgress >= 18) && hud.phase === 'playing' && (
          <div className="mt-0.5 flex items-center gap-1.5" data-testid="golden-bar">
            <div className="relative flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full border-2 sm:border-[2.5px] border-[#25384a] bg-[#fff5d4] shadow-[0_3px_0_rgba(25,42,58,0.35)]">
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#d9870c] shrink-0" />
              <span className="text-[10px] sm:text-[11px] font-black text-[#7d4905] leading-none whitespace-nowrap">
                {hud.goldenActive ? 'golden · 无敌' : 'golden'}
              </span>
              <div className="w-12 sm:w-20 h-2 sm:h-2.5 rounded-full bg-[#e6d19a] border border-[#25384a]/40 overflow-hidden">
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
          </>
        )}
      </div>

      {/* MULTIPLAYER OFF-TRACK RECOVERY / FORCED DNF HUD STATUS BANNER */}
      {hud.mode === 'multiplayer' && hud.dnf && (
        <div
          className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-3 w-full max-w-[92vw] sm:max-w-[420px] flex justify-center"
          role="status"
          aria-live="assertive"
          data-testid="hud-dnf-banner"
        >
          <div className="flex items-center gap-2.5 px-4 py-2 rounded-2xl border-[3px] border-[#25384a] bg-[#e5483b] text-white shadow-[0_5px_0_rgba(24,42,58,0.45)]">
            <span className="px-2 py-0.5 rounded-lg bg-[#25384a] text-[#ffe89e] text-xs font-black tracking-wider">
              DNF
            </span>
            <span className="text-xs sm:text-sm font-extrabold leading-tight">
              {hud.failReason === 'dnf'
                ? '脱离轨道超时 · 比赛已强制结束 (未完赛)'
                : '本场竞技已淘汰 · 未完赛 (DNF)'}
            </span>
          </div>
        </div>
      )}

      {hud.mode === 'multiplayer' && hud.phase === 'playing' && hud.isOffTrack && !hud.dnf && (
        <div
          className="fixed top-14 sm:top-5 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-[90vw] sm:max-w-[360px] flex justify-center"
          role="status"
          aria-live="polite"
          data-testid="hud-offtrack-warning"
        >
          {(() => {
            const exhausted = hud.offTrackRecoveries >= hud.maxOffTrackRecoveries;
            const limit = Math.max(0.2, hud.offTrackDnfLimit);
            const remaining = Math.max(0, limit - hud.offTrackTimer);
            const pct = Math.min(100, Math.round((hud.offTrackTimer / limit) * 100));
            return (
              <div
                className={`w-full px-3.5 py-2 rounded-2xl border-[3px] border-[#25384a] shadow-[0_4px_0_rgba(24,42,58,0.4)] ${
                  exhausted ? 'bg-[#ffe8e6] text-[#9b1c1c]' : 'bg-[#fff7dc] text-[#7c4308]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-black">
                  <span>
                    {exhausted
                      ? '脱离赛道警告 · 即将判 DNF'
                      : '偏离赛道 · 即将重置回最近赛道点'}
                  </span>
                  <span className="font-hud-num shrink-0">{remaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-full bg-black/15 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-75"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: exhausted ? '#e5483b' : '#f59e0b',
                    }}
                  />
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* LIVE ACHIEVEMENT & NEW HAT UNLOCKED TOAST */}
      {hud.activeAchievementToast && (
        <div
          className="fixed top-14 sm:top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-[92vw] sm:max-w-[400px] flex justify-center"
          role="status"
          aria-live="polite"
          data-testid="achievement-toast"
        >
          <div className="flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl border-[3px] border-[#25384a] bg-[#fffdf7] text-[#25384a] shadow-[0_6px_0_rgba(25,42,58,0.42)] -rotate-1">
            <div
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border-2 border-[#25384a] flex items-center justify-center shrink-0 text-white"
              style={{ backgroundColor: hud.activeAchievementToast.accentHex }}
            >
              <AchievementBadgeIcon kind={hud.activeAchievementToast.icon} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-black tracking-wide uppercase text-[#e65a44] leading-none">
                {hud.activeAchievementToast.source === 'daily_quest'
                  ? '每日任务达成 · DAILY QUEST!'
                  : activeToastHat
                    ? '解锁新帽子 · NEW HAT!'
                    : activeToastAccessory
                      ? '解锁新配饰 · NEW GEAR!'
                      : '成就解锁 · ACHIEVEMENT'}
              </div>
              <div className="mt-0.5 text-xs sm:text-base font-black text-[#25384a] leading-tight truncate">
                {hud.activeAchievementToast.titleZh} · {hud.activeAchievementToast.title}
              </div>
              <div className="text-[10px] sm:text-[11px] font-bold text-[#4e6a7c] leading-snug truncate">
                {hud.activeAchievementToast.source === 'daily_quest'
                  ? activeToastHat
                    ? `可领取限定帽饰：${activeToastHat.nameZh}`
                    : activeToastAccessory
                      ? `可领取限定配饰：${activeToastAccessory.nameZh}`
                      : hud.activeAchievementToast.description
                  : activeToastHat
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
      <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-3 sm:top-5 sm:right-5 flex flex-col items-end gap-1.5 sm:gap-2">
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            data-testid="camera-toggle"
            data-camera-mode={hud.cameraMode}
            aria-label={`切换人物视角：当前${cameraPreset.nameZh}`}
            title={`人物视角：${cameraPreset.nameZh} [C]`}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            className={`h-8 sm:h-10 px-2 sm:px-2.5 rounded-xl border-2 border-[#25384a] flex items-center gap-1 shadow-[0_2px_0_rgba(24,42,58,0.35)] sm:shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer whitespace-nowrap transition-colors ${
              hud.cameraMode === 'chase'
                ? 'bg-[#fff9ef] hover:bg-[#ffefd4] text-[#25384a]'
                : 'bg-[#0f4c5c] hover:bg-[#0c3f4d] text-[#ffe484]'
            }`}
          >
            <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="text-[10.5px] sm:text-xs font-extrabold leading-none">
              {cameraPreset.shortZh}
            </span>
          </button>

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
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl border-2 border-[#25384a] flex items-center justify-center shadow-[0_2px_0_rgba(24,42,58,0.35)] sm:shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer ${
              hud.weather === 'rainy'
                ? 'bg-[#6488a3] text-white hover:bg-[#557891]'
                : hud.weather === 'sunset'
                  ? 'bg-[#f48c55] text-white hover:bg-[#e57c45]'
                  : 'bg-[#fff9ef] text-[#e08b16] hover:bg-[#ffefd4]'
            }`}
          >
            {hud.weather === 'rainy' ? (
              <CloudRain className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : hud.weather === 'sunset' ? (
              <Sunset className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : (
              <Sun className="w-4 h-4 sm:w-5 sm:h-5" />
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
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl border-2 border-[#25384a] bg-[#fff9ef] hover:bg-[#ffefd4] text-[#25384a] flex items-center justify-center shadow-[0_2px_0_rgba(24,42,58,0.35)] sm:shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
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
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl border-2 border-[#25384a] flex items-center justify-center shadow-[0_2px_0_rgba(24,42,58,0.35)] sm:shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer ${
              showMiniMap
                ? 'bg-[#21a8bd] text-white hover:bg-[#1a93a6]'
                : 'bg-[#fff9ef] text-[#25384a] hover:bg-[#ffefd4]'
            }`}
          >
            <MapIcon className="w-4 h-4 sm:w-5 sm:h-5" />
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
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl border-2 border-[#25384a] bg-[#fff9ef] hover:bg-[#ffefd4] text-[#25384a] flex items-center justify-center shadow-[0_2px_0_rgba(24,42,58,0.35)] sm:shadow-[0_3px_0_rgba(24,42,58,0.35)] cursor-pointer"
          >
            {hud.mode === 'solo' ? (
              <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : (
              <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>
        </div>

        {showMiniMap && (
          <div className="origin-top-right scale-[0.78] sm:scale-100">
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
              showHeatmap={showHeatmap}
              heatmapBuckets={heatmapBuckets}
              spectating={hud.spectating}
              lockedRacer={lockedSpectateTarget}
              onToggleExpand={onToggleMiniMapExpand}
              onToggleHeatmap={onToggleHeatmap}
            />
          </div>
        )}
      </div>

      {/* CENTER TRANSIENT CALLOUTS */}
      {hud.phase === 'playing' && hud.calloutBanner?.visible ? (
        <div
          className="fixed top-[23%] sm:top-[19%] left-1/2 -translate-x-1/2 text-center pointer-events-none px-4 w-full"
          data-testid="callout-banner"
        >
          <div
            className="text-3xl sm:text-5xl font-black tracking-wide pelicycle-outline-lg"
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
          <div className="mt-1 text-sm sm:text-lg font-extrabold text-white pelicycle-outline-sm">
            {hud.calloutBanner.subtitle}
          </div>
        </div>
      ) : hud.levelBanner?.visible && hud.phase === 'playing' ? (
        <div className="fixed top-[23%] sm:top-[19%] left-1/2 -translate-x-1/2 text-center pointer-events-none px-4 w-full">
          <div
            className="text-3xl sm:text-5xl font-black tracking-wide pelicycle-outline-lg"
            style={{ color: '#ffe5c4' }}
          >
            第 {hud.levelBanner.level} 关!
          </div>
          <div className="mt-1 text-sm sm:text-lg font-bold text-white pelicycle-outline-sm">
            {hud.levelBanner.subtitle}
          </div>
        </div>
      ) : hud.combo >= 3 && hud.phase === 'playing' ? (
        <div
          className="fixed top-[18%] sm:top-[15%] left-1/2 -translate-x-1/2 text-center pointer-events-none"
          data-testid="fish-frenzy-combo"
        >
          <div
            className="text-2xl sm:text-4xl font-black font-hud-num tracking-tight pelicycle-outline-lg leading-none"
            style={{ color: hud.combo >= 15 ? '#ffe359' : '#fff2cf' }}
          >
            ×{hud.combo}
          </div>
          <div className="mt-0.5 text-xs sm:text-base font-extrabold text-white pelicycle-outline-sm leading-none">
            连吃狂潮! Fish frenzy!
          </div>
        </div>
      ) : null}

      {/* MULTIPLAYER COUNTDOWN BANNER */}
      {hud.phase === 'countdown' && (
        <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none px-4">
          <div
            className="text-6xl sm:text-8xl font-black text-[#ffe6a7] pelicycle-outline-lg font-hud-num"
            data-testid="countdown-number"
          >
            {hud.countdownValue > 0 ? hud.countdownValue : '出发!'}
          </div>
          <p className="mt-2 text-sm sm:text-lg font-bold text-white pelicycle-outline-sm text-center">
            全员同一海岸木栈道 · 目标 {hud.raceGoal} m
          </p>
        </div>
      )}

      {/* SPECTATOR MODE BOTTOM PERSPECTIVE SWITCHER STRIP */}
      {hud.spectating && (hud.phase === 'playing' || hud.phase === 'countdown') && (
        <div
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-2xl border-2 border-[#25384a] shadow-[0_4px_0_rgba(24,42,58,0.4)] max-w-[94vw]"
          style={{ backgroundColor: 'rgba(13, 62, 79, 0.92)' }}
          data-testid="spectator-control-bar"
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="spectate-prev-button"
            aria-label="切换上一位选手"
            onClick={(e) => {
              e.currentTarget.blur();
              const nextId = cycleSpectatorTarget(spectatorRoster, lockedSpectateTarget?.id, -1);
              if (nextId) onSelectSpectateTarget?.(nextId);
            }}
            className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            上一位
          </button>

          {lockedSpectateTarget && (
            <div className="px-2 text-center min-w-0">
              <div className="text-[11px] sm:text-xs font-black text-[#ffe484] truncate max-w-[140px] sm:max-w-[200px]">
                #{lockedSpectateTarget.rank} {lockedSpectateTarget.name}
              </div>
              <div className="text-[10px] font-bold text-[#c6f1ff] font-hud-num whitespace-nowrap">
                {Math.round(lockedSpectateTarget.z)}m / {hud.raceGoal}m
              </div>
            </div>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-testid="spectate-next-button"
            aria-label="切换下一位选手"
            onClick={(e) => {
              e.currentTarget.blur();
              const nextId = cycleSpectatorTarget(spectatorRoster, lockedSpectateTarget?.id, 1);
              if (nextId) onSelectSpectateTarget?.(nextId);
            }}
            className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            下一位
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="spectate-exit-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onPauseOrExit();
            }}
            className="px-2.5 py-1.5 rounded-xl border border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            退出观战
          </button>
        </div>
      )}

      {/* BOTTOM-LEFT TOUCH STEERING PAD (Left / Right thumb controls for mobile & touch devices) */}
      {hud.phase === 'playing' && !hud.spectating && (
        <div
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-3.5 sm:bottom-5 sm:left-5 pointer-events-auto flex items-center gap-2.5 sm:gap-3 touch-none"
          data-testid="mobile-steer-pad"
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="steer-left-button"
            aria-label="向左转向"
            title="左转 [A / ←]"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleSteerDown('left')}
            onPointerUp={handleSteerUp('left')}
            onPointerCancel={handleSteerUp('left')}
            onLostPointerCapture={handleSteerUp('left')}
            onClick={(e) => e.currentTarget.blur()}
            className={`w-[62px] h-[62px] sm:w-14 sm:h-14 rounded-2xl border-[3px] border-[#25384a] flex flex-col items-center justify-center shadow-[0_4px_0_#25384a] transition-transform cursor-pointer select-none touch-none ${
              steerLeftPressed
                ? 'scale-95 translate-y-0.5 bg-[#21a8bd] text-white'
                : 'bg-[#fff9ef]/95 hover:bg-[#ffefd4] text-[#25384a]'
            }`}
          >
            <ChevronLeft className="w-7 h-7 sm:w-6 sm:h-6 -mb-1 stroke-[2.8]" />
            <span className="text-[10px] font-black leading-none">左转</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="steer-right-button"
            aria-label="向右转向"
            title="右转 [D / →]"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleSteerDown('right')}
            onPointerUp={handleSteerUp('right')}
            onPointerCancel={handleSteerUp('right')}
            onLostPointerCapture={handleSteerUp('right')}
            onClick={(e) => e.currentTarget.blur()}
            className={`w-[62px] h-[62px] sm:w-14 sm:h-14 rounded-2xl border-[3px] border-[#25384a] flex flex-col items-center justify-center shadow-[0_4px_0_#25384a] transition-transform cursor-pointer select-none touch-none ${
              steerRightPressed
                ? 'scale-95 translate-y-0.5 bg-[#21a8bd] text-white'
                : 'bg-[#fff9ef]/95 hover:bg-[#ffefd4] text-[#25384a]'
            }`}
          >
            <ChevronRight className="w-7 h-7 sm:w-6 sm:h-6 -mb-1 stroke-[2.8]" />
            <span className="text-[10px] font-black leading-none">右转</span>
          </button>
        </div>
      )}

      {/* BOTTOM-RIGHT TOUCH-FRIENDLY SKILL + JUMP BUTTONS */}
      {hud.phase === 'playing' && !hud.spectating && (
        <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-3.5 sm:bottom-5 sm:right-5 pointer-events-auto flex items-end gap-2.5 sm:gap-3 touch-none">
          {/* Active Bike Skill Button (Nitro / Takeoff / Magnet / Shield) */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="skill-button"
            data-skill={bikePreset.skillKind}
            data-ready={skillReady ? 'true' : 'false'}
            aria-label={`${bikePreset.skillNameZh} ${hud.skillActive ? '激活中' : `${hud.skillCharge}%`}`}
            title={`${bikePreset.skillNameZh} [Shift / E]`}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onSkillTap();
            }}
            onClick={(e) => {
              e.currentTarget.blur();
            }}
            className={`relative w-[62px] h-[62px] sm:w-[62px] sm:h-[62px] rounded-full border-[3px] border-[#25384a] overflow-hidden flex flex-col items-center justify-center shadow-[0_4px_0_#25384a] transition-transform cursor-pointer touch-none ${
              hud.skillActive || skillReady ? 'active:scale-95 ring-2 ring-[#ffe88a]' : 'opacity-90'
            }`}
            style={{ backgroundColor: '#1e3244' }}
          >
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
                {hud.skillActive ? '生效中' : skillReady ? '就绪' : `${hud.skillCharge}%`}
              </span>
            </div>
          </button>

          {/* Primary Jump Button (hold-sensitive for higher hops & Aero glide) */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="jump-button"
            aria-label="跳跃"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
              onJumpChange(true);
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onJumpChange(false);
            }}
            onPointerCancel={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onJumpChange(false);
            }}
            onLostPointerCapture={() => onJumpChange(false)}
            onClick={(e) => {
              e.currentTarget.blur();
            }}
            className="w-[62px] h-[62px] sm:w-14 sm:h-14 rounded-full border-[3px] border-[#25384a] bg-[#f46b55]/95 hover:bg-[#e65b45] active:scale-95 text-white flex flex-col items-center justify-center shadow-[0_4px_0_#25384a] cursor-pointer touch-none"
          >
            <ArrowUp className="w-5 h-5 -mb-0.5" />
            <span className="text-[11px] font-extrabold leading-none">跳跃</span>
          </button>
        </div>
      )}
    </div>
  );
};
