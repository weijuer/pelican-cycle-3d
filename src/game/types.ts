import type { BikeTypeId } from './bikes.ts';
import type { CameraModeId } from './camera.ts';
import type { DailyQuestState } from './dailyQuests.ts';
import type { TrackThemeId } from './tracks.ts';
import type { WeatherCondition } from './weather.ts';
import type { SuddenWeatherEventKind } from './weatherEvents.ts';

export type GamePhase = 'title' | 'lobby' | 'countdown' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'solo' | 'multiplayer';

export interface TrailPoint {
  x: number;
  z: number;
  y: number;
  speed: number;
  t: number;
}

export interface FishItem {
  id: number;
  z: number;
  laneOffset: number; // offset from boardwalk center X
  collected: boolean;
  colorIndex: number; // 0: turquoise, 1: coral, 2: gold
}

export type HazardKind =
  | 'barricade'
  | 'crab'
  | 'seagull'
  | 'ramp'
  | 'scattered_planks'
  | 'beach_ball'
  | 'tourist';

export interface HazardItem {
  id: number;
  kind: HazardKind;
  z: number;
  laneOffset: number;
  width: number;
  height: number;
  phase: number; // used by patrolling crabs / swooping seagulls
  triggered: boolean;
}

export interface LevelInfo {
  level: number;
  progressDots: number; // 0..5 filled dots
  baseSpeed: number; // m/s
  subtitle: string;
}

export interface BoardwalkGap {
  segmentIndex: number;
  zStart: number;
  zEnd: number;
  width: number;
}

export type AchievementMetric =
  | 'distance'
  | 'fish'
  | 'combo'
  | 'maxSpeedKmh'
  | 'gapsCleared'
  | 'weatherEventsSurvived';

export type AchievementIconKind = 'fish' | 'flame' | 'zap' | 'leap' | 'trophy' | 'crown' | 'wind';

export type AchievementTier = 1 | 2 | 3 | 4;

export type PelicanHatId =
  | 'none'
  | 'bucket'
  | 'straw'
  | 'captain'
  | 'aviator'
  | 'pirate'
  | 'crown'
  | 'poseidon'
  | 'sunset_visor'
  | 'coral_crown';

export type PelicanAccessoryId =
  | 'none'
  | 'sunglasses'
  | 'goggles'
  | 'lei'
  | 'cape'
  | 'star_wings'
  | 'tropical_scarf'
  | 'neon_cape';

export interface PelicanHatPreset {
  id: PelicanHatId;
  nameZh: string;
  nameEn: string;
  tier: AchievementTier;
  unlockHint: string;
  limitedDaily?: boolean;
}

export interface PelicanAccessoryPreset {
  id: PelicanAccessoryId;
  nameZh: string;
  nameEn: string;
  tier: AchievementTier;
  unlockHint: string;
  limitedDaily?: boolean;
}

export const PELICAN_HATS: PelicanHatPreset[] = [
  { id: 'none', nameZh: '原版冠羽', nameEn: 'Classic', tier: 1, unlockHint: '默认解锁' },
  { id: 'bucket', nameZh: '渔夫帽', nameEn: 'Bucket Hat', tier: 1, unlockHint: '解锁「初尝鲜鱼」获得' },
  { id: 'straw', nameZh: '草编遮阳帽', nameEn: 'Straw Sunhat', tier: 1, unlockHint: '解锁「连吃大师」获得' },
  { id: 'captain', nameZh: '海滨船长帽', nameEn: 'Captain Cap', tier: 2, unlockHint: '解锁「飞跃断桥」获得' },
  { id: 'aviator', nameZh: '复古飞行帽', nameEn: 'Aviator Helm', tier: 3, unlockHint: '解锁「远航王者」获得' },
  { id: 'pirate', nameZh: '航海海盗帽', nameEn: 'Corsair Hat', tier: 3, unlockHint: '解锁「断桥飞侠」获得' },
  { id: 'crown', nameZh: '黄金皇冠', nameEn: 'Golden Crown', tier: 4, unlockHint: '解锁「海岸传奇」获得' },
  { id: 'poseidon', nameZh: '海神三叉冠', nameEn: 'Sea King Tiara', tier: 4, unlockHint: '解锁「海滨帝王」获得' },
  {
    id: 'sunset_visor',
    nameZh: '日落遮阳帽',
    nameEn: 'Sunset Visor',
    tier: 3,
    unlockHint: '完成每日任务「坡道腾跃」限定获得',
    limitedDaily: true,
  },
  {
    id: 'coral_crown',
    nameZh: '珊瑚霓虹王冠',
    nameEn: 'Coral Reef Crown',
    tier: 4,
    unlockHint: '完成全部 3 项每日任务限定获得',
    limitedDaily: true,
  },
];

export const PELICAN_ACCESSORIES: PelicanAccessoryPreset[] = [
  { id: 'none', nameZh: '海风丝巾', nameEn: 'Coastal Scarf', tier: 1, unlockHint: '默认解锁' },
  { id: 'sunglasses', nameZh: '冲浪墨镜', nameEn: 'Surf Shades', tier: 2, unlockHint: '解锁「极速飞翼」获得' },
  { id: 'goggles', nameZh: '疾风护目镜', nameEn: 'Storm Goggles', tier: 2, unlockHint: '解锁「逆风骑手」获得' },
  { id: 'lei', nameZh: '热带花环', nameEn: 'Aloha Garland', tier: 3, unlockHint: '解锁「狂潮之神」获得' },
  { id: 'cape', nameZh: '冠军披风', nameEn: 'Champion Cape', tier: 3, unlockHint: '解锁「音速鹈鹕」获得' },
  { id: 'star_wings', nameZh: '星辉羽环', nameEn: 'Celestial Crest', tier: 4, unlockHint: '解锁「风暴主宰」获得' },
  {
    id: 'tropical_scarf',
    nameZh: '热带冲浪丝巾',
    nameEn: 'Aloha Surf Scarf',
    tier: 3,
    unlockHint: '完成每日任务「Tropical 连击」限定获得',
    limitedDaily: true,
  },
  {
    id: 'neon_cape',
    nameZh: '极光冲浪披风',
    nameEn: 'Aurora Surf Cape',
    tier: 4,
    unlockHint: '完成每日轮换挑战限定获得',
    limitedDaily: true,
  },
];

export interface AchievementDefinition {
  id: string;
  code: string;
  title: string;
  titleZh: string;
  description: string;
  metric: AchievementMetric;
  target: number;
  tier: AchievementTier;
  accentHex: string;
  icon: AchievementIconKind;
  hatReward?: PelicanHatId;
  accessoryReward?: PelicanAccessoryId;
  trackThemeReward?: TrackThemeId;
}

export interface AchievementProgressState {
  unlockedIds: string[];
  bestValues: Record<string, number>;
}

export interface AchievementToast {
  id: string;
  title: string;
  titleZh: string;
  description: string;
  accentHex: string;
  icon: AchievementIconKind;
  source?: 'achievement' | 'daily_quest';
  hatReward?: PelicanHatId;
  accessoryReward?: PelicanAccessoryId;
  trackThemeReward?: TrackThemeId;
  unlockedAt: number;
}

export interface CalloutBanner {
  kind: 'level' | 'smooth' | 'slam' | 'golden' | 'skill' | 'weather';
  title: string;
  subtitle: string;
  visible: boolean;
}

export interface RiderPhysicsState {
  z: number; // forward distance along island (positive = forward)
  x: number; // world X position
  y: number; // vertical height above boardwalk surface (negative when falling into a gap)
  vy: number; // vertical velocity
  vx: number; // lateral velocity
  speed: number; // current forward speed (m/s)
  boostTimer: number; // remaining boost seconds
  stamina: number; // 0..100
  fishCount: number;
  combo: number;
  maxComboReached: number;
  comboTimer: number;
  gapsCleared: number;
  rampJumps: number;
  lastGapSegmentCleared: number;
  fallingInGap: boolean;
  goldenGauge: number; // 0..100 charges up from Fish Frenzy
  goldenTimer: number; // > 0 when Golden! Fever mode is active
  bikeType: BikeTypeId;
  skillCharge: number; // 0..100 active special skill charge
  skillTimer: number; // > 0 when bike special skill (nitro / takeoff / magnet / shield) is active
  skillDuration: number; // total active duration for current skill burst
  airTime: number; // continuous seconds spent airborne for Smooth! landing detection
  lean: number; // visual roll angle (-1..1)
  steerAngle: number;
  pedalPhase: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  invulnTimer: number;
  hitFlashTimer: number;
  staggerTimer: number; // brief hitstun / control-lock wobble after colliding with dynamic obstacles
  slowTimer: number; // post-collision speed penalty window
  offTrackTimer: number; // continuous seconds spent outside boardwalk bounds
  totalOffTrackTime: number; // cumulative off-track exposure for DNF watchdog
  offTrackRecoveries: number; // count of automatic track-edge recoveries used this run
  alive: boolean;
  dnf: boolean;
  finished: boolean;
  finishTime: number | null;
  failReason: 'stamina' | 'obstacle' | 'water' | 'gap' | 'dnf' | null;
  maxSpeedReached: number;
  elapsedTime: number;
}

export interface ControlInput {
  left: boolean;
  right: boolean;
  pointerSteer: number | null; // -1..1 continuous touch/drag steering velocity
  jumpPressed: boolean; // edge-triggered
  jumpHeld: boolean;
  skillPressed?: boolean; // edge-triggered active bike ability (Nitro / Takeoff / Magnet / Shield)
}

export interface RivalSnapshot {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  z: number;
  x: number;
  y: number;
  speed: number;
  lean: number;
  fish: number;
  alive: boolean;
  dnf?: boolean;
  finished: boolean;
  finishTime: number | null;
  trail: Array<{ x: number; z: number; speed: number }>;
  screenPos?: { x: number; y: number; visible: boolean };
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  distance: number;
  bestDistance: number;
  fish: number;
  stamina: number;
  delayedStamina: number;
  level: number;
  progressDots: number;
  speedKmh: number;
  boostActive: boolean;
  goldenActive: boolean;
  goldenProgress: number; // 0..100 remaining golden fever bar or charge
  combo: number;
  maxCombo: number;
  gapsCleared: number;
  rampJumps: number;
  raceGoal: number;
  rank: number;
  totalRacers: number;
  countdownValue: number;
  levelBanner: { level: number; subtitle: string; visible: boolean } | null;
  calloutBanner: CalloutBanner | null;
  activeAchievementToast: AchievementToast | null;
  achievementProgress: AchievementProgressState;
  dailyQuestState: DailyQuestState;
  equippedHat: PelicanHatId;
  unlockedHats: PelicanHatId[];
  equippedAccessory: PelicanAccessoryId;
  unlockedAccessories: PelicanAccessoryId[];
  failReason: RiderPhysicsState['failReason'];
  dnf: boolean;
  isOffTrack: boolean;
  offTrackTimer: number;
  offTrackDnfLimit: number;
  offTrackRecoveries: number;
  maxOffTrackRecoveries: number;
  finished: boolean;
  finishTime: number | null;
  elapsedTime: number;
  maxSpeedKmh: number;
  playerPos: { x: number; z: number; speed: number };
  trail: TrailPoint[];
  rivals: RivalSnapshot[];
  trackSeed: number;
  weather: WeatherCondition;
  suddenEvent: SuddenWeatherEventKind;
  suddenEventWindDir: -1 | 1;
  suddenEventIntensity: number;
  bikeType: BikeTypeId;
  trackTheme: TrackThemeId;
  skillCharge: number; // 0..100
  skillActive: boolean;
  skillProgress: number; // 0..100 remaining active progress when active
  nitroActive: boolean;
  staggerActive: boolean;
  slowActive: boolean;
  spectating: boolean;
  spectateTargetId: string | null;
  cameraMode: CameraModeId;
}

export interface BikeColorPreset {
  id: string;
  name: string;
  bikeHex: string;
  trailHex: string;
  accentHex: string;
}

export const BIKE_COLORS: BikeColorPreset[] = [
  { id: 'periwinkle', name: '海风蓝', bikeHex: '#7c9be3', trailHex: '#38bdf8', accentHex: '#f97316' },
  { id: 'coral', name: '珊瑚红', bikeHex: '#f06a5b', trailHex: '#fb7185', accentHex: '#fde047' },
  { id: 'mint', name: '薄荷青', bikeHex: '#2ec4b6', trailHex: '#2dd4bf', accentHex: '#fb923c' },
  { id: 'sunflower', name: '暖阳黄', bikeHex: '#f5b82e', trailHex: '#facc15', accentHex: '#0ea5e9' },
  { id: 'lavender', name: '薰衣草', bikeHex: '#a78bfa', trailHex: '#c084fc', accentHex: '#34d399' },
];

// ---- Multiplayer WebSocket Protocol ----

export interface RoomPlayerInfo {
  id: string;
  name: string;
  color: string;
  ready: boolean;
  isHost: boolean;
  isBot: boolean;
  z: number;
  x: number;
  y: number;
  speed: number;
  lean: number;
  fish: number;
  alive: boolean;
  dnf?: boolean;
  finished: boolean;
  finishTime: number | null;
  trail: Array<{ x: number; z: number; speed: number }>;
}

export interface RoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  spectatorCount?: number;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  raceGoal: number;
}

export interface RoomStatePayload {
  code: string;
  trackSeed: number;
  raceGoal: number;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  countdown: number;
  startTimestamp: number | null;
  players: RoomPlayerInfo[];
  spectators?: Array<{ id: string; name: string }>;
}

export type ClientMessage =
  | { type: 'rooms:subscribe' }
  | { type: 'room:create'; name: string; color: string; raceGoal?: number }
  | { type: 'room:join'; code: string; name: string; color: string }
  | { type: 'room:spectate'; code: string; name: string }
  | { type: 'room:spectate_live'; name: string; raceGoal?: number }
  | { type: 'room:quickmatch'; name: string; color: string }
  | { type: 'room:leave' }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:add_bot' }
  | { type: 'room:remove_bot'; botId: string }
  | { type: 'room:start' }
  | { type: 'room:rematch' }
  | {
      type: 'player:state';
      z: number;
      x: number;
      y: number;
      speed: number;
      lean: number;
      fish: number;
      alive: boolean;
      dnf?: boolean;
      finished: boolean;
      finishTime: number | null;
      trailPoint?: { x: number; z: number; speed: number };
    }
  | {
      type: 'heatmap:subscribe';
      theme: TrackThemeId;
    }
  | {
      type: 'heatmap:sample';
      theme: TrackThemeId;
      trackSeed: number;
      samples: Array<{ x: number; z: number }>;
    };

export type ServerMessage =
  | { type: 'welcome'; playerId: string; onlineCount: number }
  | { type: 'rooms:list'; rooms: RoomSummary[]; onlineCount: number }
  | { type: 'room:state'; room: RoomStatePayload }
  | { type: 'room:error'; message: string }
  | { type: 'room:closed'; reason: string }
  | {
      type: 'heatmap:snapshot';
      theme: TrackThemeId;
      buckets: Array<[number, number, number]>;
      totalSamples: number;
    }
  | {
      type: 'race:tick';
      players: Array<{
        id: string;
        z: number;
        x: number;
        y: number;
        speed: number;
        lean: number;
        fish: number;
        alive: boolean;
        dnf?: boolean;
        finished: boolean;
        finishTime: number | null;
        trailPoint?: { x: number; z: number; speed: number };
      }>;
      status: RoomStatePayload['status'];
    };
