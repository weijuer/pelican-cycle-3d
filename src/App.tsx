import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { DailyQuestsModal } from './components/DailyQuestsModal';
import { GameHUD } from './components/GameHUD';
import { GameSettingsModal } from './components/GameSettingsModal';
import { GarageTrackModal } from './components/GarageTrackModal';
import { MatchReplayModal } from './components/MatchReplayModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PelicanLoadingScreen } from './components/PelicanLoadingScreen';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import {
  ACHIEVEMENTS,
  loadAchievementState,
} from './game/achievements';
import { isValidCameraMode, loadCameraMode } from './game/camera';
import {
  getDailyQuestSummary,
  loadDailyQuestState,
  mergeUnlockedAccessories,
  mergeUnlockedHats,
} from './game/dailyQuests';
import { parseStoredMutePreference, SOUND_MUTE_STORAGE_KEY } from './game/dynamicSfx';
import type { HeatmapBucketTuple } from './game/heatmap';
import type { RaceReplayRecording } from './game/replay';
import {
  buildSpectatorRoster,
  cycleSpectatorTarget,
  resolveSpectatorTarget,
} from './game/spectator';
import { DEFAULT_RACE_GOAL, sortRaceRankings } from './game/trackMath';
import type { TrackThemeId } from './game/tracks';
import {
  BIKE_COLORS,
  type BikeColorPreset,
  type HudSnapshot,
  type RoomStatePayload,
  type RoomSummary,
} from './game/types';
import { MultiplayerClient } from './network/multiplayerClient';
import { PelicycleEngine } from './scene/PelicycleEngine';

const initialAchievements = loadAchievementState();
const initialDailyQuests = loadDailyQuestState();

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'solo',
  distance: 0,
  bestDistance: 0,
  fish: 0,
  stamina: 100,
  delayedStamina: 100,
  level: 1,
  progressDots: 0,
  speedKmh: 52,
  boostActive: false,
  goldenActive: false,
  goldenProgress: 0,
  combo: 0,
  maxCombo: 0,
  gapsCleared: 0,
  rampJumps: 0,
  raceGoal: DEFAULT_RACE_GOAL,
  rank: 1,
  totalRacers: 1,
  countdownValue: 3,
  levelBanner: null,
  calloutBanner: null,
  activeAchievementToast: null,
  achievementProgress: initialAchievements,
  dailyQuestState: initialDailyQuests,
  equippedHat: 'none',
  unlockedHats: mergeUnlockedHats(initialAchievements, initialDailyQuests),
  equippedAccessory: 'none',
  unlockedAccessories: mergeUnlockedAccessories(initialAchievements, initialDailyQuests),
  failReason: null,
  dnf: false,
  isOffTrack: false,
  offTrackTimer: 0,
  offTrackDnfLimit: 2.4,
  offTrackRecoveries: 0,
  maxOffTrackRecoveries: 2,
  finished: false,
  finishTime: null,
  elapsedTime: 0,
  maxSpeedKmh: 52,
  playerPos: { x: 0, z: 0, speed: 14.5 },
  trail: [],
  rivals: [],
  trackSeed: 202611,
  weather: 'sunny',
  suddenEvent: 'none',
  suddenEventWindDir: 1,
  suddenEventIntensity: 0,
  bikeType: 'cruiser',
  trackTheme: 'tropical',
  skillCharge: 65,
  skillActive: false,
  skillProgress: 65,
  nitroActive: false,
  staggerActive: false,
  slowActive: false,
  spectating: false,
  spectateTargetId: null,
  cameraMode: loadCameraMode(),
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PelicycleEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const prevRoomStatusRef = useRef<RoomStatePayload['status'] | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedColor, setSelectedColor] = useState<BikeColorPreset>(BIKE_COLORS[0]);
  const [nickname, setNickname] = useState<string>(() => {
    try {
      return localStorage.getItem('pelicycle_nickname') || `海滨鹈鹕${Math.floor(10 + Math.random() * 89)}`;
    } catch {
      return '海滨鹈鹕';
    }
  });
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return parseStoredMutePreference(localStorage.getItem(SOUND_MUTE_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [miniMapExpanded, setMiniMapExpanded] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [heatmapBucketsByTheme, setHeatmapBucketsByTheme] = useState<
    Partial<Record<TrackThemeId, HeatmapBucketTuple[]>>
  >({});
  const lastSoloSampleCountRef = useRef(0);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showDailyQuests, setShowDailyQuests] = useState(false);
  const [showGarage, setShowGarage] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [replayModalState, setReplayModalState] = useState<{
    recording: RaceReplayRecording;
    initialShowShare: boolean;
  } | null>(null);

  // Global Pelican Loading screen state (paints on frame 1 before WebGL/asset initialization)
  const [loadingVisible, setLoadingVisible] = useState(true);
  const [loadingFading, setLoadingFading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(14);
  const [loadingStage, setLoadingStage] = useState('正在准备海滨单车赛场…');

  // Multiplayer UI state
  const [mpConnected, setMpConnected] = useState(false);
  const [mpPlayerId, setMpPlayerId] = useState<string | null>(null);
  const [onlineCount, setOnlineCount] = useState(1);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<RoomStatePayload | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

  // Persist nickname cleanly
  const handleNicknameChange = useCallback((val: string) => {
    setNickname(val);
    try {
      localStorage.setItem('pelicycle_nickname', val);
    } catch {
      // Ignore
    }
  }, []);

  const handleSelectColor = useCallback((preset: BikeColorPreset) => {
    setSelectedColor(preset);
    engineRef.current?.setCustomization(preset.bikeHex, preset.trailHex);
  }, []);

  // Mount Three.js PelicycleEngine & WebSocket MultiplayerClient ONCE
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let cancelled = false;
    let initRafId = 0;
    let fadeTimerId = 0;
    let hideTimerId = 0;

    const params = new URLSearchParams(window.location.search);
    const holdLoadingPreview = params.get('loading') === '1';
    const isAutoStart = params.get('autostart') === '1';
    const bootStartedAt = performance.now();

    const mp = new MultiplayerClient({
      onConnectionChange: (connected, pid, online) => {
        setMpConnected(connected);
        setMpPlayerId(pid);
        setOnlineCount(online);
      },
      onRoomsList: (list, online) => {
        setRooms(list);
        setOnlineCount(online);
      },
      onError: (message) => {
        setMpError(message);
        window.setTimeout(() => {
          setMpError((prev) => (prev === message ? null : prev));
        }, 4000);
      },
      onRoomState: (room) => {
        setCurrentRoom(room);
        const eng = engineRef.current;
        if (!room || !eng) {
          prevRoomStatusRef.current = null;
          return;
        }

        const prevStatus = prevRoomStatusRef.current;
        prevRoomStatusRef.current = room.status;
        const pid = mp.getPlayerId();
        const me = room.players.find((p) => p.id === pid);
        const isSpec = mp.isSpectating();

        eng.setRivals(mp.getRivals());

        if (isSpec) {
          if (room.status === 'countdown' || room.status === 'racing') {
            eng.enterSpectatorMode(room.trackSeed, room.raceGoal, room.status, room.countdown);
          } else if (room.status === 'finished') {
            eng.finishMultiplayerRace();
          } else if (room.status === 'waiting') {
            eng.openLobby();
          }
          return;
        }

        if (room.status === 'countdown') {
          if (prevStatus !== 'countdown') {
            eng.enterMultiplayerCountdown(room.trackSeed, room.raceGoal, room.countdown, me?.x);
          } else {
            eng.updateMultiplayerCountdown(room.countdown);
          }
        } else if (room.status === 'racing' && prevStatus !== 'racing') {
          eng.startMultiplayerRace();
        } else if (room.status === 'finished' && prevStatus === 'racing') {
          eng.finishMultiplayerRace();
        } else if (room.status === 'waiting' && prevStatus === 'finished') {
          eng.openLobby();
        }
      },
      onRaceTick: (status, rivals) => {
        const eng = engineRef.current;
        if (!eng) return;
        eng.setRivals(rivals);
        if (mp.isSpectating() && status === 'racing' && eng.getPhase() === 'countdown') {
          eng.startMultiplayerRace();
        }
      },
      onHeatmapSnapshot: (theme, buckets) => {
        setHeatmapBucketsByTheme((prev) => ({
          ...prev,
          [theme]: buckets,
        }));
      },
    });
    mpClientRef.current = mp;
    mp.connect();

    // Defer synchronous WebGL / geometry boot by 1 animation frame so the Pelican Loading Screen
    // paints cleanly on screen first without flashing an empty canvas.
    initRafId = window.requestAnimationFrame(() => {
      if (cancelled) return;

      setLoadingProgress(32);
      setLoadingStage('正在唤醒 3D 海滨渲染引擎…');

      const engine = new PelicycleEngine(mountEl, {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onInitProgress: (pct, label) => {
          if (cancelled) return;
          if (!holdLoadingPreview) {
            setLoadingProgress(pct);
            setLoadingStage(label);
          }
        },
        onReady: () => {
          if (cancelled || holdLoadingPreview) {
            if (holdLoadingPreview) {
              setLoadingProgress(68);
              setLoadingStage('正在铺设阳光木栈道与海域…');
            }
            return;
          }
          const elapsed = performance.now() - bootStartedAt;
          const minDisplayMs = isAutoStart ? 60 : 420;
          const remaining = Math.max(0, minDisplayMs - elapsed);
          fadeTimerId = window.setTimeout(() => {
            if (cancelled) return;
            setLoadingFading(true);
            hideTimerId = window.setTimeout(() => {
              if (!cancelled) setLoadingVisible(false);
            }, 360);
          }, remaining);
        },
        onLocalRaceState: (payload, force) => {
          mp.emitRiderState(payload, Boolean(force));
        },
      });
      engineRef.current = engine;
      setMuted(engine.sound.isMuted());

      // Support ?autostart=1, ?weather=..., ?bike=..., and ?track=... query params
      const requestedBike = params.get('bike');
      if (
        requestedBike === 'cruiser' ||
        requestedBike === 'nitro' ||
        requestedBike === 'aero' ||
        requestedBike === 'offroad'
      ) {
        engine.setBikeType(requestedBike);
      }
      const requestedTrack = params.get('track');
      if (
        requestedTrack === 'tropical' ||
        requestedTrack === 'volcano' ||
        requestedTrack === 'sakura' ||
        requestedTrack === 'glacier'
      ) {
        engine.setTrackTheme(requestedTrack);
      }
      const requestedWeather = params.get('weather');
      if (requestedWeather === 'sunny' || requestedWeather === 'rainy' || requestedWeather === 'sunset') {
        engine.setWeather(requestedWeather, true);
      }
      const requestedCamera = params.get('camera');
      if (isValidCameraMode(requestedCamera)) {
        engine.setCameraMode(requestedCamera);
      }
      if (isAutoStart) {
        engine.startSoloRide();
      }
      if (params.get('skillready') === '1') {
        engine.setSkillCharge(100);
      }
      const requestedEvent = params.get('event');
      if (requestedEvent === 'gale' || requestedEvent === 'fog') {
        engine.triggerSuddenWeatherEvent(requestedEvent, 1);
      }
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(initRafId);
      window.clearTimeout(fadeTimerId);
      window.clearTimeout(hideTimerId);
      engineRef.current?.dispose();
      engineRef.current = null;
      mp.disconnect();
      mpClientRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts (Title Enter/Space, Pause P/Escape, Mute M, Trajectory T)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const eng = engineRef.current;
      if (!eng) return;
      const phase = eng.getPhase();

      if (replayModalState) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setReplayModalState(null);
        }
        return;
      }

      if (showAchievements || showDailyQuests || showGarage || showSettings) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowAchievements(false);
          setShowDailyQuests(false);
          setShowGarage(false);
          setShowSettings(false);
        }
        return;
      }

      if (phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        eng.startSoloRide();
        return;
      }

      if (e.code === 'KeyM') {
        const nextMuted = eng.sound.toggleMute();
        setMuted(nextMuted);
        return;
      }

      if (e.code === 'KeyT' && (phase === 'playing' || phase === 'countdown')) {
        setShowMiniMap((v) => !v);
        return;
      }

      if (e.code === 'KeyH' && (phase === 'playing' || phase === 'countdown')) {
        setShowHeatmap((v) => !v);
        return;
      }

      if (e.code === 'KeyV') {
        eng.cycleWeather(false);
        return;
      }

      if (e.code === 'KeyC' && (phase === 'playing' || phase === 'countdown')) {
        eng.cycleCameraMode();
        return;
      }

      if (
        eng.isSpectating() &&
        (phase === 'playing' || phase === 'countdown') &&
        (e.code === 'ArrowLeft' ||
          e.code === 'BracketLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'BracketRight')
      ) {
        e.preventDefault();
        const roster = buildSpectatorRoster(hud.rivals, hud.raceGoal);
        const current = resolveSpectatorTarget(roster, hud.spectateTargetId);
        const delta: 1 | -1 = e.code === 'ArrowLeft' || e.code === 'BracketLeft' ? -1 : 1;
        const nextId = cycleSpectatorTarget(roster, current?.id, delta);
        if (nextId) eng.setSpectateTarget(nextId);
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phase === 'playing' && !eng.isSpectating()) {
          eng.pause();
        } else if (phase === 'paused') {
          eng.resume();
        } else if (phase === 'lobby' && !currentRoom) {
          eng.returnToTitle();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentRoom,
    replayModalState,
    showAchievements,
    showDailyQuests,
    showGarage,
    showSettings,
    hud.rivals,
    hud.raceGoal,
    hud.spectateTargetId,
  ]);

  // Keep server heatmap subscription aligned with active track theme
  useEffect(() => {
    const activeTheme: TrackThemeId = hud.mode === 'multiplayer' ? 'tropical' : hud.trackTheme;
    mpClientRef.current?.subscribeHeatmap(activeTheme);
  }, [hud.mode, hud.trackTheme]);

  // Stream solo riding trail deltas to server so all players contribute to the full-field track heatmap
  useEffect(() => {
    if (hud.mode !== 'solo' || hud.phase !== 'playing') {
      lastSoloSampleCountRef.current = 0;
      return;
    }
    const len = hud.trail.length;
    if (len > lastSoloSampleCountRef.current) {
      const startIdx = Math.max(0, lastSoloSampleCountRef.current);
      const fresh = hud.trail.slice(startIdx).map((pt) => ({ x: pt.x, z: pt.z }));
      lastSoloSampleCountRef.current = len;
      if (fresh.length > 0) {
        mpClientRef.current?.emitHeatmapSamples(hud.trackTheme, hud.trackSeed, fresh);
      }
    } else if (len < lastSoloSampleCountRef.current) {
      lastSoloSampleCountRef.current = len;
    }
  }, [hud.mode, hud.phase, hud.trackTheme, hud.trackSeed, hud.trail]);

  const handleStartSolo = useCallback(() => {
    setMpError(null);
    setReplayModalState(null);
    mpClientRef.current?.leaveRoom();
    engineRef.current?.startSoloRide();
  }, []);

  const handleOpenMultiplayer = useCallback(() => {
    setMpError(null);
    setReplayModalState(null);
    engineRef.current?.openLobby();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setMpError(null);
    setReplayModalState(null);
    mpClientRef.current?.leaveRoom();
    engineRef.current?.returnToTitle();
  }, []);

  const handleOpenReplay = useCallback(
    (openShareDirectly = false) => {
      const rec = engineRef.current?.getMultiplayerReplayRecording(
        nickname,
        selectedColor.trailHex
      );
      if (rec) {
        setReplayModalState({
          recording: rec,
          initialShowShare: Boolean(openShareDirectly),
        });
      }
    },
    [nickname, selectedColor.trailHex]
  );

  const handlePauseOrExit = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (hud.mode === 'solo') {
      eng.pause();
    } else {
      mpClientRef.current?.leaveRoom();
      eng.returnToTitle();
    }
  }, [hud.mode]);

  const isRoomHost = Boolean(
    currentRoom?.players.find((p) => p.id === mpPlayerId)?.isHost
  );
  const dailySummary = getDailyQuestSummary(hud.dailyQuestState);

  const replayPodiumData = (() => {
    if (!replayModalState) {
      return { finalPodium: [], localFinalRank: 0 };
    }
    const localEliminated =
      !hud.spectating && !hud.finished && (hud.dnf || hud.failReason !== null);
    const ranked = sortRaceRankings([
      ...(hud.spectating
        ? []
        : [
            {
              id: '__local__',
              name: `${nickname} (你)`,
              color: selectedColor.trailHex,
              z: hud.distance,
              fish: hud.fish,
              alive: !localEliminated,
              dnf: hud.dnf || localEliminated,
              finished: hud.finished,
              finishTime: hud.finishTime,
            },
          ]),
      ...hud.rivals.map((r) => ({
        id: r.id,
        name: r.name,
        color: r.color,
        z: Math.round(r.z),
        fish: r.fish,
        alive: r.alive,
        dnf: Boolean(r.dnf || !r.alive),
        finished: r.finished,
        finishTime: r.finishTime,
      })),
    ]);
    const finalPodium = ranked.map((r, idx) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      rank: idx + 1,
      summary:
        r.finished && r.finishTime !== null
          ? `${r.finishTime.toFixed(1)}s`
          : r.dnf || !r.alive
            ? `DNF · ${r.z}m`
            : `${r.z}m`,
    }));
    const localFinalRank = hud.spectating
      ? 0
      : ranked.findIndex((r) => r.id === '__local__') + 1;
    return { finalPodium, localFinalRank };
  })();

  return (
    <main
      className="relative w-full h-full overflow-hidden bg-[#72d6e8]"
      data-sound-muted={muted ? 'true' : 'false'}
    >
      {/* Isolated WebGL Canvas Container (never remounted by React HUD updates) */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        data-testid="pelicycle-canvas-container"
      />

      {/* Clean Minimalist Title Screen */}
      {hud.phase === 'title' && (
        <TitleOverlay
          bestDistance={hud.bestDistance}
          onlineCount={onlineCount}
          bikeType={hud.bikeType}
          trackTheme={hud.trackTheme}
          dailySummary={dailySummary}
          onStartSolo={() => {
            setShowAchievements(false);
            setShowDailyQuests(false);
            setShowGarage(false);
            setShowSettings(false);
            handleStartSolo();
          }}
          onOpenMultiplayer={() => {
            setShowAchievements(false);
            setShowDailyQuests(false);
            setShowGarage(false);
            setShowSettings(false);
            handleOpenMultiplayer();
          }}
          onOpenDailyQuests={() => {
            setShowAchievements(false);
            setShowGarage(false);
            setShowSettings(false);
            setShowDailyQuests(true);
          }}
          onOpenSettings={() => {
            setShowAchievements(false);
            setShowDailyQuests(false);
            setShowGarage(false);
            setShowSettings(true);
          }}
        />
      )}

      {/* Multiplayer Lobby & Waiting Room Modal */}
      {hud.phase === 'lobby' && (
        <MultiplayerModal
          connected={mpConnected}
          playerId={mpPlayerId}
          onlineCount={onlineCount}
          nickname={nickname}
          selectedColor={selectedColor}
          rooms={rooms}
          currentRoom={currentRoom}
          errorMsg={mpError}
          onChangeNickname={handleNicknameChange}
          onSelectColor={handleSelectColor}
          onCreateRoom={(goal) =>
            mpClientRef.current?.createRoom(nickname, selectedColor.bikeHex, goal)
          }
          onJoinRoom={(code) =>
            mpClientRef.current?.joinRoom(code, nickname, selectedColor.bikeHex)
          }
          onQuickMatch={() =>
            mpClientRef.current?.quickMatch(nickname, selectedColor.bikeHex)
          }
          onSpectateRoom={(code) => mpClientRef.current?.spectateRoom(code, nickname)}
          onSpectateLive={(goal) => mpClientRef.current?.spectateLive(nickname, goal)}
          onLeaveRoom={() => mpClientRef.current?.leaveRoom()}
          onToggleReady={(ready) => mpClientRef.current?.setReady(ready)}
          onAddBot={() => mpClientRef.current?.addBot()}
          onRemoveBot={(botId) => mpClientRef.current?.removeBot(botId)}
          onStartRace={() => mpClientRef.current?.startRace()}
          onClose={handleReturnTitle}
        />
      )}

      {/* Active Gameplay / Countdown HUD + Real-Time Cycling Trajectory Mini-Map */}
      {(hud.phase === 'playing' ||
        hud.phase === 'countdown' ||
        hud.phase === 'paused' ||
        (hud.phase === 'gameover' && hud.dnf)) && (
        <GameHUD
          hud={hud}
          muted={muted}
          showMiniMap={showMiniMap}
          miniMapExpanded={miniMapExpanded}
          showHeatmap={showHeatmap}
          heatmapBuckets={
            heatmapBucketsByTheme[hud.mode === 'multiplayer' ? 'tropical' : hud.trackTheme] ?? []
          }
          playerColor={selectedColor.trailHex}
          onToggleMute={() => {
            const eng = engineRef.current;
            if (eng) setMuted(eng.sound.toggleMute());
          }}
          onToggleMiniMap={() => setShowMiniMap((v) => !v)}
          onToggleMiniMapExpand={() => setMiniMapExpanded((v) => !v)}
          onToggleHeatmap={() => setShowHeatmap((v) => !v)}
          onCycleWeather={() => engineRef.current?.cycleWeather(false)}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onPauseOrExit={handlePauseOrExit}
          onSteerChange={(dir, active) => engineRef.current?.setTouchSteer(dir, active)}
          onJumpChange={(active) => engineRef.current?.setTouchJump(active)}
          onSkillTap={() => engineRef.current?.triggerSkill()}
          onSelectSpectateTarget={(playerId) => engineRef.current?.setSpectateTarget(playerId)}
        />
      )}

      {/* Pause / Game Over / Multiplayer Podium Modal */}
      {(hud.phase === 'paused' || hud.phase === 'gameover') && (
        <StatusModal
          hud={hud}
          playerName={nickname}
          playerColor={selectedColor.trailHex}
          isRoomHost={isRoomHost}
          roomStatus={currentRoom?.status}
          onResume={() => engineRef.current?.resume()}
          onRestartSolo={() => {
            setShowAchievements(false);
            setShowGarage(false);
            handleStartSolo();
          }}
          onMultiplayerRematch={() => {
            setReplayModalState(null);
            mpClientRef.current?.requestRematch();
          }}
          onReturnTitle={() => {
            setShowAchievements(false);
            setShowDailyQuests(false);
            setShowGarage(false);
            setReplayModalState(null);
            handleReturnTitle();
          }}
          onOpenAchievements={() => setShowAchievements(true)}
          onOpenDailyQuests={() => setShowDailyQuests(true)}
          onOpenReplay={handleOpenReplay}
        />
      )}

      {/* Multiplayer Match Replay & Highlight Sharing Modal */}
      {replayModalState && (
        <MatchReplayModal
          recording={replayModalState.recording}
          finalPodium={replayPodiumData.finalPodium}
          localFinalRank={replayPodiumData.localFinalRank}
          initialShowShare={replayModalState.initialShowShare}
          onClose={() => setReplayModalState(null)}
        />
      )}

      {/* Consolidated Game Settings Modal */}
      {showSettings && (
        <GameSettingsModal
          selectedColor={selectedColor}
          bikeType={hud.bikeType}
          trackTheme={hud.trackTheme}
          weather={hud.weather}
          cameraMode={hud.cameraMode}
          muted={muted}
          showMiniMap={showMiniMap}
          showHeatmap={showHeatmap}
          achievementProgress={hud.achievementProgress}
          dailySummary={dailySummary}
          unlockedAchievementsCount={hud.achievementProgress.unlockedIds.length}
          totalAchievementsCount={ACHIEVEMENTS.length}
          onSelectColor={handleSelectColor}
          onSelectBike={(bike) => engineRef.current?.setBikeType(bike)}
          onSelectTrack={(track) => engineRef.current?.setTrackTheme(track)}
          onSelectWeather={(w) => engineRef.current?.setWeather(w, false)}
          onSelectCamera={(mode) => engineRef.current?.setCameraMode(mode)}
          onToggleMute={() => {
            const eng = engineRef.current;
            if (eng) setMuted(eng.sound.toggleMute());
          }}
          onToggleMiniMap={() => setShowMiniMap((v) => !v)}
          onToggleHeatmap={() => setShowHeatmap((v) => !v)}
          onOpenGarage={() => {
            setShowSettings(false);
            setShowGarage(true);
          }}
          onOpenDailyQuests={() => {
            setShowSettings(false);
            setShowDailyQuests(true);
          }}
          onOpenAchievements={() => {
            setShowSettings(false);
            setShowAchievements(true);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Daily Cycling Quests & Limited 3D Outfits Modal */}
      {showDailyQuests && (
        <DailyQuestsModal
          dailyState={hud.dailyQuestState}
          currentTrack={hud.trackTheme}
          equippedHat={hud.equippedHat}
          equippedAccessory={hud.equippedAccessory}
          onClaimQuest={(questId) => engineRef.current?.claimDailyQuest(questId)}
          onClaimBonus={() => engineRef.current?.claimDailyBonus()}
          onEquipHat={(hat) => engineRef.current?.setEquippedHat(hat)}
          onEquipAccessory={(acc) => engineRef.current?.setEquippedAccessory(acc)}
          onGoChallenge={(requiredTrack) => {
            setShowDailyQuests(false);
            if (requiredTrack) {
              engineRef.current?.setTrackTheme(requiredTrack);
            }
            handleStartSolo();
          }}
          onClose={() => setShowDailyQuests(false)}
        />
      )}

      {/* Garage & Track Selector Modal */}
      {showGarage && (
        <GarageTrackModal
          selectedBike={hud.bikeType}
          selectedTrack={hud.trackTheme}
          onSelectBike={(bike) => engineRef.current?.setBikeType(bike)}
          onSelectTrack={(track) => engineRef.current?.setTrackTheme(track)}
          onStartSolo={() => {
            setShowGarage(false);
            handleStartSolo();
          }}
          onClose={() => setShowGarage(false)}
        />
      )}

      {/* Achievements Tracker & 3D Hat + Accessory Wardrobe Modal */}
      {showAchievements && (
        <AchievementsModal
          progress={hud.achievementProgress}
          equippedHat={hud.equippedHat}
          unlockedHats={hud.unlockedHats}
          equippedAccessory={hud.equippedAccessory}
          unlockedAccessories={hud.unlockedAccessories}
          onSelectHat={(hat) => engineRef.current?.setEquippedHat(hat)}
          onSelectAccessory={(acc) => engineRef.current?.setEquippedAccessory(acc)}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {/* Global Pelican Loading Overlay during Engine & Resource Initialization */}
      <PelicanLoadingScreen
        visible={loadingVisible}
        fading={loadingFading}
        progress={loadingProgress}
        stageLabel={loadingStage}
      />
    </main>
  );
}
