import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { GameHUD } from './components/GameHUD';
import { GarageTrackModal } from './components/GarageTrackModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import {
  ACHIEVEMENTS,
  getUnlockedAccessories,
  getUnlockedHats,
  loadAchievementState,
} from './game/achievements';
import { DEFAULT_RACE_GOAL } from './game/trackMath';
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
  raceGoal: DEFAULT_RACE_GOAL,
  rank: 1,
  totalRacers: 1,
  countdownValue: 3,
  levelBanner: null,
  calloutBanner: null,
  activeAchievementToast: null,
  achievementProgress: initialAchievements,
  equippedHat: 'none',
  unlockedHats: getUnlockedHats(initialAchievements),
  equippedAccessory: 'none',
  unlockedAccessories: getUnlockedAccessories(initialAchievements),
  failReason: null,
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
  const [muted, setMuted] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [miniMapExpanded, setMiniMapExpanded] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showGarage, setShowGarage] = useState(false);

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

        eng.setRivals(mp.getRivals());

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
      onRaceTick: (_status, rivals) => {
        engineRef.current?.setRivals(rivals);
      },
    });
    mpClientRef.current = mp;
    mp.connect();

    const engine = new PelicycleEngine(mountEl, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onLocalRaceState: (payload, force) => {
        mp.emitRiderState(payload, Boolean(force));
      },
    });
    engineRef.current = engine;

    // Support ?autostart=1, ?weather=..., ?bike=..., and ?track=... query params
    const params = new URLSearchParams(window.location.search);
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
    if (params.get('autostart') === '1') {
      engine.startSoloRide();
    }
    if (params.get('skillready') === '1') {
      engine.setSkillCharge(100);
    }
    const requestedEvent = params.get('event');
    if (requestedEvent === 'gale' || requestedEvent === 'fog') {
      engine.triggerSuddenWeatherEvent(requestedEvent, 1);
    }

    return () => {
      engine.dispose();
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

      if (showAchievements || showGarage) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowAchievements(false);
          setShowGarage(false);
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

      if (e.code === 'KeyV') {
        eng.cycleWeather(false);
        return;
      }

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phase === 'playing') {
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
  }, [currentRoom, showAchievements, showGarage]);

  const handleStartSolo = useCallback(() => {
    setMpError(null);
    mpClientRef.current?.leaveRoom();
    engineRef.current?.startSoloRide();
  }, []);

  const handleOpenMultiplayer = useCallback(() => {
    setMpError(null);
    engineRef.current?.openLobby();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setMpError(null);
    mpClientRef.current?.leaveRoom();
    engineRef.current?.returnToTitle();
  }, []);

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

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#72d6e8]">
      {/* Isolated WebGL Canvas Container (never remounted by React HUD updates) */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        data-testid="pelicycle-canvas-container"
      />

      {/* Title Screen */}
      {hud.phase === 'title' && (
        <TitleOverlay
          bestDistance={hud.bestDistance}
          onlineCount={onlineCount}
          unlockedAchievementsCount={hud.achievementProgress.unlockedIds.length}
          totalAchievementsCount={ACHIEVEMENTS.length}
          selectedColor={selectedColor}
          bikeType={hud.bikeType}
          trackTheme={hud.trackTheme}
          weather={hud.weather}
          onSelectColor={handleSelectColor}
          onCycleBike={() => engineRef.current?.cycleBikeType()}
          onCycleTrack={() => engineRef.current?.cycleTrackTheme()}
          onCycleWeather={() => engineRef.current?.cycleWeather(false)}
          onStartSolo={() => {
            setShowAchievements(false);
            setShowGarage(false);
            handleStartSolo();
          }}
          onOpenMultiplayer={() => {
            setShowAchievements(false);
            setShowGarage(false);
            handleOpenMultiplayer();
          }}
          onOpenGarage={() => {
            setShowAchievements(false);
            setShowGarage(true);
          }}
          onOpenAchievements={() => {
            setShowGarage(false);
            setShowAchievements(true);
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
          onLeaveRoom={() => mpClientRef.current?.leaveRoom()}
          onToggleReady={(ready) => mpClientRef.current?.setReady(ready)}
          onAddBot={() => mpClientRef.current?.addBot()}
          onRemoveBot={(botId) => mpClientRef.current?.removeBot(botId)}
          onStartRace={() => mpClientRef.current?.startRace()}
          onClose={handleReturnTitle}
        />
      )}

      {/* Active Gameplay / Countdown HUD + Real-Time Cycling Trajectory Mini-Map */}
      {(hud.phase === 'playing' || hud.phase === 'countdown' || hud.phase === 'paused') && (
        <GameHUD
          hud={hud}
          muted={muted}
          showMiniMap={showMiniMap}
          miniMapExpanded={miniMapExpanded}
          playerColor={selectedColor.trailHex}
          onToggleMute={() => {
            const eng = engineRef.current;
            if (eng) setMuted(eng.sound.toggleMute());
          }}
          onToggleMiniMap={() => setShowMiniMap((v) => !v)}
          onToggleMiniMapExpand={() => setMiniMapExpanded((v) => !v)}
          onCycleWeather={() => engineRef.current?.cycleWeather(false)}
          onPauseOrExit={handlePauseOrExit}
          onJumpTap={() => engineRef.current?.triggerJump()}
          onSkillTap={() => engineRef.current?.triggerSkill()}
        />
      )}

      {/* Pause / Game Over / Multiplayer Podium Modal */}
      {(hud.phase === 'paused' || hud.phase === 'gameover') && (
        <StatusModal
          hud={hud}
          playerName={nickname}
          playerColor={selectedColor.trailHex}
          isRoomHost={isRoomHost}
          onResume={() => engineRef.current?.resume()}
          onRestartSolo={() => {
            setShowAchievements(false);
            setShowGarage(false);
            handleStartSolo();
          }}
          onMultiplayerRematch={() => mpClientRef.current?.requestRematch()}
          onReturnTitle={() => {
            setShowAchievements(false);
            setShowGarage(false);
            handleReturnTitle();
          }}
          onOpenAchievements={() => setShowAchievements(true)}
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
    </main>
  );
}
