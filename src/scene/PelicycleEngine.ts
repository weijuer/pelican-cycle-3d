import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  evaluateAchievements,
  getUnlockedAccessories,
  getUnlockedHats,
  loadAchievementState,
  saveAchievementState,
} from '../game/achievements';
import { getBikePreset, getNextBikeType, type BikeTypeId } from '../game/bikes';
import {
  computeCameraRigTarget,
  cycleCameraMode as getNextCameraMode,
  loadCameraMode,
  saveCameraMode,
  type CameraModeId,
} from '../game/camera';
import {
  claimDailyAllClearBonus,
  claimDailyQuestReward,
  evaluateDailyQuestProgress,
  loadDailyQuestState,
  mergeUnlockedAccessories,
  mergeUnlockedHats,
  saveDailyQuestState,
  type DailyQuestReward,
  type DailyQuestState,
} from '../game/dailyQuests';
import {
  createInitialRiderState,
  GOLDEN_DURATION,
  MAX_MP_OFF_TRACK_RECOVERIES,
  OFF_TRACK_DNF_TIMEOUT,
  OFF_TRACK_POST_RECOVERY_DNF_DELAY,
  stepRiderPhysics,
} from '../game/physics';
import {
  buildReplayRecordingFromTrails,
  type RaceReplayRecording,
  type ReplayFrame,
  type ReplayRiderMeta,
  type ReplayRiderSample,
} from '../game/replay';
import {
  buildSpectatorRoster,
  resolveSpectatorTarget,
} from '../game/spectator';
import { getNextTrackTheme, getTrackTheme, type TrackThemeId } from '../game/tracks';
import {
  appendTrailPoint,
  createSeededRng,
  DEFAULT_RACE_GOAL,
  findNearestSafeTrackPoint,
  generateSegmentEntities,
  getActiveGapAt,
  getHazardWorldX,
  getHazardWorldYOffset,
  getIslandHalfWidth,
  getLevelInfo,
  getSegmentGap,
  getTrackCenterX,
  getTrackElevation,
  getTrackSlopeX,
  getTrackSlopeY,
  getTrackWidth,
  SEGMENT_LENGTH,
  sortRaceRankings,
} from '../game/trackMath';
import type {
  AchievementProgressState,
  AchievementToast,
  CalloutBanner,
  ControlInput,
  FishItem,
  GameMode,
  GamePhase,
  HazardItem,
  HudSnapshot,
  PelicanAccessoryId,
  PelicanHatId,
  RivalSnapshot,
  RiderPhysicsState,
  TrailPoint,
} from '../game/types';
import {
  createWeatherCycleState,
  getNextWeather,
  rgbToCss,
  setWeatherCycleTarget,
  stepWeatherCycle,
  WEATHER_PRESETS,
  type WeatherCondition,
  type WeatherCycleState,
  type WeatherLightingSample,
} from '../game/weather';
import { blendWeatherAudioMix } from '../game/weatherAudio';
import {
  createSuddenWeatherEventState,
  forceSuddenWeatherEvent,
  NEUTRAL_WEATHER_EVENT_MODIFIERS,
  stepSuddenWeatherEvent,
  type SuddenWeatherEventKind,
  type SuddenWeatherEventState,
  type WeatherEventPhysicsModifiers,
} from '../game/weatherEvents';
import { SoundEngine } from './audio';
import {
  createAlbatrossMesh,
  createBarricadeMesh,
  createBeachBallMesh,
  createBeachCabanaMesh,
  createBeachedBoatMesh,
  createBeachFlagMesh,
  createBeachLoungerMesh,
  createBeachUmbrellaMesh,
  createBoostRampMesh,
  createCrabMesh,
  createFishMesh,
  createIceCreamStandMesh,
  createLifeguardTowerMesh,
  createPalmTreeMesh,
  createPelicanRider,
  createSailboatMesh,
  createSandcastleMesh,
  createScatteredPlanksMesh,
  createSeagullMesh,
  createSurfboardRackMesh,
  createTouristNpcMesh,
  createVolleyballCourtMesh,
  type PelicanRiderRig,
} from './models';
import {
  createIcebergMesh,
  createLanternPostMesh,
  createPenguinPropMesh,
  createSakuraTreeMesh,
  createSnowPineMesh,
  createTikiTorchMesh,
  createToriiGateMesh,
  createVolcanoCrystalMesh,
  createVolcanoRockMesh,
} from './biomeProps';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { TrailRibbon3D } from './TrailRibbon';

interface HazardVisualEntry {
  mesh: THREE.Object3D;
  leftWing?: THREE.Mesh;
  rightWing?: THREE.Mesh;
  ball?: THREE.Group;
  leftLeg?: THREE.Mesh;
  rightLeg?: THREE.Mesh;
  leftArm?: THREE.Mesh;
  rightArm?: THREE.Mesh;
  knocked?: boolean;
  knockVx?: number;
  knockVy?: number;
  knockVz?: number;
}

interface ChunkRecord {
  index: number;
  group: THREE.Group;
  fish: FishItem[];
  fishMeshes: Map<number, THREE.Object3D>;
  hazards: HazardItem[];
  hazardMeshes: Map<number, HazardVisualEntry>;
  disposables: Array<THREE.BufferGeometry>;
}

interface RivalVisual {
  rig: PelicanRiderRig;
  ribbon: TrailRibbon3D;
  smoothX: number;
  smoothZ: number;
  smoothY: number;
  smoothLean: number;
  pedalPhase: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface NitroStreakSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scaleX: number;
  scaleZ: number;
  color: THREE.Color;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onInitProgress?: (progress: number, stageLabel: string) => void;
  onReady?: () => void;
  onLocalRaceState?: (payload: {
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
  }, force?: boolean) => void;
}

const BEST_STORAGE_KEY = 'pelicycle_best_distance_v1';

// Module-scope scratch math helpers (zero per-frame allocations)
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _proj = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PelicycleEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  public readonly sound = new SoundEngine();

  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTextureSet;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly sceneFog: THREE.Fog;
  private readonly sceneBgColor: THREE.Color;

  // Shared materials & pooled chunk structural geometries (eliminates per-chunk GPU allocations)
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly woodDarkMat: THREE.MeshStandardMaterial;
  private readonly whiteRailMat: THREE.MeshStandardMaterial;
  private readonly warningEdgeMat: THREE.MeshStandardMaterial;
  private readonly bollardCapMat: THREE.MeshStandardMaterial;
  private readonly unitPilingGeo: THREE.CylinderGeometry;
  private readonly curbBeamGeo: THREE.BoxGeometry;
  private readonly railPostGeo: THREE.BoxGeometry;
  private readonly railBarGeo: THREE.BoxGeometry;
  private readonly bollardPostGeo: THREE.CylinderGeometry;
  private readonly bollardCapGeo: THREE.SphereGeometry;
  private readonly lipPlankGeo: THREE.BoxGeometry;
  private readonly sandMat: THREE.MeshStandardMaterial;
  private readonly foamMat: THREE.MeshBasicMaterial;
  private readonly oceanMat: THREE.MeshStandardMaterial;
  private readonly oceanMesh: THREE.Mesh;
  private readonly skyCanvas: HTMLCanvasElement;
  private readonly skyCtx: CanvasRenderingContext2D;
  private readonly skyTex: THREE.CanvasTexture;
  private readonly skyDome: THREE.Mesh;
  private lastSkyTexUpdateMs = 0;

  // Dynamic weather system (sunny -> rainy -> sunset) + Sudden Weather Events (gale / fog)
  private weatherState: WeatherCycleState = createWeatherCycleState('sunny');
  private currentWeatherLighting: WeatherLightingSample = WEATHER_PRESETS.sunny;
  private suddenEventState: SuddenWeatherEventState = createSuddenWeatherEventState();
  private currentEventMods: WeatherEventPhysicsModifiers = NEUTRAL_WEATHER_EVENT_MODIFIERS;
  private readonly rainCount = 240;
  private readonly rainPositions: Float32Array;
  private readonly rainSeeds: Float32Array;
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainLines: THREE.LineSegments;
  private readonly sunsetSunGroup: THREE.Group;
  private readonly sunsetSunMat: THREE.SpriteMaterial;
  private readonly sunsetGlowMat: THREE.SpriteMaterial;
  private readonly sunsetWaterShimmer: THREE.Mesh;
  private readonly sunsetWaterShimmerMat: THREE.MeshBasicMaterial;
  private readonly weatherDisposables: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];
  private lightningFlash = 0;

  // Hero & Trail
  private readonly playerRig: PelicanRiderRig;
  private readonly playerRibbon: TrailRibbon3D;
  private bikeColorHex = '#7c9be3';
  private trailColorHex = '#38bdf8';
  private bikeType: BikeTypeId = 'cruiser';
  private trackTheme: TrackThemeId = 'tropical';

  // Ambient coastal elements (strictly off-axis / non-obstructing!)
  private readonly ambientGulls: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    offsetX: number;
    offsetY: number;
    offsetZ: number;
    speed: number;
    phase: number;
  }> = [];
  private readonly ambientAlbatrosses: Array<{
    group: THREE.Group;
    leftWing: THREE.Group;
    rightWing: THREE.Group;
    side: number;
    radiusX: number;
    baseOffsetX: number;
    offsetY: number;
    offsetZ: number;
    speed: number;
    phase: number;
  }> = [];
  private readonly ambientBeachCrabs: Array<{
    mesh: THREE.Group;
    side: number;
    trackZ: number;
    sandBaseOffset: number;
    dashAmp: number;
    dashSpeed: number;
    phase: number;
  }> = [];
  private readonly sailboats: Array<{ group: THREE.Group; side: number; zOffset: number; phase: number }> = [];
  private readonly windStreaks: THREE.Mesh[] = [];
  private readonly windStreakMat: THREE.MeshBasicMaterial;
  private readonly nearbyFishBuf: FishItem[] = [];
  private readonly nearbyHazardsBuf: HazardItem[] = [];

  // Particle pool (InstancedMesh, zero GC — supports puffs, gold sparks & confetti)
  private readonly particleCapacity = 160;
  private readonly particleSlots: ParticleSlot[] = [];
  private readonly particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;

  // Dedicated Nitro tail light-stream pool (elongated additive luminous streaks from rear twin turbines)
  private readonly nitroStreakCapacity = 140;
  private readonly nitroStreakSlots: NitroStreakSlot[] = [];
  private readonly nitroStreakMesh: THREE.InstancedMesh;
  private nitroStreakCursor = 0;
  private nitroSparkAccum = 0;

  // 3D Bouncing Fish visual on "Slam! A fish bounced out"
  private readonly bouncedFishMesh: THREE.Group;
  private bouncedFishState = { active: false, vx: 0, vy: 0, vz: 0, life: 0 };

  // World chunks
  private readonly chunks = new Map<number, ChunkRecord>();
  private finishArch: THREE.Group | null = null;

  // Multiplayer rivals & spectator mode
  private readonly rivalVisuals = new Map<string, RivalVisual>();
  private rivalSnapshots: RivalSnapshot[] = [];
  private spectating = false;
  private spectateTargetId: string | null = null;
  private cameraMode: CameraModeId = loadCameraMode();

  // Multiplayer match replay timeline buffer
  private replayFrames: ReplayFrame[] = [];
  private replaySampleAccum = 0;
  private replayElapsed = 0;
  private readonly replayRidersMeta = new Map<string, ReplayRiderMeta>();

  // Game state
  private phase: GamePhase = 'title';
  private mode: GameMode = 'solo';
  private trackSeed = 202611;
  private raceGoal = DEFAULT_RACE_GOAL;
  private countdownValue = 3;
  private rider: RiderPhysicsState;
  private trail: TrailPoint[] = [];
  private delayedStamina = 100;
  private bestDistance = 0;
  private lastHudPush = 0;
  private levelBanner: { level: number; subtitle: string; expiresAt: number } | null = null;
  private calloutBanner: { kind: CalloutBanner['kind']; title: string; subtitle: string; expiresAt: number } | null = null;
  private achievementProgress: AchievementProgressState;
  private dailyQuestState: DailyQuestState;
  private dailyLastDistanceInt = 0;
  private dailyLastFish = 0;
  private dailyLastRampJumps = 0;
  private dailyLastGapsCleared = 0;
  private achievementQueue: AchievementToast[] = [];
  private activeAchievementToast: { toast: AchievementToast; expiresAt: number } | null = null;
  private equippedHat: PelicanHatId = 'none';
  private equippedAccessory: PelicanAccessoryId = 'none';
  private tireDustAccum = 0;
  private goldenConfettiAccum = 0;
  private skillFxAccum = 0;
  private currentWingSpread = 0;

  // Juice & Camera
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private engineOffTrackWatchdog = 0;
  private squashX = 1;
  private squashY = 1;
  private camPos = new THREE.Vector3(0, 6.4, 7.5);
  private camLook = new THREE.Vector3(0, 2.2, -16);
  private ambientClock = 0;

  // Input state
  private readonly keys = new Set<string>();
  private touchSteerLeft = false;
  private touchSteerRight = false;
  private jumpQueued = false;
  private jumpHeld = false;
  private skillQueued = false;
  private pointerActive = false;
  private activePointerId: number | null = null;
  private pointerLastX = 0;
  private pointerStartY = 0;
  private pointerSteerVel = 0;

  // Loop & lifecycle
  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.callbacks.onInitProgress?.(25, '正在唤醒 3D 海滨渲染引擎…');

    try {
      const saved = localStorage.getItem(BEST_STORAGE_KEY);
      if (saved) this.bestDistance = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      // Ignore storage access errors
    }
    this.achievementProgress = loadAchievementState();
    this.dailyQuestState = loadDailyQuestState();

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.sceneBgColor = new THREE.Color(0xa6ebf8);
    this.scene.background = this.sceneBgColor;
    this.sceneFog = new THREE.Fog(0xc6f4fc, 105, 255);
    this.scene.fog = this.sceneFog;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / Math.max(1, h), 0.25, 360);
    this.renderer.setSize(w, h, false);

    // Studio environment reflection on all devices (balanced intensity so matte sand & cedar stay rich)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.44;
    pmrem.dispose();

    // Dynamic coastal lighting rig (hemisphere sky/sand bounce + sun key light + rim backlight)
    this.hemiLight = new THREE.HemisphereLight(0x98e6fc, 0xe8c484, 0.84);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.42);
    this.sunLight.position.set(22, 42, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 135;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 46;
    this.sunLight.shadow.camera.bottom = -20;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Rim backlight for crisp silhouette separation across sunny, rainy, and sunset moods
    this.rimLight = new THREE.DirectionalLight(0x7be0ff, 0.35);
    this.rimLight.position.set(-18, 16, -32);
    this.scene.add(this.rimLight);

    // Procedural textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Sky gradient dome (dynamically updated as weather blends between sunny, rainy, and sunset)
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 4;
    this.skyCanvas.height = 256;
    this.skyCtx = this.skyCanvas.getContext('2d')!;
    this.skyTex = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyGeo = new THREE.SphereGeometry(280, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.weatherDisposables.push(skyGeo, skyMat);
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Expansive turquoise tropical ocean
    const oceanGeo = new THREE.PlaneGeometry(520, 520, 1, 1);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMat = new THREE.MeshStandardMaterial({
      map: this.textures.oceanColor,
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.12,
    });
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.oceanMesh.position.y = 0;
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    // Shared track & island materials
    this.woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodColor,
      bumpMap: this.textures.woodBump,
      bumpScale: 0.04,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.woodDarkMat = new THREE.MeshStandardMaterial({
      color: 0x7d5736,
      roughness: 0.86,
      metalness: 0.02,
    });
    this.whiteRailMat = new THREE.MeshStandardMaterial({
      color: 0xfbf8f2,
      roughness: 0.62,
      metalness: 0.04,
    });
    this.warningEdgeMat = new THREE.MeshStandardMaterial({
      map: this.textures.barricadeColor,
      color: 0xffffff,
      roughness: 0.45,
    });
    this.bollardCapMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xc77700),
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    this.unitPilingGeo = new THREE.CylinderGeometry(0.11, 0.14, 1, 6);
    this.curbBeamGeo = new THREE.BoxGeometry(0.18, 0.24, 3.6);
    this.railPostGeo = new THREE.BoxGeometry(0.12, 0.85, 0.12);
    this.railBarGeo = new THREE.BoxGeometry(0.1, 0.1, 5.1);
    this.bollardPostGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.1, 8);
    this.bollardCapGeo = new THREE.SphereGeometry(0.14, 8, 8);
    this.lipPlankGeo = new THREE.BoxGeometry(1, 0.24, 0.44);
    this.weatherDisposables.push(
      this.warningEdgeMat,
      this.bollardCapMat,
      this.unitPilingGeo,
      this.curbBeamGeo,
      this.railPostGeo,
      this.railBarGeo,
      this.bollardPostGeo,
      this.bollardCapGeo,
      this.lipPlankGeo
    );
    this.sandMat = new THREE.MeshStandardMaterial({
      map: this.textures.sandColor,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.foamMat = new THREE.MeshBasicMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    // Player hero pelican & 3D trail ribbon
    this.playerRig = createPelicanRider(this.bikeColorHex, this.textures.contactShadow);
    this.scene.add(this.playerRig.root);

    this.playerRibbon = new TrailRibbon3D(this.trailColorHex, 110);
    this.scene.add(this.playerRibbon.mesh);

    // Ambient circling coastal seagulls (positioned off-axis to never obstruct forward sightline)
    for (let i = 0; i < 5; i++) {
      const g = createSeagullMesh();
      g.group.scale.setScalar(0.85 + (i % 3) * 0.14);
      this.scene.add(g.group);
      this.ambientGulls.push({
        group: g.group,
        leftWing: g.leftWing,
        rightWing: g.rightWing,
        offsetX: (i % 2 === 0 ? -1 : 1) * (8.5 + i * 2.2),
        offsetY: 6.2 + (i % 3) * 2.0,
        offsetZ: -16 - i * 18,
        speed: 0.55 + (i % 3) * 0.22,
        phase: i * 1.3,
      });
    }

    // High-altitude soaring oceanic Albatrosses (strictly off-axis & overhead for majestic coastal depth!)
    for (let i = 0; i < 3; i++) {
      const alba = createAlbatrossMesh();
      alba.group.scale.setScalar(1.08 + i * 0.16);
      this.scene.add(alba.group);
      const side = i % 2 === 0 ? 1 : -1;
      this.ambientAlbatrosses.push({
        group: alba.group,
        leftWing: alba.leftWing,
        rightWing: alba.rightWing,
        side,
        radiusX: 4.5 + i * 1.4,
        baseOffsetX: side * (16.5 + i * 3.8),
        offsetY: 11.2 + i * 2.0,
        offsetZ: -30 - i * 26,
        speed: 0.28 + i * 0.06,
        phase: i * 2.1,
      });
    }

    // Scurrying coastal beach crabs down on the sandy shoreline (far below boardwalk level!)
    for (let i = 0; i < 6; i++) {
      const crab = createCrabMesh();
      crab.scale.setScalar(0.78);
      this.scene.add(crab);
      const side = i % 2 === 0 ? -1 : 1;
      this.ambientBeachCrabs.push({
        mesh: crab,
        side,
        trackZ: 12 + i * 16,
        sandBaseOffset: 3.6 + (i % 3) * 1.25,
        dashAmp: 1.5 + (i % 2) * 0.85,
        dashSpeed: 1.5 + (i % 3) * 0.35,
        phase: i * 1.45,
      });
    }

    // Distant red-and-white sailboats out on the ocean
    for (let i = 0; i < 6; i++) {
      const boat = createSailboatMesh();
      boat.scale.setScalar(1.25 + (i % 2) * 0.35);
      boat.rotation.y = i % 2 === 0 ? 0.5 : -0.7;
      this.scene.add(boat);
      this.sailboats.push({
        group: boat,
        side: i % 2 === 0 ? 1 : -1,
        zOffset: -28 - i * 32,
        phase: i * 1.7,
      });
    }

    // Crisp wind streaks in the tropical sky (accelerated & angled during sudden gale!)
    const streakGeo = new THREE.BoxGeometry(0.06, 0.06, 3.2);
    this.windStreakMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.weatherDisposables.push(streakGeo, this.windStreakMat);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(streakGeo, this.windStreakMat);
      m.position.set((Math.random() - 0.5) * 24, 5 + Math.random() * 7, -Math.random() * 90);
      this.scene.add(m);
      this.windStreaks.push(m);
    }

    // Pooled particle InstancedMesh
    const pGeo = new THREE.SphereGeometry(0.14, 7, 7);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCapacity);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.particleCapacity; i++) {
      this.particleSlots.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 1,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Pooled Nitro luminous light-stream InstancedMesh (additive rear thruster ribbons/sparks)
    const nsGeo = new THREE.BoxGeometry(0.075, 0.075, 1.55);
    const nsMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.nitroStreakMesh = new THREE.InstancedMesh(nsGeo, nsMat, this.nitroStreakCapacity);
    this.nitroStreakMesh.frustumCulled = false;
    for (let i = 0; i < this.nitroStreakCapacity; i++) {
      this.nitroStreakSlots.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.35,
        scaleX: 1,
        scaleZ: 1,
        color: new THREE.Color(0x38e8ff),
      });
      _mat4.makeScale(0, 0, 0);
      this.nitroStreakMesh.setMatrixAt(i, _mat4);
      this.nitroStreakMesh.setColorAt(i, new THREE.Color(0x38e8ff));
    }
    this.nitroStreakMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.nitroStreakMesh);

    // Bouncing fish visual prop for "Slam! A fish bounced out"
    this.bouncedFishMesh = createFishMesh(1);
    this.bouncedFishMesh.visible = false;
    this.scene.add(this.bouncedFishMesh);

    // Restore persisted hat, accessory, bike type & track biome choices
    try {
      const savedHat = localStorage.getItem('pelicycle_hat_v1') as PelicanHatId | null;
      const unlocked = mergeUnlockedHats(this.achievementProgress, this.dailyQuestState);
      if (savedHat && unlocked.includes(savedHat)) {
        this.equippedHat = savedHat;
        this.playerRig.setHat(savedHat);
      }
      const savedAcc = localStorage.getItem('pelicycle_accessory_v1') as PelicanAccessoryId | null;
      const unlockedAccs = mergeUnlockedAccessories(this.achievementProgress, this.dailyQuestState);
      if (savedAcc && unlockedAccs.includes(savedAcc)) {
        this.equippedAccessory = savedAcc;
        this.playerRig.setAccessory(savedAcc);
      }
      const savedBike = localStorage.getItem('pelicycle_bike_v1') as BikeTypeId | null;
      if (savedBike === 'cruiser' || savedBike === 'nitro' || savedBike === 'aero' || savedBike === 'offroad') {
        this.bikeType = savedBike;
      }
      const savedTrack = localStorage.getItem('pelicycle_track_v1') as TrackThemeId | null;
      if (savedTrack === 'tropical' || savedTrack === 'volcano' || savedTrack === 'sakura' || savedTrack === 'glacier') {
        this.trackTheme = savedTrack;
      }
    } catch {
      // Ignore storage access errors
    }
    this.playerRig.setBikeType(this.bikeType);
    document.body.dataset.bike = this.bikeType;
    document.body.dataset.track = this.trackTheme;
    document.body.dataset.suddenEvent = 'none';

    // Lightweight 3D slanted rain streaks (visible only during rainy transitions/weather)
    this.rainPositions = new Float32Array(this.rainCount * 6);
    this.rainSeeds = new Float32Array(this.rainCount * 4);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainSeeds[i * 4 + 0] = (Math.random() - 0.5) * 38; // xOffset
      this.rainSeeds[i * 4 + 1] = Math.random() * 22; // y
      this.rainSeeds[i * 4 + 2] = -38 + Math.random() * 48; // zOffset
      this.rainSeeds[i * 4 + 3] = 26 + Math.random() * 14; // fall speed
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xd9f0ff,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
    this.weatherDisposables.push(this.rainGeo, this.rainMat);

    // Smooth radial-gradient low golden-hour sunset sun & soft atmospheric glow (zero concentric rings!)
    this.sunsetSunGroup = new THREE.Group();
    const sunCoreCanvas = document.createElement('canvas');
    sunCoreCanvas.width = 256;
    sunCoreCanvas.height = 256;
    const sunCoreCtx = sunCoreCanvas.getContext('2d')!;
    const coreGrad = sunCoreCtx.createRadialGradient(128, 128, 10, 128, 128, 126);
    coreGrad.addColorStop(0.0, 'rgba(255, 252, 232, 1)');
    coreGrad.addColorStop(0.32, 'rgba(255, 238, 178, 0.98)');
    coreGrad.addColorStop(0.46, 'rgba(255, 198, 112, 0.72)');
    coreGrad.addColorStop(0.68, 'rgba(255, 134, 78, 0.24)');
    coreGrad.addColorStop(1.0, 'rgba(255, 106, 68, 0)');
    sunCoreCtx.fillStyle = coreGrad;
    sunCoreCtx.fillRect(0, 0, 256, 256);
    const sunCoreTex = new THREE.CanvasTexture(sunCoreCanvas);
    sunCoreTex.colorSpace = THREE.SRGBColorSpace;

    const sunGlowCanvas = document.createElement('canvas');
    sunGlowCanvas.width = 256;
    sunGlowCanvas.height = 256;
    const sunGlowCtx = sunGlowCanvas.getContext('2d')!;
    const glowGrad = sunGlowCtx.createRadialGradient(128, 128, 4, 128, 128, 128);
    glowGrad.addColorStop(0.0, 'rgba(255, 200, 120, 0.55)');
    glowGrad.addColorStop(0.42, 'rgba(255, 132, 74, 0.24)');
    glowGrad.addColorStop(0.75, 'rgba(242, 92, 82, 0.08)');
    glowGrad.addColorStop(1.0, 'rgba(242, 92, 82, 0)');
    sunGlowCtx.fillStyle = glowGrad;
    sunGlowCtx.fillRect(0, 0, 256, 256);
    const sunGlowTex = new THREE.CanvasTexture(sunGlowCanvas);
    sunGlowTex.colorSpace = THREE.SRGBColorSpace;

    this.sunsetSunMat = new THREE.SpriteMaterial({
      map: sunCoreTex,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const sunSprite = new THREE.Sprite(this.sunsetSunMat);
    sunSprite.scale.set(42, 42, 1);

    this.sunsetGlowMat = new THREE.SpriteMaterial({
      map: sunGlowTex,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowSprite = new THREE.Sprite(this.sunsetGlowMat);
    glowSprite.scale.set(112, 112, 1);

    this.sunsetSunGroup.add(glowSprite, sunSprite);
    this.sunsetSunGroup.visible = false;
    this.scene.add(this.sunsetSunGroup);

    // Feathered golden reflection path across the ocean surface
    const shimmerCanvas = document.createElement('canvas');
    shimmerCanvas.width = 128;
    shimmerCanvas.height = 256;
    const shimmerCtx = shimmerCanvas.getContext('2d')!;
    const shimmerGrad = shimmerCtx.createRadialGradient(64, 118, 6, 64, 128, 118);
    shimmerGrad.addColorStop(0.0, 'rgba(255, 224, 146, 0.85)');
    shimmerGrad.addColorStop(0.45, 'rgba(255, 174, 96, 0.42)');
    shimmerGrad.addColorStop(0.82, 'rgba(255, 132, 76, 0.1)');
    shimmerGrad.addColorStop(1.0, 'rgba(255, 132, 76, 0)');
    shimmerCtx.fillStyle = shimmerGrad;
    shimmerCtx.fillRect(0, 0, 128, 256);
    const shimmerTex = new THREE.CanvasTexture(shimmerCanvas);
    shimmerTex.colorSpace = THREE.SRGBColorSpace;

    const shimmerGeo = new THREE.PlaneGeometry(58, 220);
    shimmerGeo.rotateX(-Math.PI / 2);
    this.sunsetWaterShimmerMat = new THREE.MeshBasicMaterial({
      map: shimmerTex,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sunsetWaterShimmer = new THREE.Mesh(shimmerGeo, this.sunsetWaterShimmerMat);
    this.sunsetWaterShimmer.visible = false;
    this.scene.add(this.sunsetWaterShimmer);
    this.weatherDisposables.push(
      sunCoreTex,
      sunGlowTex,
      shimmerTex,
      this.sunsetSunMat,
      this.sunsetGlowMat,
      shimmerGeo,
      this.sunsetWaterShimmerMat
    );

    // Apply initial sunny weather lighting & sky dome gradient
    this.applyWeatherLighting(WEATHER_PRESETS.sunny, true);
    document.body.dataset.weather = this.weatherState.target;

    // Initial state & world chunks
    this.callbacks.onInitProgress?.(72, '正在铺设阳光木栈道与海域…');
    this.rider = createInitialRiderState(this.trackSeed, this.bikeType, this.getActiveTheme());
    this.rebuildWorld(this.trackSeed);
    this.syncPlayerVisual(0.016);
    this.updateAmbientWorld(0.016);
    this.updateCamera(0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Input & resize bindings
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Paint frame 0 immediately so the live 3D tropical world appears on first paint
    this.renderer.render(this.scene, this.camera);

    // Start loop
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
    this.pushHudSnapshot(true);
    this.callbacks.onInitProgress?.(100, '准备就绪，迎着海风出发！');
    this.callbacks.onReady?.();
  }

  public setCustomization(bikeHex: string, trailHex: string) {
    this.bikeColorHex = bikeHex;
    this.trailColorHex = trailHex;
    this.playerRig.setBikeColor(bikeHex);
    this.playerRibbon.setColor(trailHex);
  }

  public setEquippedHat(hat: PelicanHatId) {
    const unlocked = mergeUnlockedHats(this.achievementProgress, this.dailyQuestState);
    if (!unlocked.includes(hat)) return;
    this.equippedHat = hat;
    this.playerRig.setHat(hat);
    try {
      localStorage.setItem('pelicycle_hat_v1', hat);
    } catch {
      // Ignore
    }
    this.pushHudSnapshot(true);
  }

  public setEquippedAccessory(acc: PelicanAccessoryId) {
    const unlocked = mergeUnlockedAccessories(this.achievementProgress, this.dailyQuestState);
    if (!unlocked.includes(acc)) return;
    this.equippedAccessory = acc;
    this.playerRig.setAccessory(acc);
    try {
      localStorage.setItem('pelicycle_accessory_v1', acc);
    } catch {
      // Ignore
    }
    this.pushHudSnapshot(true);
  }

  public claimDailyQuest(questId: string): DailyQuestReward | null {
    const res = claimDailyQuestReward(this.dailyQuestState, questId);
    if (!res.claimedReward) return null;
    this.dailyQuestState = res.nextState;
    saveDailyQuestState(this.dailyQuestState);
    this.sound.playAchievement();
    // Auto-equip the freshly claimed limited outfit so player immediately sees it in 3D!
    if (res.claimedReward.kind === 'hat') {
      this.setEquippedHat(res.claimedReward.id);
    } else {
      this.setEquippedAccessory(res.claimedReward.id);
    }
    return res.claimedReward;
  }

  public claimDailyBonus(): DailyQuestReward | null {
    const res = claimDailyAllClearBonus(this.dailyQuestState);
    if (!res.claimedReward) return null;
    this.dailyQuestState = res.nextState;
    saveDailyQuestState(this.dailyQuestState);
    this.sound.playAchievement();
    if (res.claimedReward.kind === 'hat') {
      this.setEquippedHat(res.claimedReward.id);
    } else {
      this.setEquippedAccessory(res.claimedReward.id);
    }
    return res.claimedReward;
  }

  public triggerSuddenWeatherEvent(kind: SuddenWeatherEventKind, windDir: -1 | 1 = 1) {
    this.currentEventMods = forceSuddenWeatherEvent(this.suddenEventState, kind, windDir, 10.5);
    document.body.dataset.suddenEvent = this.suddenEventState.activeKind;
    const nowMs = performance.now();
    if (kind === 'gale') {
      this.calloutBanner = {
        kind: 'weather',
        title: '强风来袭! GALE!',
        subtitle: windDir > 0 ? '侧向强风右推 · 稳住龙头!' : '侧向强风左推 · 稳住龙头!',
        expiresAt: nowMs + 2200,
      };
    } else if (kind === 'fog') {
      this.calloutBanner = {
        kind: 'weather',
        title: '海滨迷雾! SEA FOG!',
        subtitle: '能见度骤降 · 留意前方路况!',
        expiresAt: nowMs + 2200,
      };
    }
    this.applyWeatherLighting(this.currentWeatherLighting, false);
    this.pushHudSnapshot(true);
  }

  private getActiveTheme(): TrackThemeId {
    return this.mode === 'multiplayer' ? 'tropical' : this.trackTheme;
  }

  public setBikeType(bike: BikeTypeId) {
    this.bikeType = bike;
    this.rider.bikeType = bike;
    this.playerRig.setBikeType(bike);
    document.body.dataset.bike = bike;
    try {
      localStorage.setItem('pelicycle_bike_v1', bike);
    } catch {
      // Ignore
    }
    this.pushHudSnapshot(true);
  }

  public cycleBikeType(): BikeTypeId {
    this.sound.unlock();
    const next = getNextBikeType(this.bikeType);
    this.setBikeType(next);
    return next;
  }

  public setTrackTheme(theme: TrackThemeId) {
    this.trackTheme = theme;
    document.body.dataset.track = theme;
    try {
      localStorage.setItem('pelicycle_track_v1', theme);
    } catch {
      // Ignore
    }
    this.applyWeatherLighting(this.currentWeatherLighting, true);
    if (this.phase === 'title' || this.phase === 'lobby') {
      this.resetRunState();
    } else if (this.mode === 'solo') {
      this.rebuildWorld(this.trackSeed);
      this.syncPlayerVisual(0.016);
    }
    this.pushHudSnapshot(true);
  }

  public cycleTrackTheme(): TrackThemeId {
    this.sound.unlock();
    const next = getNextTrackTheme(this.trackTheme);
    this.setTrackTheme(next);
    return next;
  }

  public triggerSkill() {
    if (this.phase === 'playing') {
      this.skillQueued = true;
    }
  }

  public setSkillCharge(value: number) {
    this.rider.skillCharge = Math.max(0, Math.min(100, value));
    this.pushHudSnapshot(true);
  }

  public setWeather(condition: WeatherCondition, instant = false) {
    const sample = setWeatherCycleTarget(this.weatherState, condition, instant);
    document.body.dataset.weather = this.weatherState.target;
    this.applyWeatherLighting(sample, true);
    if (this.rainLines.visible) {
      this.updateRainGeometry(
        0.016,
        this.rider.x,
        getTrackElevation(this.rider.z, this.trackSeed, this.getActiveTheme()),
        -this.rider.z
      );
    }
    this.pushHudSnapshot(true);
  }

  public cycleWeather(instant = false): WeatherCondition {
    this.sound.unlock();
    const next = getNextWeather(this.weatherState.target);
    this.setWeather(next, instant);
    this.sound.triggerWeatherTransitionCue(next);
    return next;
  }

  public getWeather(): WeatherCondition {
    return this.weatherState.target;
  }

  private updateSkyTexture(sample: WeatherLightingSample) {
    const grad = this.skyCtx.createLinearGradient(0, 0, 0, 256);
    const upperHorizon = {
      r: sample.skyMid.r * 0.32 + sample.skyHorizon.r * 0.68,
      g: sample.skyMid.g * 0.32 + sample.skyHorizon.g * 0.68,
      b: sample.skyMid.b * 0.32 + sample.skyHorizon.b * 0.68,
    };
    grad.addColorStop(0.0, rgbToCss(sample.skyZenith));
    grad.addColorStop(0.28, rgbToCss(sample.skyMid));
    grad.addColorStop(0.45, rgbToCss(upperHorizon));
    grad.addColorStop(0.52, rgbToCss(sample.skyHorizon));
    grad.addColorStop(1.0, rgbToCss(sample.skyNadir));
    this.skyCtx.fillStyle = grad;
    this.skyCtx.fillRect(0, 0, 4, 256);
    this.skyTex.needsUpdate = true;
  }

  private applyWeatherLighting(sample: WeatherLightingSample, updateSky: boolean, forceSky = false) {
    this.currentWeatherLighting = sample;
    const biome = getTrackTheme(this.getActiveTheme()).palette;
    const fogAlpha = this.suddenEventState.activeKind === 'fog' ? this.suddenEventState.intensity : 0;

    const baseBgR = sample.bgColor.r * biome.skyAccentTint.r;
    const baseBgG = sample.bgColor.g * biome.skyAccentTint.g;
    const baseBgB = sample.bgColor.b * biome.skyAccentTint.b;
    const baseFogR = sample.fogColor.r * biome.skyAccentTint.r;
    const baseFogG = sample.fogColor.g * biome.skyAccentTint.g;
    const baseFogB = sample.fogColor.b * biome.skyAccentTint.b;

    if (fogAlpha > 0.005 && this.currentEventMods.fogNearOverride !== null && this.currentEventMods.fogFarOverride !== null) {
      const mistR = 0.84;
      const mistG = 0.92;
      const mistB = 0.95;
      this.sceneBgColor.setRGB(
        baseBgR + (mistR - baseBgR) * fogAlpha * 0.78,
        baseBgG + (mistG - baseBgG) * fogAlpha * 0.78,
        baseBgB + (mistB - baseBgB) * fogAlpha * 0.78
      );
      this.sceneFog.color.setRGB(
        baseFogR + (mistR - baseFogR) * fogAlpha * 0.88,
        baseFogG + (mistG - baseFogG) * fogAlpha * 0.88,
        baseFogB + (mistB - baseFogB) * fogAlpha * 0.88
      );
      this.sceneFog.near =
        sample.fogNear + (this.currentEventMods.fogNearOverride - sample.fogNear) * fogAlpha;
      this.sceneFog.far =
        sample.fogFar + (this.currentEventMods.fogFarOverride - sample.fogFar) * fogAlpha;
    } else {
      this.sceneBgColor.setRGB(baseBgR, baseBgG, baseBgB);
      this.sceneFog.color.setRGB(baseFogR, baseFogG, baseFogB);
      this.sceneFog.near = sample.fogNear;
      this.sceneFog.far = sample.fogFar;
    }

    this.sunLight.color.setRGB(sample.sunColor.r, sample.sunColor.g, sample.sunColor.b);
    this.sunLight.intensity = sample.sunIntensity * (1 - fogAlpha * 0.25);

    this.hemiLight.color.setRGB(sample.hemiSkyColor.r, sample.hemiSkyColor.g, sample.hemiSkyColor.b);
    this.hemiLight.groundColor.setRGB(
      sample.hemiGroundColor.r,
      sample.hemiGroundColor.g,
      sample.hemiGroundColor.b
    );
    this.hemiLight.intensity = sample.hemiIntensity;

    this.rimLight.color.setRGB(sample.rimColor.r, sample.rimColor.g, sample.rimColor.b);
    this.rimLight.intensity = sample.rimIntensity;

    this.scene.environmentIntensity = sample.environmentIntensity;
    this.renderer.toneMappingExposure = sample.exposure;

    this.oceanMat.color.setRGB(
      sample.oceanTint.r * biome.oceanTint.r,
      sample.oceanTint.g * biome.oceanTint.g,
      sample.oceanTint.b * biome.oceanTint.b
    );
    this.oceanMat.roughness = sample.oceanRoughness;
    this.woodMat.color.setRGB(biome.woodTint.r, biome.woodTint.g, biome.woodTint.b);
    this.woodMat.roughness = sample.woodRoughness;
    this.woodDarkMat.color.setHex(biome.woodDarkHex);
    this.whiteRailMat.color.setHex(biome.railHex);
    this.sandMat.color.setRGB(
      sample.sandTint.r * biome.sandTint.r,
      sample.sandTint.g * biome.sandTint.g,
      sample.sandTint.b * biome.sandTint.b
    );
    this.foamMat.color.setHex(biome.foamHex);

    this.rainMat.opacity = sample.rainOpacity;
    this.rainLines.visible = sample.rainOpacity > 0.02;

    this.sunsetSunMat.opacity = sample.sunsetDiscOpacity;
    this.sunsetGlowMat.opacity = sample.sunsetDiscOpacity * 0.9;
    this.sunsetSunGroup.visible = sample.sunsetDiscOpacity > 0.02;

    this.sunsetWaterShimmerMat.opacity = sample.sunsetDiscOpacity * 0.65;
    this.sunsetWaterShimmer.visible = sample.sunsetDiscOpacity > 0.02;

    if (updateSky) {
      const now = performance.now();
      if (forceSky || now - this.lastSkyTexUpdateMs >= 120) {
        this.lastSkyTexUpdateMs = now;
        this.updateSkyTexture(sample);
      }
    }
  }

  private updateRainGeometry(dt: number, playerSceneX: number, deckY: number, playerSceneZ: number) {
    const pos = this.rainPositions;
    const seeds = this.rainSeeds;
    for (let i = 0; i < this.rainCount; i++) {
      const sIdx = i * 4;
      let y = seeds[sIdx + 1] - seeds[sIdx + 3] * dt;
      if (y < -1.5) {
        y = 19 + Math.random() * 4;
        seeds[sIdx + 0] = (Math.random() - 0.5) * 38;
        seeds[sIdx + 2] = -38 + Math.random() * 48;
      }
      seeds[sIdx + 1] = y;

      const x = playerSceneX + seeds[sIdx + 0];
      const worldY = deckY + y;
      const z = playerSceneZ + seeds[sIdx + 2];

      const pIdx = i * 6;
      pos[pIdx + 0] = x;
      pos[pIdx + 1] = worldY;
      pos[pIdx + 2] = z;
      pos[pIdx + 3] = x - 0.22;
      pos[pIdx + 4] = worldY - 1.45;
      pos[pIdx + 5] = z + 0.18;
    }
    const attr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startSoloRide() {
    this.spectating = false;
    this.spectateTargetId = null;
    this.playerRig.root.visible = true;
    this.playerRibbon.mesh.visible = true;
    this.mode = 'solo';
    this.trackSeed = Math.floor(1000 + Math.random() * 900000);
    this.raceGoal = DEFAULT_RACE_GOAL;
    this.clearRivals();
    this.resetRunState();
    this.setPhase('playing');
  }

  public openLobby() {
    this.spectating = false;
    this.spectateTargetId = null;
    this.playerRig.root.visible = true;
    this.playerRibbon.mesh.visible = true;
    this.setPhase('lobby');
  }

  public returnToTitle() {
    this.spectating = false;
    this.spectateTargetId = null;
    this.playerRig.root.visible = true;
    this.playerRibbon.mesh.visible = true;
    this.mode = 'solo';
    this.clearRivals();
    this.resetRunState();
    this.setPhase('title');
  }

  public enterMultiplayerCountdown(trackSeed: number, raceGoal: number, countdown: number, startX?: number) {
    this.spectating = false;
    this.spectateTargetId = null;
    this.playerRig.root.visible = true;
    this.playerRibbon.mesh.visible = true;
    this.mode = 'multiplayer';
    this.trackSeed = trackSeed;
    this.raceGoal = raceGoal;
    this.countdownValue = countdown;
    this.applyWeatherLighting(this.currentWeatherLighting, true);
    this.resetRunState(startX);
    this.buildFinishArch();
    this.setPhase('countdown');
    this.sound.playCountdown(false);
  }

  public enterSpectatorMode(
    trackSeed: number,
    raceGoal: number,
    status: 'countdown' | 'racing',
    countdown = 0
  ) {
    const seedChanged = !this.spectating || this.trackSeed !== trackSeed || this.raceGoal !== raceGoal;
    this.mode = 'multiplayer';
    this.spectating = true;
    this.trackSeed = trackSeed;
    this.raceGoal = raceGoal;
    this.countdownValue = countdown;
    this.playerRig.root.visible = false;
    this.playerRibbon.mesh.visible = false;
    if (seedChanged) {
      this.applyWeatherLighting(this.currentWeatherLighting, true);
      this.resetRunState();
      this.playerRig.root.visible = false;
      this.playerRibbon.mesh.visible = false;
      this.buildFinishArch();
    }
    const focus = this.getSpectateFocus();
    if (focus) {
      this.ensureChunksAround(focus.z, Infinity);
    }
    this.setPhase(status === 'countdown' ? 'countdown' : 'playing');
    this.pushHudSnapshot(true);
  }

  public setSpectateTarget(playerId: string | null) {
    this.spectateTargetId = playerId;
    if (this.spectating) {
      const focus = this.getSpectateFocus();
      if (focus) {
        this.ensureChunksAround(focus.z, Infinity);
      }
      this.pushHudSnapshot(true);
    }
  }

  public isSpectating(): boolean {
    return this.spectating;
  }

  public getCameraMode(): CameraModeId {
    return this.cameraMode;
  }

  public setCameraMode(mode: CameraModeId) {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    saveCameraMode(mode);
    if (!this.spectating) {
      const hideInFp =
        mode === 'firstperson' && (this.phase === 'playing' || this.phase === 'countdown');
      this.playerRig.root.visible = !hideInFp;
    }
    this.pushHudSnapshot(true);
  }

  public cycleCameraMode(): CameraModeId {
    const next = getNextCameraMode(this.cameraMode);
    this.setCameraMode(next);
    return next;
  }

  private getSpectateFocus(): { id: string; x: number; z: number; y: number } | null {
    const roster = buildSpectatorRoster(this.rivalSnapshots, this.raceGoal);
    const target = resolveSpectatorTarget(roster, this.spectateTargetId);
    if (!target) return null;
    this.spectateTargetId = target.id;
    const vis = this.rivalVisuals.get(target.id);
    if (vis) {
      return { id: target.id, x: vis.smoothX, z: vis.smoothZ, y: vis.smoothY };
    }
    return { id: target.id, x: target.x, z: target.z, y: target.y };
  }

  public updateMultiplayerCountdown(countdown: number) {
    this.countdownValue = countdown;
    this.sound.playCountdown(false);
    this.pushHudSnapshot(true);
  }

  public startMultiplayerRace() {
    this.countdownValue = 0;
    this.sound.playCountdown(true);
    this.setPhase('playing');
    this.captureReplayFrame(true, 0);
  }

  public finishMultiplayerRace() {
    this.captureReplayFrame(true, 0);
    if (this.phase !== 'gameover') {
      this.setPhase('gameover');
      this.sound.playFinish(this.spectating ? true : this.rider.finished);
    } else {
      this.pushHudSnapshot(true);
    }
  }

  private captureReplayFrame(force = false, dt = 0) {
    if (this.mode !== 'multiplayer') return;
    this.replaySampleAccum += dt;
    if (!force && this.replaySampleAccum < 0.22) return;
    this.replaySampleAccum = 0;

    const MAX_REPLAY_FRAMES = 600;
    if (!force && this.replayFrames.length >= MAX_REPLAY_FRAMES) return;

    const riders: ReplayRiderSample[] = [];
    if (!this.spectating) {
      riders.push({
        id: '__local__',
        x: this.rider.x,
        z: this.rider.z,
        y: this.rider.y,
        speed: this.rider.speed,
        fish: this.rider.fishCount,
        alive: this.rider.alive,
        dnf: this.rider.dnf,
        finished: this.rider.finished,
        finishTime: this.rider.finishTime,
      });
      if (!this.replayRidersMeta.has('__local__')) {
        this.replayRidersMeta.set('__local__', {
          id: '__local__',
          name: '你',
          color: '#f46b55',
          isLocal: true,
          isBot: false,
        });
      }
    }

    for (const r of this.rivalSnapshots) {
      riders.push({
        id: r.id,
        x: r.x,
        z: r.z,
        y: r.y,
        speed: r.speed,
        fish: r.fish,
        alive: r.alive,
        dnf: Boolean(r.dnf || !r.alive),
        finished: r.finished,
        finishTime: r.finishTime,
      });
      this.replayRidersMeta.set(r.id, {
        id: r.id,
        name: r.name,
        color: r.color,
        isLocal: false,
        isBot: r.isBot,
      });
    }

    if (riders.length === 0) return;

    const lastT =
      this.replayFrames.length > 0
        ? this.replayFrames[this.replayFrames.length - 1].t
        : -1;
    const t = Math.max(this.replayElapsed, lastT < 0 ? 0 : lastT + (force ? 0.05 : 0.01));
    const frame: ReplayFrame = { t, riders };

    if (this.replayFrames.length >= MAX_REPLAY_FRAMES) {
      this.replayFrames[this.replayFrames.length - 1] = frame;
    } else {
      this.replayFrames.push(frame);
    }
  }

  public getMultiplayerReplayRecording(
    localName: string,
    localColor: string
  ): RaceReplayRecording {
    const activeTheme = this.getActiveTheme();

    if (this.replayFrames.length >= 3) {
      const metaMap = new Map<string, ReplayRiderMeta>();
      for (const meta of this.replayRidersMeta.values()) {
        if (meta.id === '__local__') {
          metaMap.set('__local__', {
            id: '__local__',
            name: `${localName} (你)`,
            color: localColor,
            isLocal: true,
            isBot: false,
          });
        } else {
          metaMap.set(meta.id, { ...meta });
        }
      }
      for (const r of this.rivalSnapshots) {
        if (!metaMap.has(r.id)) {
          metaMap.set(r.id, {
            id: r.id,
            name: r.name,
            color: r.color,
            isLocal: false,
            isBot: r.isBot,
          });
        }
      }
      const duration = Math.max(
        1.2,
        this.replayFrames[this.replayFrames.length - 1].t
      );
      return {
        trackSeed: this.trackSeed,
        trackTheme: activeTheme,
        raceGoal: this.raceGoal,
        duration,
        riders: Array.from(metaMap.values()),
        frames: this.replayFrames.map((f) => ({
          t: f.t,
          riders: f.riders.map((s) => ({ ...s })),
        })),
      };
    }

    return buildReplayRecordingFromTrails({
      trackSeed: this.trackSeed,
      trackTheme: activeTheme,
      raceGoal: this.raceGoal,
      elapsedTime: Math.max(this.replayElapsed, this.rider.elapsedTime, 4),
      spectating: this.spectating,
      localRider: {
        name: `${localName} (你)`,
        color: localColor,
        z: this.rider.z,
        x: this.rider.x,
        y: this.rider.y,
        speed: this.rider.speed,
        fish: this.rider.fishCount,
        alive: this.rider.alive,
        dnf: this.rider.dnf,
        finished: this.rider.finished,
        finishTime: this.rider.finishTime,
        trail: this.trail,
      },
      rivals: this.rivalSnapshots,
    });
  }

  public setRivals(rivals: RivalSnapshot[]) {
    this.rivalSnapshots = rivals;
    const activeIds = new Set<string>();

    for (const r of rivals) {
      activeIds.add(r.id);
      let vis = this.rivalVisuals.get(r.id);
      if (!vis) {
        const rig = createPelicanRider(r.color, this.textures.contactShadow);
        const ribbon = new TrailRibbon3D(r.color, 70);
        this.scene.add(rig.root);
        this.scene.add(ribbon.mesh);
        vis = {
          rig,
          ribbon,
          smoothX: r.x,
          smoothZ: r.z,
          smoothY: r.y,
          smoothLean: r.lean,
          pedalPhase: 0,
        };
        this.rivalVisuals.set(r.id, vis);
      } else {
        vis.rig.setBikeColor(r.color);
        vis.ribbon.setColor(r.color);
      }
    }

    for (const [id, vis] of this.rivalVisuals.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(vis.rig.root);
        this.scene.remove(vis.ribbon.mesh);
        vis.ribbon.dispose();
        this.rivalVisuals.delete(id);
      }
    }
  }

  public pause() {
    if (this.phase === 'playing' && this.mode === 'solo') {
      this.clearHeldInputs();
      this.setPhase('paused');
    }
  }

  public resume() {
    if (this.phase === 'paused') {
      this.clearHeldInputs();
      this.setPhase('playing');
    }
  }

  public setTouchSteer(dir: 'left' | 'right', active: boolean) {
    if (active) {
      this.sound.unlock();
    }
    if (dir === 'left') {
      this.touchSteerLeft = active && this.phase === 'playing';
    } else {
      this.touchSteerRight = active && this.phase === 'playing';
    }
  }

  public setTouchJump(active: boolean) {
    if (active) {
      this.sound.unlock();
      if (this.phase === 'playing') {
        this.jumpQueued = true;
        this.jumpHeld = true;
      }
    } else {
      this.jumpHeld = false;
    }
  }

  public triggerJump() {
    if (this.phase === 'playing') {
      this.jumpQueued = true;
      this.jumpHeld = true;
      window.setTimeout(() => {
        this.jumpHeld = false;
      }, 150);
    }
  }

  private setPhase(next: GamePhase) {
    this.phase = next;
    document.body.dataset.state =
      next === 'countdown' || next === 'lobby' ? next : next;
    if (next === 'playing') {
      this.clearHeldInputs();
      this.lastTimestamp = performance.now();
      this.sound.startBgm();
    } else {
      this.sound.stopBgm();
    }
    this.pushHudSnapshot(true);
  }

  private clearHeldInputs() {
    this.keys.clear();
    this.touchSteerLeft = false;
    this.touchSteerRight = false;
    this.jumpQueued = false;
    this.jumpHeld = false;
    this.skillQueued = false;
    this.pointerActive = false;
    this.activePointerId = null;
    this.pointerSteerVel = 0;
  }

  private clearRivals() {
    for (const vis of this.rivalVisuals.values()) {
      this.scene.remove(vis.rig.root);
      this.scene.remove(vis.ribbon.mesh);
      vis.ribbon.dispose();
    }
    this.rivalVisuals.clear();
    this.rivalSnapshots = [];
    if (this.finishArch) {
      this.scene.remove(this.finishArch);
      this.finishArch = null;
    }
  }

  private resetRunState(startX?: number) {
    const activeTheme = this.getActiveTheme();
    this.suddenEventState = createSuddenWeatherEventState();
    this.currentEventMods = NEUTRAL_WEATHER_EVENT_MODIFIERS;
    document.body.dataset.suddenEvent = 'none';
    this.applyWeatherLighting(this.currentWeatherLighting, true, true);
    this.rider = createInitialRiderState(this.trackSeed, this.bikeType, activeTheme);
    if (typeof startX === 'number') {
      this.rider.x = startX;
    }
    this.trail = [
      { x: this.rider.x, z: 0, y: 0, speed: this.rider.speed, t: 0 },
    ];
    this.replayFrames = [];
    this.replaySampleAccum = 0;
    this.replayElapsed = 0;
    this.replayRidersMeta.clear();
    this.dailyLastDistanceInt = 0;
    this.dailyLastFish = 0;
    this.dailyLastRampJumps = 0;
    this.dailyLastGapsCleared = 0;
    this.delayedStamina = 100;
    this.levelBanner = null;
    this.calloutBanner = null;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.engineOffTrackWatchdog = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.currentWingSpread = 0;
    this.skillQueued = false;
    this.nitroSparkAccum = 0;
    for (let i = 0; i < this.nitroStreakCapacity; i++) {
      this.nitroStreakSlots[i].active = false;
      _mat4.makeScale(0, 0, 0);
      this.nitroStreakMesh.setMatrixAt(i, _mat4);
    }
    this.nitroStreakMesh.instanceMatrix.needsUpdate = true;
    this.bouncedFishState.active = false;
    this.bouncedFishMesh.visible = false;
    this.playerRibbon.clear();
    this.playerRig.setBikeType(this.bikeType);
    this.playerRig.setSkillVisual(getBikePreset(this.bikeType).skillKind, false, 0);
    this.playerRig.setHitFlash(false);
    this.playerRig.setGoldenMode(false);
    for (let i = 0; i < this.ambientBeachCrabs.length; i++) {
      this.ambientBeachCrabs[i].trackZ = 12 + i * 16;
    }

    this.rebuildWorld(this.trackSeed);
    this.syncPlayerVisual(0.016);

    // Snap chase camera cleanly behind spawn
    const deckY = getTrackElevation(0, this.trackSeed, activeTheme);
    this.camPos.set(this.rider.x, deckY + 5.1, 6.9);
    this.camLook.set(this.rider.x, deckY + 1.5, -18);
  }

  /**
   * Explicitly resets the rider to the nearest safe boardwalk centerline point
   * (skipping any open gap) with brief recovery invulnerability.
   */
  public recoverRiderToNearestTrackPoint() {
    const theme = this.getActiveTheme();
    const safePt = findNearestSafeTrackPoint(this.rider.z, this.trackSeed, theme);
    this.rider.z = safePt.z;
    this.rider.x = safePt.x;
    this.rider.y = 0.42;
    this.rider.vy = 2.6;
    this.rider.vx = 0;
    this.rider.lean = 0;
    this.rider.steerAngle = 0;
    this.rider.fallingInGap = false;
    this.rider.grounded = false;
    this.rider.offTrackTimer = 0;
    this.rider.speed = Math.max(8.5, this.rider.speed * 0.56);
    this.rider.hitFlashTimer = 0.45;
    this.rider.invulnTimer = 1.2;
    this.engineOffTrackWatchdog = 0;
  }

  private rebuildWorld(seed: number) {
    for (const chunk of this.chunks.values()) {
      this.disposeChunk(chunk);
    }
    this.chunks.clear();
    this.ensureChunksAround(0, Infinity);
    if (this.mode === 'multiplayer') {
      this.buildFinishArch();
    }
    void seed;
  }

  private buildFinishArch() {
    if (this.finishArch) {
      this.scene.remove(this.finishArch);
      this.finishArch = null;
    }
    const arch = new THREE.Group();
    const theme = this.getActiveTheme();
    const cx = getTrackCenterX(this.raceGoal, this.trackSeed, theme);
    const cy = getTrackElevation(this.raceGoal, this.trackSeed, theme);
    const w = getTrackWidth(this.raceGoal, this.trackSeed, theme);

    const postMat = new THREE.MeshStandardMaterial({ color: 0xf05d4e, roughness: 0.45 });
    const bannerMat = new THREE.MeshStandardMaterial({
      map: this.textures.barricadeColor,
      color: 0xffffff,
      roughness: 0.4,
    });

    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.2, 10), postMat);
      post.position.set(side * (w * 0.5 + 0.2), 2.6, 0);
      arch.add(post);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 1.05, 0.32), bannerMat);
    topBar.position.set(0, 4.9, 0);
    arch.add(topBar);

    arch.position.set(cx, cy, -this.raceGoal);
    this.scene.add(arch);
    this.finishArch = arch;
  }

  private disposeChunk(chunk: ChunkRecord) {
    this.scene.remove(chunk.group);
    for (const g of chunk.disposables) {
      g.dispose();
    }
  }

  private ensureChunksAround(playerZ: number, maxNewPerFrame = 1) {
    const currentSeg = Math.floor(playerZ / SEGMENT_LENGTH);
    const minSeg = currentSeg - 2;
    const maxSeg = currentSeg + 8;

    for (const [idx, chunk] of this.chunks.entries()) {
      if (idx < minSeg || idx > maxSeg) {
        this.disposeChunk(chunk);
        this.chunks.delete(idx);
      }
    }

    let created = 0;
    for (let idx = minSeg; idx <= maxSeg; idx++) {
      if (!this.chunks.has(idx)) {
        const chunk = this.buildChunk(idx);
        this.chunks.set(idx, chunk);
        this.scene.add(chunk.group);
        created += 1;
        if (created >= maxNewPerFrame) break;
      }
    }
  }

  /**
   * Build one 20m tropical peninsula & elevated wooden boardwalk chunk,
   * complete with curving cedar plank geometry, side railings, pilings,
   * golden beach sand, surf foam, palms, umbrellas, loungers, cabanas,
   * fish trails, and hazards!
   */
  private buildChunk(segmentIndex: number): ChunkRecord {
    const group = new THREE.Group();
    const disposables: THREE.BufferGeometry[] = [];
    const zStart = segmentIndex * SEGMENT_LENGTH;
    const steps = 10;
    const theme = this.getActiveTheme();

    const zEnd = zStart + SEGMENT_LENGTH;
    const gap = getSegmentGap(segmentIndex, this.trackSeed, theme);

    // Helper: build a continuous wooden plank strip between [subStart, subEnd]
    const addDeckStrip = (subStart: number, subEnd: number) => {
      if (subEnd - subStart < 0.35) return;
      const subSteps = Math.max(3, Math.ceil((subEnd - subStart) / 1.8));
      const dPos: number[] = [];
      const dUvs: number[] = [];
      const dIdx: number[] = [];

      for (let s = 0; s <= subSteps; s++) {
        const z = subStart + (s / subSteps) * (subEnd - subStart);
        const sceneZ = -z;
        const cx = getTrackCenterX(z, this.trackSeed, theme);
        const deckY = getTrackElevation(z, this.trackSeed, theme);
        const halfW = getTrackWidth(z, this.trackSeed, theme) * 0.5;
        dPos.push(cx - halfW, deckY, sceneZ);
        dPos.push(cx + halfW, deckY, sceneZ);
        const vCoord = z * 0.35;
        dUvs.push(0, vCoord, 1, vCoord);
        if (s < subSteps) {
          const base = s * 2;
          dIdx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }

      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
      dGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUvs, 2));
      dGeo.setIndex(dIdx);
      dGeo.computeVertexNormals();
      disposables.push(dGeo);

      const dMesh = new THREE.Mesh(dGeo, this.woodMat);
      dMesh.receiveShadow = true;
      group.add(dMesh);
    };

    if (gap) {
      // Split wooden boardwalk cleanly around the open chasm!
      addDeckStrip(zStart, gap.zStart);
      addDeckStrip(gap.zEnd, zEnd);

      // Pooled high-visibility coral/white warning edge planks & amber bollards on both lips of the gap
      for (const lipZ of [gap.zStart, gap.zEnd]) {
        const lx = getTrackCenterX(lipZ, this.trackSeed, theme);
        const ly = getTrackElevation(lipZ, this.trackSeed, theme);
        const lw = getTrackWidth(lipZ, this.trackSeed, theme);
        const yaw = -Math.atan(getTrackSlopeX(lipZ, this.trackSeed, theme));

        const lipPlank = new THREE.Mesh(this.lipPlankGeo, this.warningEdgeMat);
        lipPlank.scale.set(lw + 0.16, 1, 1);
        lipPlank.position.set(lx, ly - 0.02, -lipZ);
        lipPlank.rotation.y = yaw;
        group.add(lipPlank);

        // Takeoff lip gets twin caution bollards so players spot the gap well in advance
        if (lipZ === gap.zStart) {
          for (const side of [-1, 1]) {
            const post = new THREE.Mesh(this.bollardPostGeo, this.whiteRailMat);
            post.position.set(lx + side * (lw * 0.5 + 0.08), ly + 0.52, -lipZ + 0.15);
            group.add(post);

            const cap = new THREE.Mesh(this.bollardCapGeo, this.bollardCapMat);
            cap.position.set(lx + side * (lw * 0.5 + 0.08), ly + 1.12, -lipZ + 0.15);
            group.add(cap);
          }
        }
      }
    } else {
      addDeckStrip(zStart, zEnd);
    }

    // 2. Curved Biome Peninsula Island Strip (sloped banks into ocean)
    const sandPos: number[] = [];
    const sandUvs: number[] = [];
    const sandIdx: number[] = [];

    // 3. Surf foam strips on left/right waterline
    const foamPos: number[] = [];
    const foamIdx: number[] = [];

    for (let s = 0; s <= steps; s++) {
      const z = zStart + (s / steps) * SEGMENT_LENGTH;
      const sceneZ = -z;
      const cx = getTrackCenterX(z, this.trackSeed, theme);
      const islHalf = getIslandHalfWidth(z, this.trackSeed);

      // Sand cross-section: 5 vertices (outerL underwater, shoreL, center high sand, shoreR, outerR underwater)
      sandPos.push(cx - islHalf - 3.6, -0.55, sceneZ);
      sandPos.push(cx - islHalf * 0.85, 0.28, sceneZ);
      sandPos.push(cx, 0.55, sceneZ);
      sandPos.push(cx + islHalf * 0.85, 0.28, sceneZ);
      sandPos.push(cx + islHalf + 3.6, -0.55, sceneZ);
      const sv = z * 0.08;
      sandUvs.push(0, sv, 0.22, sv, 0.5, sv, 0.78, sv, 1, sv);

      // Surf foam ribbon right along waterline
      foamPos.push(cx - islHalf - 1.5, 0.04, sceneZ);
      foamPos.push(cx - islHalf + 0.5, 0.08, sceneZ);
      foamPos.push(cx + islHalf - 0.5, 0.08, sceneZ);
      foamPos.push(cx + islHalf + 1.5, 0.04, sceneZ);

      if (s < steps) {
        const sBase = s * 5;
        for (let col = 0; col < 4; col++) {
          const a = sBase + col;
          const b = a + 1;
          const c = a + 5;
          const d = b + 5;
          sandIdx.push(a, b, c, b, d, c);
        }

        const fBase = s * 4;
        foamIdx.push(fBase, fBase + 1, fBase + 4, fBase + 1, fBase + 5, fBase + 4);
        foamIdx.push(fBase + 2, fBase + 3, fBase + 6, fBase + 3, fBase + 7, fBase + 6);
      }
    }

    const sandGeo = new THREE.BufferGeometry();
    sandGeo.setAttribute('position', new THREE.Float32BufferAttribute(sandPos, 3));
    sandGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sandUvs, 2));
    sandGeo.setIndex(sandIdx);
    sandGeo.computeVertexNormals();
    disposables.push(sandGeo);

    const sandMesh = new THREE.Mesh(sandGeo, this.sandMat);
    sandMesh.receiveShadow = true;
    group.add(sandMesh);

    const foamGeo = new THREE.BufferGeometry();
    foamGeo.setAttribute('position', new THREE.Float32BufferAttribute(foamPos, 3));
    foamGeo.setIndex(foamIdx);
    disposables.push(foamGeo);
    group.add(new THREE.Mesh(foamGeo, this.foamMat));

    // Boardwalk support pilings + decorative railing sections (all using pooled geometries!)
    const hasWhiteRailing = segmentIndex >= 0 && segmentIndex % 3 === 0 && !gap;
    for (let p = 0; p < 4; p++) {
      const pz = zStart + 2.5 + p * 5;
      if (gap && pz >= gap.zStart - 0.8 && pz <= gap.zEnd + 0.8) continue;

      const cx = getTrackCenterX(pz, this.trackSeed, theme);
      const cy = getTrackElevation(pz, this.trackSeed, theme);
      const hw = getTrackWidth(pz, this.trackSeed, theme) * 0.5;
      const slope = getTrackSlopeX(pz, this.trackSeed, theme);
      const pitch = getTrackSlopeY(pz, this.trackSeed, theme);
      const yaw = -Math.atan(slope);
      const postHeight = Math.max(1.2, cy + 0.2);

      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(this.unitPilingGeo, this.woodDarkMat);
        post.scale.set(1, postHeight, 1);
        post.position.set(cx + side * (hw - 0.15), cy - postHeight * 0.5, -pz);
        group.add(post);

        const curb = new THREE.Mesh(this.curbBeamGeo, this.woodDarkMat);
        curb.position.set(cx + side * (hw + 0.04), cy - 0.04, -pz);
        curb.rotation.y = yaw;
        curb.rotation.x = Math.atan(pitch);
        group.add(curb);

        if (hasWhiteRailing && p < 3) {
          const rPost = new THREE.Mesh(this.railPostGeo, this.whiteRailMat);
          rPost.position.set(cx + side * (hw + 0.12), cy + 0.42, -pz);
          group.add(rPost);

          const rBar = new THREE.Mesh(this.railBarGeo, this.whiteRailMat);
          rBar.position.set(cx + side * (hw + 0.12), cy + 0.78, -pz - 2.4);
          rBar.rotation.y = yaw;
          rBar.rotation.x = Math.atan(pitch);
          group.add(rBar);
        }
      }
    }

    // Rich Biome-Specific Coastal Landmarks on both left & right banks
    const propRng = createSeededRng((this.trackSeed * 31) ^ (segmentIndex * 919) ^ 0x51a7);
    const umbrellaTextures = [
      this.textures.stripeColor,
      this.textures.stripeBlueYellow,
      this.textures.stripeMint,
    ];
    const cabanaRoofPalette = [0x9ea8f4, 0x6dd6c8, 0xf6a192, 0xf5cf6b];

    for (const side of [-1, 1]) {
      const pz = zStart + 2.5 + propRng() * 14;
      const cx = getTrackCenterX(pz, this.trackSeed, theme);
      const hw = getTrackWidth(pz, this.trackSeed, theme) * 0.5;
      const isl = getIslandHalfWidth(pz, this.trackSeed);
      const beachX = cx + side * (hw + 2.35 + propRng() * Math.max(1.5, isl - hw - 4.4));

      const uZ = zStart + 4 + propRng() * 12;
      const uCx = getTrackCenterX(uZ, this.trackSeed, theme);
      const uHw = getTrackWidth(uZ, this.trackSeed, theme) * 0.5;
      const uX = uCx + side * (uHw + 3.4 + propRng() * 2.8);

      if (theme === 'volcano') {
        // Volcanic basalt spires, glowing magma crystals & carved Tiki torches
        if (segmentIndex === 0 && side === -1) {
          const rock = createVolcanoRockMesh();
          rock.position.set(uCx - (uHw + 4.1), 0.3, -(zStart + 10));
          rock.scale.setScalar(1.22);
          group.add(rock);

          const torch = createTikiTorchMesh();
          torch.position.set(uCx - (uHw + 1.85), 0.34, -(zStart + 5.5));
          group.add(torch);
          continue;
        }
        if (segmentIndex === 0 && side === 1) {
          const crystal = createVolcanoCrystalMesh();
          crystal.position.set(uCx + (uHw + 3.4), 0.32, -(zStart + 11));
          crystal.scale.setScalar(1.2);
          group.add(crystal);

          const torch = createTikiTorchMesh();
          torch.position.set(uCx + (uHw + 1.85), 0.34, -(zStart + 6.5));
          group.add(torch);
          continue;
        }

        if (propRng() < 0.8) {
          const torch = createTikiTorchMesh();
          torch.position.set(cx + side * (hw + 1.9), 0.34, -pz);
          group.add(torch);
        }
        const roll = propRng();
        if (roll < 0.45) {
          const rock = createVolcanoRockMesh();
          rock.position.set(uX + side * 0.8, 0.28, -uZ);
          rock.rotation.y = propRng() * Math.PI * 2;
          rock.scale.setScalar(0.95 + propRng() * 0.45);
          group.add(rock);
        } else if (roll < 0.82) {
          const crystal = createVolcanoCrystalMesh();
          crystal.position.set(uX, 0.32, -uZ);
          crystal.rotation.y = propRng() * Math.PI * 2;
          crystal.scale.setScalar(0.95 + propRng() * 0.35);
          group.add(crystal);
        } else {
          const palm = createPalmTreeMesh(this.textures.palmShadow);
          palm.position.set(beachX, 0.36, -pz);
          palm.rotation.y = propRng() * Math.PI * 2;
          palm.scale.setScalar(0.85 + propRng() * 0.28);
          group.add(palm);
        }
      } else if (theme === 'sakura') {
        // Blooming pink cherry blossom trees, vermilion Torii gates & lantern posts
        if (segmentIndex === 0 && side === -1) {
          const torii = createToriiGateMesh(this.textures.contactShadow);
          torii.position.set(uCx - (uHw + 4.1), 0.34, -(zStart + 10));
          torii.rotation.y = Math.PI * 0.36;
          group.add(torii);

          const lantern = createLanternPostMesh();
          lantern.position.set(uCx - (uHw + 1.65), 0.36, -(zStart + 5.5));
          group.add(lantern);
          continue;
        }
        if (segmentIndex === 0 && side === 1) {
          const sakura = createSakuraTreeMesh(this.textures.palmShadow);
          sakura.position.set(uCx + (uHw + 3.4), 0.34, -(zStart + 9.5));
          sakura.scale.setScalar(1.15);
          group.add(sakura);

          const lantern = createLanternPostMesh();
          lantern.position.set(uCx + (uHw + 1.65), 0.36, -(zStart + 6.5));
          lantern.rotation.y = Math.PI;
          group.add(lantern);
          continue;
        }

        if (propRng() < 0.88) {
          const sakura = createSakuraTreeMesh(this.textures.palmShadow);
          sakura.position.set(beachX, 0.34, -pz);
          sakura.rotation.y = propRng() * Math.PI * 2;
          sakura.scale.setScalar(0.9 + propRng() * 0.34);
          group.add(sakura);
        }
        const roll = propRng();
        if (roll < 0.38) {
          const torii = createToriiGateMesh(this.textures.contactShadow);
          torii.position.set(uX + side * 0.4, 0.34, -uZ);
          torii.rotation.y = side > 0 ? -Math.PI * 0.4 : Math.PI * 0.4;
          group.add(torii);
        } else if (roll < 0.78) {
          const lantern = createLanternPostMesh();
          lantern.position.set(cx + side * (hw + 1.7), 0.36, -uZ);
          lantern.rotation.y = side > 0 ? Math.PI : 0;
          group.add(lantern);
        } else {
          const cabana = createBeachCabanaMesh(0xffb7cf, this.textures.contactShadow);
          cabana.position.set(uX + side * 0.6, 0.34, -uZ);
          cabana.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          group.add(cabana);
        }
      } else if (theme === 'glacier') {
        // Crystalline icebergs, snow-dusted Nordic pines & polar penguin spectators
        if (segmentIndex === 0 && side === -1) {
          const berg = createIcebergMesh();
          berg.position.set(uCx - (uHw + 4.3), 0.28, -(zStart + 11));
          berg.scale.setScalar(1.22);
          group.add(berg);

          const penguin = createPenguinPropMesh();
          penguin.position.set(uCx - (uHw + 2.1), 0.34, -(zStart + 6.5));
          penguin.rotation.y = 0.7;
          group.add(penguin);
          continue;
        }
        if (segmentIndex === 0 && side === 1) {
          const pine = createSnowPineMesh(this.textures.contactShadow);
          pine.position.set(uCx + (uHw + 3.4), 0.34, -(zStart + 9.5));
          pine.scale.setScalar(1.15);
          group.add(pine);

          const penguin = createPenguinPropMesh();
          penguin.position.set(uCx + (uHw + 2.1), 0.34, -(zStart + 7.2));
          penguin.rotation.y = -0.75;
          group.add(penguin);
          continue;
        }

        if (propRng() < 0.84) {
          const pine = createSnowPineMesh(this.textures.contactShadow);
          pine.position.set(beachX, 0.34, -pz);
          pine.rotation.y = propRng() * Math.PI * 2;
          pine.scale.setScalar(0.88 + propRng() * 0.36);
          group.add(pine);
        }
        const roll = propRng();
        if (roll < 0.5) {
          const berg = createIcebergMesh();
          berg.position.set(uX + side * 0.9, 0.26, -uZ);
          berg.rotation.y = propRng() * Math.PI * 2;
          berg.scale.setScalar(0.95 + propRng() * 0.48);
          group.add(berg);
        } else {
          for (let pIdx = 0; pIdx < 2; pIdx++) {
            const penguin = createPenguinPropMesh();
            penguin.position.set(uX + side * (pIdx * 0.9), 0.34, -uZ + pIdx * 0.7);
            penguin.rotation.y = side > 0 ? -0.9 : 0.9;
            group.add(penguin);
          }
        }
      } else {
        // Default Tropical Sunny Cove diorama (palms, ice-cream kiosk, lifeguard tower, umbrellas, etc.)
        if (propRng() < 0.88) {
          const palm = createPalmTreeMesh(this.textures.palmShadow);
          palm.position.set(beachX, 0.36, -pz);
          palm.rotation.y = propRng() * Math.PI * 2;
          palm.scale.setScalar(0.85 + propRng() * 0.36);
          group.add(palm);
        }

        if (segmentIndex === 0 && side === -1) {
          const kiosk = createIceCreamStandMesh(this.textures.stripeColor, this.textures.contactShadow);
          kiosk.position.set(uCx - (uHw + 3.9), 0.34, -(zStart + 10));
          kiosk.rotation.y = Math.PI * 0.38;
          group.add(kiosk);
          continue;
        }
        if (segmentIndex === 1 && side === -1) {
          const tower = createLifeguardTowerMesh(this.textures.stripeColor, this.textures.contactShadow);
          tower.position.set(uCx - (uHw + 4.3), 0.34, -(zStart + 11));
          tower.rotation.y = Math.PI * 0.35;
          group.add(tower);
          continue;
        }

        const roll = propRng();
        if (roll < 0.34) {
          const uTex = umbrellaTextures[Math.floor(propRng() * umbrellaTextures.length)];
          const umbrella = createBeachUmbrellaMesh(uTex);
          umbrella.position.set(uX, 0.34, -uZ);
          umbrella.rotation.z = side * -0.14;
          group.add(umbrella);

          for (let l = 0; l < 2; l++) {
            const lounger = createBeachLoungerMesh(uTex);
            lounger.position.set(uX + side * (0.4 + l * 1.2), 0.32, -uZ + 1.35);
            lounger.rotation.y = side > 0 ? -Math.PI * 0.45 : Math.PI * 0.45;
            group.add(lounger);
          }
        } else if (roll < 0.48) {
          const tower = createLifeguardTowerMesh(this.textures.stripeColor, this.textures.contactShadow);
          tower.position.set(uX + side * 0.6, 0.34, -uZ);
          tower.rotation.y = side > 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
          group.add(tower);
        } else if (roll < 0.6) {
          const kiosk = createIceCreamStandMesh(
            umbrellaTextures[Math.floor(propRng() * umbrellaTextures.length)],
            this.textures.contactShadow
          );
          kiosk.position.set(uX + side * 0.5, 0.34, -uZ);
          kiosk.rotation.y = side > 0 ? -Math.PI * 0.45 : Math.PI * 0.45;
          group.add(kiosk);
        } else if (roll < 0.74) {
          const rack = createSurfboardRackMesh(this.textures.contactShadow);
          rack.position.set(uX, 0.34, -uZ);
          rack.rotation.y = side > 0 ? -Math.PI * 0.38 : Math.PI * 0.38;
          group.add(rack);
        } else if (roll < 0.84) {
          const roofHex = cabanaRoofPalette[Math.floor(propRng() * cabanaRoofPalette.length)];
          const cabana = createBeachCabanaMesh(roofHex, this.textures.contactShadow);
          cabana.position.set(uX + side * 0.8, 0.34, -uZ);
          cabana.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          group.add(cabana);
        } else if (roll < 0.91) {
          if (propRng() < 0.5) {
            const court = createVolleyballCourtMesh();
            court.position.set(uX + side * 1.1, 0.34, -uZ);
            court.rotation.y = side > 0 ? -0.15 : 0.15;
            group.add(court);
          } else {
            const castle = createSandcastleMesh();
            castle.position.set(uX, 0.32, -uZ);
            castle.rotation.y = propRng() * Math.PI;
            group.add(castle);
          }
        } else {
          const boat = createBeachedBoatMesh(this.textures.contactShadow);
          boat.position.set(uX + side * 1.2, 0.32, -uZ);
          boat.rotation.y = side > 0 ? -0.55 : 0.55;
          group.add(boat);

          const flag = createBeachFlagMesh(propRng() > 0.5 ? 0xf26452 : 0x38bdf8);
          flag.position.set(uX - side * 0.9, 0.34, -uZ + 1.5);
          group.add(flag);
        }
      }
    }

    // Gameplay Entities: Fish trails + Hazards
    const { fish, hazards } = generateSegmentEntities(segmentIndex, this.trackSeed, theme);
    const fishMeshes = new Map<number, THREE.Object3D>();
    const hazardMeshes = new Map<number, HazardVisualEntry>();

    for (const f of fish) {
      const m = createFishMesh(f.colorIndex);
      const fx = getTrackCenterX(f.z, this.trackSeed, theme) + f.laneOffset;
      const fy = getTrackElevation(f.z, this.trackSeed, theme) + 0.68;
      m.position.set(fx, fy, -f.z);
      group.add(m);
      fishMeshes.set(f.id, m);
    }

    for (const h of hazards) {
      const hx = getTrackCenterX(h.z, this.trackSeed, theme) + h.laneOffset;
      const hy = getTrackElevation(h.z, this.trackSeed, theme);
      if (h.kind === 'barricade') {
        const m = createBarricadeMesh(this.textures.barricadeColor);
        m.position.set(hx, hy, -h.z);
        group.add(m);
        hazardMeshes.set(h.id, { mesh: m });
      } else if (h.kind === 'crab') {
        const m = createCrabMesh();
        m.position.set(hx, hy, -h.z);
        group.add(m);
        hazardMeshes.set(h.id, { mesh: m });
      } else if (h.kind === 'seagull') {
        const sg = createSeagullMesh();
        sg.group.position.set(hx, hy + 0.78, -h.z);
        group.add(sg.group);
        hazardMeshes.set(h.id, { mesh: sg.group, leftWing: sg.leftWing, rightWing: sg.rightWing });
      } else if (h.kind === 'ramp') {
        const m = createBoostRampMesh(this.textures.rampColor);
        m.position.set(hx, hy, -h.z);
        group.add(m);
        hazardMeshes.set(h.id, { mesh: m });
      } else if (h.kind === 'scattered_planks') {
        const m = createScatteredPlanksMesh(this.textures.woodColor);
        m.position.set(hx, hy, -h.z);
        group.add(m);
        hazardMeshes.set(h.id, { mesh: m });
      } else if (h.kind === 'beach_ball') {
        const bb = createBeachBallMesh();
        bb.group.position.set(hx, hy + 0.44, -h.z);
        group.add(bb.group);
        hazardMeshes.set(h.id, { mesh: bb.group, ball: bb.ball });
      } else if (h.kind === 'tourist') {
        const npc = createTouristNpcMesh(h.id);
        npc.group.position.set(hx, hy, -h.z);
        group.add(npc.group);
        hazardMeshes.set(h.id, {
          mesh: npc.group,
          leftLeg: npc.leftLeg,
          rightLeg: npc.rightLeg,
          leftArm: npc.leftArm,
          rightArm: npc.rightArm,
        });
      }
    }

    return {
      index: segmentIndex,
      group,
      fish,
      fishMeshes,
      hazards,
      hazardMeshes,
      disposables,
    };
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed = 5.5) {
    for (let i = 0; i < count; i++) {
      const slot = this.particleSlots[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particleCapacity;
      const angle = Math.random() * Math.PI * 2;
      const up = 0.5 + Math.random() * 1.1;
      const spd = speed * (0.4 + Math.random() * 0.8);
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = up * spd;
      slot.vz = Math.sin(angle) * spd;
      slot.life = 0;
      slot.maxLife = 0.35 + Math.random() * 0.3;
      slot.scale = 0.65 + Math.random() * 0.75;
      slot.color.setHex(colorHex);
    }
  }

  private spawnConfetti(x: number, y: number, z: number, count = 24) {
    const palette = [0xf26452, 0xffd15c, 0x38bdf8, 0x34d399, 0xa78bfa, 0xffffff];
    for (let i = 0; i < count; i++) {
      const slot = this.particleSlots[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particleCapacity;
      const angle = Math.random() * Math.PI * 2;
      const spd = 3.2 + Math.random() * 6.5;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 1.4;
      slot.y = y + Math.random() * 1.2;
      slot.z = z + (Math.random() - 0.5) * 1.4;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 4.5 + Math.random() * 5.2;
      slot.vz = Math.sin(angle) * spd;
      slot.life = 0;
      slot.maxLife = 0.85 + Math.random() * 0.65;
      slot.scale = 0.8 + Math.random() * 0.6;
      slot.color.setHex(palette[i % palette.length]);
    }
  }

  /**
   * Emit dual-nozzle Nitro luminous light streams + hot rear-wheel sparks
   * for dramatic high-speed boost impact!
   */
  private spawnNitroTailBurst(
    originX: number,
    originY: number,
    originZ: number,
    riderSpeed: number,
    intense: boolean
  ) {
    const streamPalette = [0xdffbff, 0x38e8ff, 0x06b6d4, 0xffa63d, 0xffe478];
    const sparkPalette = [0xfff4b0, 0xff9a2e, 0x38e8ff, 0xff5a36];
    const perNozzle = intense ? 7 : 2;

    for (const side of [-1, 1]) {
      const nozzleX = originX + side * 0.24;
      const nozzleY = originY + 0.56;
      const nozzleZ = originZ + 0.92;

      for (let i = 0; i < perNozzle; i++) {
        const slot = this.nitroStreakSlots[this.nitroStreakCursor];
        this.nitroStreakCursor = (this.nitroStreakCursor + 1) % this.nitroStreakCapacity;
        slot.active = true;
        slot.x = nozzleX + (Math.random() - 0.5) * (intense ? 0.22 : 0.12);
        slot.y = nozzleY + (Math.random() - 0.5) * (intense ? 0.18 : 0.1);
        slot.z = nozzleZ + Math.random() * 0.45;
        slot.vx = side * (0.45 + Math.random() * (intense ? 2.4 : 1.0)) + (Math.random() - 0.5) * 0.8;
        slot.vy = (Math.random() - 0.35) * (intense ? 2.2 : 0.85);
        slot.vz = riderSpeed * 0.42 + 6.5 + Math.random() * (intense ? 9.5 : 5.5);
        slot.life = 0;
        slot.maxLife = intense ? 0.28 + Math.random() * 0.22 : 0.2 + Math.random() * 0.18;
        slot.scaleX = intense ? 1.15 + Math.random() * 0.9 : 0.8 + Math.random() * 0.7;
        slot.scaleZ = intense ? 1.55 + Math.random() * 1.1 : 1.05 + Math.random() * 0.9;
        slot.color.setHex(streamPalette[Math.floor(Math.random() * streamPalette.length)]);
      }
    }

    // Hot sparks spraying behind rear wheel & twin thrusters
    const sparkCount = intense ? 24 : 3;
    for (let i = 0; i < sparkCount; i++) {
      const slot = this.particleSlots[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particleCapacity;
      const sideSign = i % 2 === 0 ? -1 : 1;
      slot.active = true;
      slot.x = originX + sideSign * (0.12 + Math.random() * 0.24);
      slot.y = originY + 0.24 + Math.random() * 0.42;
      slot.z = originZ + 0.8 + Math.random() * 0.35;
      slot.vx = sideSign * (1.4 + Math.random() * (intense ? 4.8 : 2.6)) + (Math.random() - 0.5) * 1.6;
      slot.vy = 1.6 + Math.random() * (intense ? 5.2 : 2.8);
      slot.vz = riderSpeed * 0.22 + 3.5 + Math.random() * (intense ? 6.5 : 3.5);
      slot.life = 0;
      slot.maxLife = 0.22 + Math.random() * 0.26;
      slot.scale = intense ? 0.85 + Math.random() * 0.7 : 0.55 + Math.random() * 0.55;
      slot.color.setHex(sparkPalette[i % sparkPalette.length]);
    }
  }

  private knockHazardVisual(hazardId: number, forceScale = 1) {
    for (const chunk of this.chunks.values()) {
      const entry = chunk.hazardMeshes.get(hazardId);
      if (entry) {
        entry.knocked = true;
        const side = Math.random() > 0.5 ? 1 : -1;
        entry.knockVx = side * (4.5 + Math.random() * 3.5) * forceScale;
        entry.knockVy = (6.8 + Math.random() * 3.2) * forceScale;
        entry.knockVz = -(this.rider.speed * 0.72 + 6.5) * forceScale;
        return;
      }
    }
  }

  private updateParticles(dt: number) {
    let dirty = false;
    for (let i = 0; i < this.particleCapacity; i++) {
      const p = this.particleSlots[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (1 - p.life / p.maxLife);
      _vec3.set(p.x, p.y, p.z);
      _scale.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Update elongated luminous Nitro light-stream particles
    let streakDirty = false;
    for (let i = 0; i < this.nitroStreakCapacity; i++) {
      const s = this.nitroStreakSlots[i];
      if (!s.active) continue;
      streakDirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        _mat4.makeScale(0, 0, 0);
        this.nitroStreakMesh.setMatrixAt(i, _mat4);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const fade = 1 - s.life / s.maxLife;
      const thickness = s.scaleX * (0.25 + fade * 0.85);
      const length = s.scaleZ * (0.45 + fade * 1.15);
      _vec3.set(s.x, s.y, s.z);
      _scale.set(thickness, thickness, length);
      _mat4.compose(_vec3, _quat, _scale);
      this.nitroStreakMesh.setMatrixAt(i, _mat4);
      this.nitroStreakMesh.setColorAt(i, s.color);
    }
    if (streakDirty) {
      this.nitroStreakMesh.instanceMatrix.needsUpdate = true;
      if (this.nitroStreakMesh.instanceColor) this.nitroStreakMesh.instanceColor.needsUpdate = true;
    }

    // Update bouncing fish prop if active ("Slam! A fish bounced out")
    if (this.bouncedFishState.active) {
      this.bouncedFishState.life -= dt;
      if (this.bouncedFishState.life <= 0) {
        this.bouncedFishState.active = false;
        this.bouncedFishMesh.visible = false;
      } else {
        this.bouncedFishState.vy -= 18 * dt;
        this.bouncedFishMesh.position.x += this.bouncedFishState.vx * dt;
        this.bouncedFishMesh.position.y += this.bouncedFishState.vy * dt;
        this.bouncedFishMesh.position.z += this.bouncedFishState.vz * dt;
        this.bouncedFishMesh.rotation.x += 9 * dt;
        this.bouncedFishMesh.rotation.z += 7 * dt;
      }
    }
  }

  private syncPlayerVisual(dt: number) {
    const theme = this.getActiveTheme();
    const deckY = getTrackElevation(this.rider.z, this.trackSeed, theme);
    const sceneX = this.rider.x;
    const sceneZ = -this.rider.z;
    const sceneY = deckY + this.rider.y;

    this.playerRig.root.position.set(sceneX, sceneY, sceneZ);

    // Squash & stretch smoothly damp back to 1
    const damp = 1 - Math.exp(-14 * dt);
    this.squashX += (1 - this.squashX) * damp;
    this.squashY += (1 - this.squashY) * damp;
    this.playerRig.tiltGroup.scale.set(this.squashX, this.squashY, this.squashX);

    // Lean, steer & natural hill pitch along undulating boardwalk!
    this.playerRig.tiltGroup.rotation.z = this.rider.lean;
    const slope = getTrackSlopeX(this.rider.z, this.trackSeed, theme);
    const slopeY = getTrackSlopeY(this.rider.z, this.trackSeed, theme);
    const airPitch = this.rider.grounded ? Math.atan(slopeY) * 0.85 : Math.max(-0.28, Math.min(0.32, this.rider.vy * 0.028));
    this.playerRig.tiltGroup.rotation.x += (airPitch - this.playerRig.tiltGroup.rotation.x) * damp;
    this.playerRig.tiltGroup.rotation.y = -Math.atan(slope) * 0.55 - this.rider.steerAngle * 0.38;
    this.playerRig.steerGroup.rotation.y = -this.rider.steerAngle * 0.7;

    // Spin wheels, crankset & pump webbed orange feet in sync with distance traveled!
    const wheelRot = -this.rider.pedalPhase;
    this.playerRig.frontWheel.rotation.x = wheelRot;
    this.playerRig.rearWheel.rotation.x = wheelRot;
    this.playerRig.crankGroup.rotation.x = wheelRot;
    this.playerRig.leftLeg.position.y = 1.07 + Math.sin(this.rider.pedalPhase) * 0.14;
    this.playerRig.rightLeg.position.y = 1.07 - Math.sin(this.rider.pedalPhase) * 0.14;
    this.playerRig.leftLeg.rotation.x = Math.cos(this.rider.pedalPhase) * 0.24;
    this.playerRig.rightLeg.rotation.x = -Math.cos(this.rider.pedalPhase) * 0.24;

    // Pelican head bob, WIDE AIRBORNE GLIDING WING SPREAD, scarf & cape flutter (reacts to gale crosswind!)
    this.playerRig.neckGroup.rotation.x = Math.sin(this.rider.pedalPhase * 2) * 0.055;
    this.playerRig.neckGroup.rotation.z = -this.rider.lean * 0.45;
    const galeFactor = this.suddenEventState.activeKind === 'gale' ? this.suddenEventState.intensity : 0;
    const windBias = galeFactor * this.suddenEventState.windDirection * 0.42;
    const windFreq = 7 + this.rider.speed * 0.55 + galeFactor * 9;
    this.playerRig.scarfTail.rotation.y = windBias + Math.sin(this.ambientClock * windFreq) * (0.26 + galeFactor * 0.2);
    this.playerRig.scarfTail.rotation.x = 0.08 + Math.cos(this.ambientClock * windFreq * 1.3) * 0.14;
    this.playerRig.capeMesh.rotation.y = windBias * 0.85 + Math.sin(this.ambientClock * (windFreq * 0.85)) * (0.16 + galeFactor * 0.18);
    this.playerRig.capeMesh.rotation.x = -0.26 + Math.cos(this.ambientClock * windFreq) * 0.12;

    const targetSpread = this.rider.grounded ? 0 : 1;
    this.currentWingSpread += (targetSpread - this.currentWingSpread) * (1 - Math.exp(-12 * dt));
    const glideFlap = this.rider.grounded ? 0 : Math.sin(this.ambientClock * 13) * 0.14;
    this.playerRig.leftWing.rotation.z = this.currentWingSpread * 0.62 + glideFlap;
    this.playerRig.rightWing.rotation.z = -this.currentWingSpread * 0.62 - glideFlap;
    this.playerRig.leftWing.scale.set(1 + this.currentWingSpread * 0.48, 1, 1);
    this.playerRig.rightWing.scale.set(1 + this.currentWingSpread * 0.48, 1, 1);

    // Hide shadow cleanly when flying over an open boardwalk chasm!
    const overGap = getActiveGapAt(this.rider.z, this.trackSeed, theme) !== null;
    this.playerRig.shadowDisc.visible = !overGap && !this.rider.fallingInGap;
    this.playerRig.shadowDisc.position.y = -this.rider.y + 0.025;
    const shadowScale = Math.max(0.45, 1 - Math.max(0, this.rider.y) * 0.15);
    this.playerRig.shadowDisc.scale.setScalar(shadowScale);

    // Bike active skill 3D FX (Nitro flames, Aero unfolded wings, Offroad shield, Cruiser magnet ring)
    const bikePreset = getBikePreset(this.rider.bikeType);
    this.playerRig.setSkillVisual(bikePreset.skillKind, this.rider.skillTimer > 0, this.ambientClock);

    // Golden Fever shimmer & hit flash
    this.playerRig.setGoldenMode(this.rider.goldenTimer > 0);
    this.playerRig.setHitFlash(this.rider.hitFlashTimer > 0);
  }

  private updateRivalsVisuals(dt: number) {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const lerp = 1 - Math.exp(-12 * dt);

    for (const r of this.rivalSnapshots) {
      const vis = this.rivalVisuals.get(r.id);
      if (!vis) continue;

      vis.smoothX += (r.x - vis.smoothX) * lerp;
      vis.smoothZ += (r.z - vis.smoothZ) * lerp;
      vis.smoothY += (r.y - vis.smoothY) * lerp;
      vis.smoothLean += (r.lean - vis.smoothLean) * lerp;
      vis.pedalPhase += Math.max(0, r.speed) * dt * 1.45;

      const deckY = getTrackElevation(vis.smoothZ, this.trackSeed);
      vis.rig.root.position.set(vis.smoothX, deckY + vis.smoothY, -vis.smoothZ);
      vis.rig.tiltGroup.rotation.z = vis.smoothLean;
      vis.rig.frontWheel.rotation.x = -vis.pedalPhase;
      vis.rig.rearWheel.rotation.x = -vis.pedalPhase;
      vis.rig.leftLeg.position.y = 1.06 + Math.sin(vis.pedalPhase) * 0.14;
      vis.rig.rightLeg.position.y = 1.06 - Math.sin(vis.pedalPhase) * 0.14;
      vis.rig.shadowDisc.position.y = -vis.smoothY + 0.025;

      // Update rival's 3D cycling trail ribbon
      vis.ribbon.updateFromPoints(r.trail, (z) => getTrackElevation(z, this.trackSeed));

      // Project rival nameplate position safely into screen space
      _proj.set(vis.smoothX, deckY + vis.smoothY + 2.85, -vis.smoothZ);
      _proj.project(this.camera);
      const visible =
        _proj.z >= -1 &&
        _proj.z <= 1 &&
        Math.abs(vis.smoothZ - this.rider.z) < 95 &&
        _proj.x >= -1.05 &&
        _proj.x <= 1.05 &&
        _proj.y >= -1.05 &&
        _proj.y <= 1.05;
      r.screenPos = {
        x: (_proj.x * 0.5 + 0.5) * w,
        y: (-_proj.y * 0.5 + 0.5) * h,
        visible,
      };
    }
  }

  private updateAmbientWorld(dt: number) {
    this.ambientClock += dt;
    const theme = this.getActiveTheme();
    const specFocus = this.spectating ? this.getSpectateFocus() : null;
    const focusZ = specFocus ? specFocus.z : this.rider.z;
    const focusX = specFocus ? specFocus.x : this.rider.x;
    const playerSceneZ = -focusZ;
    const playerSceneX = focusX;
    const deckY = getTrackElevation(focusZ, this.trackSeed, theme);

    // Advance dynamic weather cycle (auto-cycles sunny -> rainy -> sunset -> sunny while playing)
    const prevTarget = this.weatherState.target;
    const weatherStep = stepWeatherCycle(this.weatherState, dt, this.phase === 'playing');
    if (weatherStep.changed) {
      this.applyWeatherLighting(weatherStep.lighting, true);
      if (this.weatherState.target !== prevTarget) {
        document.body.dataset.weather = this.weatherState.target;
        this.sound.triggerWeatherTransitionCue(this.weatherState.target);
        this.pushHudSnapshot(true);
      }
    } else if (this.suddenEventState.activeKind === 'fog' || this.suddenEventState.intensity > 0.005) {
      // Continuously smoothly blend coastal sea fog distance/tint while sudden fog is ramping
      this.applyWeatherLighting(this.currentWeatherLighting, false);
    }

    // Shift procedural ambient audio layers in lockstep with current weather blend + sudden gale boost
    const audioMix = blendWeatherAudioMix(
      this.weatherState.from,
      this.weatherState.target,
      this.weatherState.blendT
    );
    const boostedAudioMix =
      this.currentEventMods.windAudioBoost > 0.01
        ? {
            ...audioMix,
            oceanSurfGain: Math.min(0.22, audioMix.oceanSurfGain + this.currentEventMods.windAudioBoost * 0.12),
            surfFilterFreq: Math.min(1350, audioMix.surfFilterFreq + this.currentEventMods.windAudioBoost * 580),
          }
        : audioMix;
    const audioFx = this.sound.updateWeatherAudio(
      boostedAudioMix,
      dt,
      this.phase === 'playing',
      this.phase === 'paused'
    );
    if (audioFx.thunderIntensity > 0) {
      this.lightningFlash = Math.max(this.lightningFlash, audioFx.thunderIntensity * 0.85);
    }
    if (this.lightningFlash > 0.005) {
      this.lightningFlash *= Math.exp(-7.5 * dt);
      this.hemiLight.intensity = this.currentWeatherLighting.hemiIntensity + this.lightningFlash * 0.95;
      this.renderer.toneMappingExposure = this.currentWeatherLighting.exposure + this.lightningFlash * 0.24;
    } else if (this.lightningFlash > 0) {
      this.lightningFlash = 0;
      this.hemiLight.intensity = this.currentWeatherLighting.hemiIntensity;
      this.renderer.toneMappingExposure = this.currentWeatherLighting.exposure;
    }

    // Keep ocean, sky dome, sunset disc, rain streaks, and directional sun centered around player
    this.oceanMesh.position.set(playerSceneX, 0, playerSceneZ - 40);
    this.textures.oceanColor.offset.set(
      playerSceneX * 0.042 + this.ambientClock * 0.015,
      -playerSceneZ * 0.042 - this.ambientClock * 0.025
    );
    this.skyDome.position.set(playerSceneX, 0, playerSceneZ);

    const [sunOffX, sunOffY, sunOffZ] = this.currentWeatherLighting.sunOffset;
    this.sunLight.position.set(playerSceneX + sunOffX, sunOffY, playerSceneZ + sunOffZ);
    this.sunLight.target.position.set(playerSceneX, 0, playerSceneZ - 18);
    this.sunLight.target.updateMatrixWorld();

    if (this.sunsetSunGroup.visible) {
      this.sunsetSunGroup.position.set(playerSceneX - 68, 22, playerSceneZ - 195);
      this.sunsetWaterShimmer.position.set(playerSceneX - 42, 0.09, playerSceneZ - 108);
      this.sunsetWaterShimmer.rotation.y = 0.32;
    }

    if (this.rainLines.visible) {
      this.updateRainGeometry(dt, playerSceneX, deckY, playerSceneZ);
    }

    // Animate circling coastal seagulls (off-axis & above boardwalk)
    for (const g of this.ambientGulls) {
      const t = this.ambientClock * g.speed + g.phase;
      g.group.position.set(
        playerSceneX + g.offsetX + Math.sin(t) * 4.5,
        g.offsetY + Math.cos(t * 1.4) * 0.7,
        playerSceneZ + g.offsetZ + Math.cos(t * 0.7) * 5
      );
      g.group.rotation.y = Math.cos(t) * 0.6;
      const flap = Math.sin(this.ambientClock * 7.5 + g.phase) * 0.35;
      g.leftWing.rotation.z = flap;
      g.rightWing.rotation.z = -flap;
    }

    // Animate majestic high-altitude soaring Albatrosses (strictly off-axis & overhead!)
    for (const a of this.ambientAlbatrosses) {
      const t = this.ambientClock * a.speed + a.phase;
      const cx = getTrackCenterX(this.rider.z - a.offsetZ, this.trackSeed, theme);
      const orbitX = Math.sin(t) * a.radiusX;
      const orbitZ = Math.cos(t) * (a.radiusX * 1.25);
      a.group.position.set(
        cx + a.baseOffsetX + orbitX,
        a.offsetY + Math.sin(t * 1.3) * 0.85,
        playerSceneZ + a.offsetZ + orbitZ
      );
      // Face tangent of circular thermal glide + bank gracefully inward
      a.group.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t));
      a.group.rotation.z = -a.side * (0.24 + Math.sin(t * 0.8) * 0.08);
      // Slow majestic oceanic glide with occasional gentle wingbeat
      const slowFlap = Math.pow(Math.max(0, Math.sin(this.ambientClock * 1.4 + a.phase)), 4) * 0.28;
      a.leftWing.rotation.z = 0.08 + slowFlap;
      a.rightWing.rotation.z = -0.08 - slowFlap;
    }

    // Animate scurrying beach crabs down on the sandy shoreline (far below & outside boardwalk!)
    for (const c of this.ambientBeachCrabs) {
      if (c.trackZ < this.rider.z - 12) {
        c.trackZ = this.rider.z + 65 + Math.random() * 48;
      }
      const cx = getTrackCenterX(c.trackZ, this.trackSeed, theme);
      const hw = getTrackWidth(c.trackZ, this.trackSeed, theme) * 0.5;
      const isl = getIslandHalfWidth(c.trackZ, this.trackSeed);
      const cycle = this.ambientClock * c.dashSpeed + c.phase;
      // Periodic lateral scuttle between brief pauses
      const dashWave = Math.sin(cycle) + 0.35 * Math.sin(cycle * 3);
      const maxOuter = Math.max(hw + 3.8, isl - 1.4);
      const lateralOffset = Math.min(maxOuter, hw + c.sandBaseOffset + dashWave * c.dashAmp);
      c.mesh.position.set(cx + c.side * lateralOffset, 0.36, -c.trackZ);
      c.mesh.rotation.y = c.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      c.mesh.rotation.z = Math.sin(this.ambientClock * 18 + c.phase) * 0.09;
    }

    // Bob distant sailboats on left & right ocean
    for (const b of this.sailboats) {
      const cx = getTrackCenterX(this.rider.z - b.zOffset, this.trackSeed, theme);
      b.group.position.set(
        cx + b.side * (34 + Math.sin(b.phase) * 10),
        0.05 + Math.sin(this.ambientClock * 1.5 + b.phase) * 0.14,
        playerSceneZ + b.zOffset
      );
      b.group.rotation.z = Math.sin(this.ambientClock * 1.3 + b.phase) * 0.08;
    }

    // Drift subtle speed wind streaks overhead — intensified & angled diagonally during sudden Gale!
    const isGale = this.suddenEventState.activeKind === 'gale' && this.suddenEventState.intensity > 0.05;
    const galeK = isGale ? this.suddenEventState.intensity : 0;
    const galeDir = this.suddenEventState.windDirection;
    this.windStreakMat.opacity = 0.44 + galeK * 0.38;
    const streakSpeed = (this.phase === 'playing' ? this.rider.speed * 1.6 : 6) * (1 + galeK * 1.55);
    for (const s of this.windStreaks) {
      s.position.z += streakSpeed * dt;
      if (galeK > 0.05) {
        s.position.x += galeDir * 22 * galeK * dt;
        s.rotation.y = -galeDir * 0.46 * galeK;
        s.scale.z = 1 + galeK * 0.9;
      } else {
        s.rotation.y = 0;
        s.scale.z = 1;
      }
      if (s.position.z > playerSceneZ + 10 || Math.abs(s.position.x - playerSceneX) > 26) {
        s.position.z = playerSceneZ - 58 - Math.random() * 52;
        s.position.x = playerSceneX + (Math.random() - 0.5) * 28 - galeDir * galeK * 12;
        s.position.y = 3.2 + Math.random() * 6.5;
      }
    }

    // Animate active chunk collectibles & dynamic hazards (crabs & seagulls)
    for (const chunk of this.chunks.values()) {
      for (const f of chunk.fish) {
        const mesh = chunk.fishMeshes.get(f.id);
        if (!mesh) continue;
        mesh.visible = !f.collected;
        if (!f.collected) {
          const inGapArc = getActiveGapAt(f.z, this.trackSeed, theme) !== null;
          const baseY = getTrackElevation(f.z, this.trackSeed, theme) + (inGapArc ? 1.55 : 0.66);
          mesh.position.y = baseY + Math.sin(this.ambientClock * 4.2 + f.id) * 0.16;
          mesh.rotation.y = this.ambientClock * 2.2 + f.id * 0.5;
        }
      }

      for (const h of chunk.hazards) {
        const entry = chunk.hazardMeshes.get(h.id);
        if (!entry) continue;

        if (entry.knocked) {
          entry.knockVy = (entry.knockVy ?? 6) - 18 * dt;
          entry.mesh.position.x += (entry.knockVx ?? 0) * dt;
          entry.mesh.position.y += entry.knockVy * dt;
          entry.mesh.position.z += (entry.knockVz ?? 0) * dt;
          entry.mesh.rotation.x += 7.5 * dt;
          entry.mesh.rotation.z += 5.5 * dt;
          if (entry.mesh.position.y < -6) {
            entry.mesh.visible = false;
          }
          continue;
        }

        const simTime = this.phase === 'playing' ? this.rider.elapsedTime : this.ambientClock;
        const baseY = getTrackElevation(h.z, this.trackSeed, theme);

        if (h.kind === 'crab' || h.kind === 'seagull') {
          const hx = getHazardWorldX(h, this.trackSeed, simTime, theme);
          entry.mesh.position.x = hx;
          if (h.kind === 'seagull' && entry.leftWing && entry.rightWing) {
            const flap = Math.sin(this.ambientClock * 11 + h.phase) * 0.45;
            entry.leftWing.rotation.z = flap;
            entry.rightWing.rotation.z = -flap;
            entry.mesh.position.y = baseY + getHazardWorldYOffset(h, simTime);
          } else if (h.kind === 'crab') {
            entry.mesh.rotation.z = Math.sin(this.ambientClock * 14 + h.phase) * 0.08;
          }
        } else if (h.kind === 'beach_ball') {
          const hx = getHazardWorldX(h, this.trackSeed, simTime, theme);
          entry.mesh.position.x = hx;
          entry.mesh.position.y = baseY + getHazardWorldYOffset(h, simTime);
          if (entry.ball) {
            entry.ball.rotation.x += dt * 4.4;
            entry.ball.rotation.z -= Math.cos(simTime * 2.1 + h.phase) * dt * 4.8;
          }
        } else if (h.kind === 'tourist') {
          const hx = getHazardWorldX(h, this.trackSeed, simTime, theme);
          entry.mesh.position.x = hx;
          entry.mesh.position.y = baseY + getHazardWorldYOffset(h, simTime);
          const dirX = Math.cos(simTime * 1.35 + h.phase);
          entry.mesh.rotation.y = dirX >= 0 ? Math.PI * 0.35 : -Math.PI * 0.35;
          const stride = Math.sin(simTime * 6.5 + h.phase);
          if (entry.leftLeg && entry.rightLeg) {
            entry.leftLeg.rotation.x = stride * 0.45;
            entry.rightLeg.rotation.x = -stride * 0.45;
          }
          if (entry.leftArm && entry.rightArm) {
            entry.leftArm.rotation.x = -stride * 0.38;
            entry.rightArm.rotation.x = stride * 0.38;
          }
        } else if (h.kind === 'scattered_planks') {
          entry.mesh.position.x = getHazardWorldX(h, this.trackSeed, simTime, theme);
          entry.mesh.rotation.z = Math.sin(this.ambientClock * 5.2 + h.phase) * 0.025;
        }
      }
    }
  }

  private updateCamera(dt: number) {
    const theme = this.getActiveTheme();
    const deckY = getTrackElevation(this.rider.z, this.trackSeed, theme);

    if (this.phase === 'title' || this.phase === 'lobby') {
      // Ensure local hero pelican is always visible in title/lobby preview
      if (!this.spectating && !this.playerRig.root.visible) {
        this.playerRig.root.visible = true;
      }
      // Live World Camera Tour / gentle orbital glide behind our ready pelican
      const sway = Math.sin(this.ambientClock * 0.45) * 2.1;
      const targetPosX = this.rider.x + sway;
      const targetPosY = deckY + 4.9 + Math.sin(this.ambientClock * 0.7) * 0.25;
      const targetPosZ = 6.7;
      const damp = 1 - Math.exp(-3.5 * dt);
      this.camPos.x += (targetPosX - this.camPos.x) * damp;
      this.camPos.y += (targetPosY - this.camPos.y) * damp;
      this.camPos.z += (targetPosZ - this.camPos.z) * damp;

      const lookAheadX = getTrackCenterX(24, this.trackSeed, theme) * 0.65;
      this.camLook.set(lookAheadX, deckY + 1.55, -22);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      this.camera.fov += (55 - this.camera.fov) * damp;
      this.camera.updateProjectionMatrix();
      return;
    }

    // Spectator Mode camera supports all 4 perspectives (chase, topdown, firstperson, side) on the locked racer!
    if (this.spectating) {
      const focus = this.getSpectateFocus();
      const targetZ = focus ? focus.z : this.rider.z;
      const targetX = focus ? focus.x : this.rider.x;
      const targetY = focus ? Math.max(0, focus.y) : 0;
      const focusDeckY = getTrackElevation(targetZ, this.trackSeed, theme);
      const aheadX = getTrackCenterX(targetZ + 18, this.trackSeed, theme);

      const rig = computeCameraRigTarget(this.cameraMode, {
        targetX,
        targetZ,
        targetY,
        deckY: focusDeckY,
        aheadX,
        lean: 0,
        spectating: true,
      });

      // Snap cleanly when switching between widely separated racers so camera doesn't clip through ocean
      if (Math.abs(rig.posZ - this.camPos.z) > 45) {
        this.camPos.set(rig.posX, rig.posY, rig.posZ);
        this.camLook.set(rig.lookX, rig.lookY, rig.lookZ);
      } else {
        const posDamp = 1 - Math.exp(-rig.posDampSpeed * dt);
        this.camPos.x += (rig.posX - this.camPos.x) * posDamp;
        this.camPos.y += (rig.posY - this.camPos.y) * posDamp;
        this.camPos.z += (rig.posZ - this.camPos.z) * posDamp;
        const lookDamp = 1 - Math.exp(-rig.lookDampSpeed * dt);
        this.camLook.x += (rig.lookX - this.camLook.x) * lookDamp;
        this.camLook.y += (rig.lookY - this.camLook.y) * lookDamp;
        this.camLook.z += (rig.lookZ - this.camLook.z) * lookDamp;
      }

      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      if (rig.rollRadians !== 0) {
        this.camera.rotation.z += rig.rollRadians;
      }
      const fovDamp = 1 - Math.exp(-6 * dt);
      if (Math.abs(rig.baseFov - this.camera.fov) > 0.05) {
        this.camera.fov += (rig.baseFov - this.camera.fov) * fovDamp;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    // Active Riding Camera (Chase / Top-Down Overhead / First-Person POV / Dynamic Side-Rear)
    const aheadX = getTrackCenterX(this.rider.z + 18, this.trackSeed, theme);
    const rig = computeCameraRigTarget(this.cameraMode, {
      targetX: this.rider.x,
      targetZ: this.rider.z,
      targetY: this.rider.y,
      deckY,
      aheadX,
      lean: this.rider.lean,
      spectating: false,
    });

    // Keep local pelican visible except when seated inside First-Person POV during active riding
    const shouldShowLocalRider =
      !(rig.hideLocalRider && (this.phase === 'playing' || this.phase === 'countdown'));
    if (this.playerRig.root.visible !== shouldShowLocalRider) {
      this.playerRig.root.visible = shouldShowLocalRider;
    }

    const posDamp = 1 - Math.exp(-rig.posDampSpeed * dt);
    this.camPos.x += (rig.posX - this.camPos.x) * posDamp;
    this.camPos.y += (rig.posY - this.camPos.y) * posDamp;
    this.camPos.z += (rig.posZ - this.camPos.z) * posDamp;

    const skillKind = getBikePreset(this.rider.bikeType).skillKind;
    const nitroActive = this.rider.skillTimer > 0 && skillKind === 'nitro';
    const nitroIntensity = nitroActive
      ? Math.min(1, 0.42 + (this.rider.skillTimer / Math.max(0.1, this.rider.skillDuration)) * 0.58)
      : 0;

    // Trauma shake on obstacle bonk + continuous high-speed Nitro rumble + hitstun stagger wobble
    // Scaled gently in top-down mode so overhead view remains steady and legible
    const shakeScale = this.cameraMode === 'topdown' ? 0.5 : 1.0;
    let shakeX = 0;
    let shakeY = 0;
    let rollShake = 0;
    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.2);
      const sq = this.cameraTrauma * this.cameraTrauma;
      shakeX += (Math.random() - 0.5) * 0.62 * sq * shakeScale;
      shakeY += (Math.random() - 0.5) * 0.5 * sq * shakeScale;
      rollShake += (Math.random() - 0.5) * 0.045 * sq * shakeScale;
    }
    if (nitroActive) {
      const t = this.ambientClock * 48;
      shakeX += (Math.sin(t * 1.13) * 0.09 + (Math.random() - 0.5) * 0.14) * nitroIntensity * shakeScale;
      shakeY += (Math.cos(t * 1.47) * 0.075 + (Math.random() - 0.5) * 0.11) * nitroIntensity * shakeScale;
      rollShake += Math.sin(t * 0.92) * 0.016 * nitroIntensity * shakeScale;
    }
    if (this.rider.staggerTimer > 0) {
      const wobble =
        Math.sin(this.ambientClock * 26) * 0.022 * Math.min(1, this.rider.staggerTimer * 2) * shakeScale;
      rollShake += wobble;
    }

    this.camera.position.set(this.camPos.x + shakeX, this.camPos.y + shakeY, this.camPos.z);

    const lookDamp = 1 - Math.exp(-rig.lookDampSpeed * dt);
    this.camLook.x += (rig.lookX - this.camLook.x) * lookDamp;
    this.camLook.y += (rig.lookY - this.camLook.y) * lookDamp;
    this.camLook.z += (rig.lookZ - this.camLook.z) * lookDamp;
    this.camera.lookAt(this.camLook);

    const totalRoll = rig.rollRadians + rollShake;
    if (totalRoll !== 0) {
      this.camera.rotation.z += totalRoll;
    }

    // Dynamic FOV kick during boost, Nitro jet or Aero Instant Takeoff
    const skillFovBoost =
      this.rider.skillTimer > 0
        ? skillKind === 'nitro'
          ? 12
          : skillKind === 'takeoff'
            ? 5
            : 2
        : 0;
    const fovSpeedScale = this.cameraMode === 'topdown' ? 0.35 : 0.65;
    const targetFov =
      rig.baseFov +
      Math.max(0, this.rider.speed - 14.5) * fovSpeedScale +
      (this.rider.boostTimer > 0 ? 5 : 0) +
      skillFovBoost * (this.cameraMode === 'topdown' ? 0.45 : 1);
    if (Math.abs(targetFov - this.camera.fov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6.5 * dt));
      this.camera.updateProjectionMatrix();
    }
  }

  private stepSimulation(dt: number) {
    if (this.phase !== 'playing') return;

    if (this.spectating) {
      if (this.mode === 'multiplayer') {
        this.replayElapsed += dt;
        this.captureReplayFrame(false, dt);
      }
      const focus = this.getSpectateFocus();
      if (focus) {
        this.ensureChunksAround(focus.z, 3);
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    // Gather nearby fish & hazards from active chunks into pre-allocated buffers (zero GC!)
    const curSeg = Math.floor(this.rider.z / SEGMENT_LENGTH);
    this.nearbyFishBuf.length = 0;
    this.nearbyHazardsBuf.length = 0;
    for (let s = curSeg - 1; s <= curSeg + 1; s++) {
      const ch = this.chunks.get(s);
      if (!ch) continue;
      for (let i = 0; i < ch.fish.length; i++) this.nearbyFishBuf.push(ch.fish[i]);
      for (let i = 0; i < ch.hazards.length; i++) this.nearbyHazardsBuf.push(ch.hazards[i]);
    }

    const theme = this.getActiveTheme();
    const nowMs = performance.now();

    // Advance sudden coastal weather events ('gale' crosswind or dense 'fog') on long runs (Level 2+)
    const evRes = stepSuddenWeatherEvent(
      this.suddenEventState,
      dt,
      this.rider.z,
      getLevelInfo(this.rider.z).level,
      true
    );
    this.currentEventMods = evRes.modifiers;
    if (evRes.started) {
      document.body.dataset.suddenEvent = evRes.started;
      if (evRes.started === 'gale') {
        this.calloutBanner = {
          kind: 'weather',
          title: '强风来袭! GALE!',
          subtitle:
            this.suddenEventState.windDirection > 0
              ? '侧向强风右推 · 稳住龙头!'
              : '侧向强风左推 · 稳住龙头!',
          expiresAt: nowMs + 2200,
        };
      } else if (evRes.started === 'fog') {
        this.calloutBanner = {
          kind: 'weather',
          title: '海滨迷雾! SEA FOG!',
          subtitle: '能见度骤降 · 留意前方路况!',
          expiresAt: nowMs + 2200,
        };
      }
      this.pushHudSnapshot(true);
    } else if (evRes.ended) {
      document.body.dataset.suddenEvent = 'none';
      this.applyWeatherLighting(this.currentWeatherLighting, false);
      this.pushHudSnapshot(true);
    }

    const input: ControlInput = {
      left: this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.touchSteerLeft,
      right: this.keys.has('ArrowRight') || this.keys.has('KeyD') || this.touchSteerRight,
      pointerSteer: this.pointerActive ? this.pointerSteerVel : null,
      jumpPressed: this.jumpQueued,
      jumpHeld: this.jumpHeld || this.keys.has('Space') || this.keys.has('ArrowUp') || this.keys.has('KeyW'),
      skillPressed: this.skillQueued,
    };
    this.jumpQueued = false;
    this.skillQueued = false;
    // Gently decay pointer drag velocity if finger holds still
    this.pointerSteerVel *= Math.exp(-10 * dt);

    const events = stepRiderPhysics(
      this.rider,
      input,
      dt,
      this.trackSeed,
      this.nearbyFishBuf,
      this.nearbyHazardsBuf,
      this.mode,
      this.raceGoal,
      theme,
      this.currentEventMods
    );

    const deckY = getTrackElevation(this.rider.z, this.trackSeed, theme);

    if (events.skillActivated) {
      this.sound.playSkillActivation(events.skillActivated, this.rider.speed, this.rider.combo);
      this.squashX = 0.8;
      this.squashY = 1.24;
      if (events.skillActivated === 'nitro') {
        this.cameraTrauma = Math.max(this.cameraTrauma, 0.78);
        this.calloutBanner = {
          kind: 'skill',
          title: '氮气加速! NITRO!',
          subtitle: '双涡轮全开 · 火花流光冲刺！',
          expiresAt: nowMs + 1700,
        };
        this.spawnNitroTailBurst(this.rider.x, deckY + this.rider.y, -this.rider.z, this.rider.speed, true);
      } else if (events.skillActivated === 'takeoff') {
        this.calloutBanner = {
          kind: 'skill',
          title: '瞬时起飞! TAKEOFF!',
          subtitle: '羽翼展开 · 凌空滑翔！',
          expiresAt: nowMs + 1700,
        };
        this.spawnParticles(this.rider.x, deckY + 0.4, -this.rider.z, 20, 0xffd15c, 7.2);
      } else if (events.skillActivated === 'magnet') {
        this.calloutBanner = {
          kind: 'skill',
          title: '海风磁吸! MAGNET!',
          subtitle: '大范围吸附鱼群 · 持续回血！',
          expiresAt: nowMs + 1700,
        };
        this.spawnParticles(this.rider.x, deckY + 0.9, -this.rider.z, 18, 0x22d3ee, 6.2);
      } else {
        this.calloutBanner = {
          kind: 'skill',
          title: '震荡护盾! SHIELD!',
          subtitle: '能量护盾开启 · 无畏冲锋！',
          expiresAt: nowMs + 1700,
        };
        this.spawnParticles(this.rider.x, deckY + 0.9, -this.rider.z, 18, 0x34d399, 6.5);
      }
    }

    if (events.jumped) {
      this.sound.playDynamicJump({
        takeoffVy: events.jumpTakeoffVy || 11.4,
        speed: this.rider.speed,
        isRampLaunch: false,
        theme,
      });
      this.squashX = 0.84;
      this.squashY = 1.2;
      this.spawnParticles(this.rider.x, deckY + 0.15, -this.rider.z, 7, 0xfff8e2, 4.0);
    }

    if (events.landed) {
      this.sound.playDynamicLanding({
        impactSpeed: events.landingImpactSpeed || 7.5,
        airTime: events.landingAirTime || 0.4,
        smooth: events.smoothLanding,
        speed: this.rider.speed,
        theme,
      });
      if (events.smoothLanding) {
        this.sound.playDynamicBoost({
          kind: 'smooth',
          speed: this.rider.speed,
          combo: this.rider.combo,
          theme,
        });
        this.calloutBanner = {
          kind: 'smooth',
          title: 'Smooth!',
          subtitle: '完美着陆 · 冲刺加速!',
          expiresAt: nowMs + 1450,
        };
        this.spawnParticles(this.rider.x, deckY + 0.22, -this.rider.z, 12, 0xffe066, 5.8);
      } else {
        this.spawnParticles(this.rider.x, deckY + 0.12, -this.rider.z, 6, 0xfff3d6, 3.4);
      }
      this.squashX = 1.22;
      this.squashY = 0.78;
    }

    if (events.collectedFish.length > 0) {
      this.sound.playFishPickup(this.rider.combo);
      for (const f of events.collectedFish) {
        const fx = getTrackCenterX(f.z, this.trackSeed, theme) + f.laneOffset;
        this.spawnParticles(fx, deckY + 0.75, -f.z, 7, 0xffe570, 5.2);
        this.spawnParticles(fx, deckY + 0.85, -f.z, 4, 0xffffff, 4.2);
      }
    }

    if (events.boosted) {
      if (events.rampLaunched) {
        this.sound.playDynamicJump({
          takeoffVy: events.jumpTakeoffVy || 10.2,
          speed: this.rider.speed,
          isRampLaunch: true,
          theme,
        });
      }
      this.sound.playDynamicBoost({
        kind: 'ramp',
        speed: this.rider.speed,
        combo: this.rider.combo,
        theme,
      });
      this.squashX = 0.82;
      this.squashY = 1.22;
      this.calloutBanner = {
        kind: 'smooth',
        title: 'Smooth!',
        subtitle: '冲浪加速 · 全速飞驰!',
        expiresAt: nowMs + 1450,
      };
      this.spawnParticles(this.rider.x, deckY + 0.5, -this.rider.z, 14, 0x38bdf8, 7.2);
    }

    if (events.goldenTriggered) {
      this.sound.playDynamicBoost({
        kind: 'golden',
        speed: this.rider.speed,
        combo: this.rider.combo,
        theme,
      });
      this.calloutBanner = {
        kind: 'golden',
        title: 'Golden!',
        subtitle: '黄金冲刺 · 势不可挡！',
        expiresAt: nowMs + 2600,
      };
      this.spawnConfetti(this.rider.x, deckY + 2.0, -this.rider.z, 34);
    }

    if (events.smashedHazard) {
      this.sound.playDynamicCollision({
        kind: 'smash',
        impactSpeed: events.collisionSpeed || this.rider.speed,
        fishBouncedOut: false,
        theme,
      });
      this.cameraTrauma = Math.max(this.cameraTrauma, 0.45);
      this.knockHazardVisual(events.smashedHazard.id, 1.35);
      this.spawnParticles(this.rider.x, deckY + 0.7, -this.rider.z, 16, 0xffd74a, 7.8);
    }

    if (events.hitHazard) {
      const collisionKind = events.hitHazard.kind === 'ramp' ? 'barricade' : events.hitHazard.kind;
      this.sound.playDynamicCollision({
        kind: collisionKind,
        impactSpeed: events.collisionSpeed || this.rider.speed,
        fishBouncedOut: events.fishBouncedOut,
        theme,
      });
      this.hitstopTimer = events.hitHazard.kind === 'tourist' ? 0.06 : 0.045;
      this.cameraTrauma = Math.max(this.cameraTrauma, events.hitHazard.kind === 'tourist' ? 0.92 : 0.8);
      this.spawnParticles(this.rider.x, deckY + 0.6, -this.rider.z, 16, 0xff6b52, 6.5);

      if (events.hitHazard.kind === 'beach_ball' || events.hitHazard.kind === 'scattered_planks') {
        this.knockHazardVisual(events.hitHazard.id, 0.95);
      }

      if (events.hitProfile) {
        this.calloutBanner = {
          kind: 'slam',
          title: events.hitProfile.calloutTitle,
          subtitle: events.fishBouncedOut
            ? `${events.hitProfile.calloutSubtitle} · 弹飞1条小鱼`
            : events.hitProfile.calloutSubtitle,
          expiresAt: nowMs + 1650,
        };
      }

      if (events.fishBouncedOut) {
        // Launch physical 3D bouncing fish arc out of pelican's pouch!
        this.bouncedFishMesh.visible = true;
        this.bouncedFishMesh.position.set(this.rider.x, deckY + this.rider.y + 1.8, -this.rider.z);
        this.bouncedFishState = {
          active: true,
          vx: (Math.random() > 0.5 ? 1 : -1) * (3.2 + Math.random() * 2.2),
          vy: 7.8,
          vz: -this.rider.speed * 0.45,
          life: 1.1,
        };
      }
    }

    if (events.clearedGap) {
      this.sound.playGapClear();
      this.spawnParticles(this.rider.x, deckY + 0.4, -this.rider.z, 10, 0x38bdf8, 5.4);
    }

    if (events.fellInGap) {
      this.sound.playDynamicCollision({
        kind: 'gap',
        impactSpeed: events.collisionSpeed || this.rider.speed,
        fishBouncedOut: false,
        theme,
      });
      this.cameraTrauma = 0.8;
      this.spawnParticles(this.rider.x, deckY - 0.5, -this.rider.z, 18, 0xf4dfba, 6.8);
    }

    if (events.recoveredToTrack) {
      const remainingRecoveries = Math.max(
        0,
        MAX_MP_OFF_TRACK_RECOVERIES - this.rider.offTrackRecoveries
      );
      this.sound.playDynamicCollision({
        kind: 'recovery',
        impactSpeed: events.collisionSpeed || this.rider.speed,
        fishBouncedOut: false,
        theme,
      });
      this.cameraTrauma = 0.72;
      this.engineOffTrackWatchdog = 0;
      this.spawnParticles(this.rider.x, deckY + 0.35, -this.rider.z, 22, 0x38bdf8, 7.0);
      this.calloutBanner = {
        kind: 'slam',
        title: '回到赛道!',
        subtitle:
          remainingRecoveries > 0
            ? `已重置至最近赛道点 · 剩余恢复 ${remainingRecoveries} 次`
            : '已重置至最近赛道点 · 再次冲出将判 DNF',
        expiresAt: nowMs + 1900,
      };
    } else if (events.fellOff) {
      this.sound.playDynamicCollision({
        kind: 'water',
        impactSpeed: events.collisionSpeed || this.rider.speed,
        fishBouncedOut: false,
        theme,
      });
      this.cameraTrauma = 0.82;
      this.spawnParticles(this.rider.x, deckY - 0.15, -this.rider.z, 22, 0x38bdf8, 7.2);
    }

    // Engine-level collision / off-track failsafe watchdog: guarantees a rider can NEVER get stuck off-track in multiplayer
    if (this.mode === 'multiplayer' && this.rider.alive && !this.rider.finished) {
      const safeCenter = getTrackCenterX(this.rider.z, this.trackSeed, theme);
      const safeHalfW = getTrackWidth(this.rider.z, this.trackSeed, theme) * 0.5;
      const takeoffActive =
        this.rider.skillTimer > 0 && getBikePreset(this.rider.bikeType).skillKind === 'takeoff';
      const invalidPos =
        !Number.isFinite(this.rider.x) ||
        !Number.isFinite(this.rider.y) ||
        !Number.isFinite(this.rider.z);
      const outsideTrack =
        invalidPos ||
        (!takeoffActive &&
          (Math.abs(this.rider.x - safeCenter) > safeHalfW + 0.38 ||
            this.rider.fallingInGap ||
            this.rider.y < -0.35));

      if (outsideTrack) {
        this.engineOffTrackWatchdog += dt;
        const limit =
          this.rider.offTrackRecoveries >= MAX_MP_OFF_TRACK_RECOVERIES
            ? OFF_TRACK_POST_RECOVERY_DNF_DELAY
            : OFF_TRACK_DNF_TIMEOUT;
        if (invalidPos || this.engineOffTrackWatchdog >= limit) {
          this.rider.alive = false;
          this.rider.dnf = true;
          this.rider.failReason = 'dnf';
          this.rider.speed = 0;
          events.forcedDnf = true;
        }
      } else {
        this.engineOffTrackWatchdog = 0;
      }
    }

    if (events.forcedDnf) {
      this.calloutBanner = {
        kind: 'slam',
        title: 'DNF · 未完赛',
        subtitle: '脱离赛道超时，本场竞技已强制结束',
        expiresAt: nowMs + 2800,
      };
    }

    if (events.levelUp !== null && this.mode === 'solo') {
      const info = getLevelInfo(this.rider.z);
      this.levelBanner = {
        level: info.level,
        subtitle: info.subtitle,
        expiresAt: nowMs + 2200,
      };
      this.sound.playLevelUp();
    }

    // Playful continuous white tire dust puffs & golden sparkles behind rear wheel (matches video!)
    if (this.rider.grounded && this.rider.speed > 8) {
      this.tireDustAccum += dt * (this.rider.goldenTimer > 0 ? 18 : 9);
      if (this.tireDustAccum >= 1) {
        this.tireDustAccum -= 1;
        const puffColor =
          this.rider.goldenTimer > 0
            ? 0xffdc52
            : this.rider.boostTimer > 0
              ? 0xfff099
              : 0xfffaf0;
        this.spawnParticles(
          this.rider.x + (Math.random() - 0.5) * 0.25,
          deckY + 0.14,
          -this.rider.z + 0.65,
          1,
          puffColor,
          2.2
        );
      }
    }
    if (this.rider.goldenTimer > 0) {
      this.goldenConfettiAccum += dt * 4.5;
      if (this.goldenConfettiAccum >= 1) {
        this.goldenConfettiAccum -= 1;
        this.spawnConfetti(this.rider.x, deckY + 2.4, -this.rider.z - 2, 4);
      }
    }

    // Continuous active-skill exhaust / Nitro light-stream + spark tail / flight sparkle particles
    if (this.rider.skillTimer > 0) {
      const skillKind = getBikePreset(this.rider.bikeType).skillKind;
      if (skillKind === 'nitro') {
        this.nitroSparkAccum += dt * 42;
        const bursts = Math.min(3, Math.floor(this.nitroSparkAccum));
        if (bursts > 0) {
          this.nitroSparkAccum -= bursts;
          for (let b = 0; b < bursts; b++) {
            this.spawnNitroTailBurst(
              this.rider.x,
              deckY + this.rider.y,
              -this.rider.z,
              this.rider.speed,
              false
            );
          }
        }
      } else {
        this.skillFxAccum += dt * 12;
        if (this.skillFxAccum >= 1) {
          this.skillFxAccum -= 1;
          const fxColor =
            skillKind === 'takeoff'
              ? 0xffe066
              : skillKind === 'magnet'
                ? 0x22d3ee
                : 0x34d399;
          this.spawnParticles(
            this.rider.x + (Math.random() - 0.5) * 0.45,
            deckY + this.rider.y + 0.72,
            -this.rider.z + 0.82,
            1,
            fxColor,
            2.8
          );
        }
      }
    }

    // Evaluate live Achievement Tracker milestones (auto-equips newly unlocked 3D Hats & Accessories!)
    const achEval = evaluateAchievements(
      this.achievementProgress,
      {
        distance: this.rider.z,
        fish: this.rider.fishCount,
        combo: this.rider.maxComboReached,
        maxSpeedKmh: this.rider.maxSpeedReached * 3.6,
        gapsCleared: this.rider.gapsCleared,
        weatherEventsSurvived: this.suddenEventState.eventsSurvived,
      },
      nowMs
    );
    if (achEval.changed) {
      this.achievementProgress = achEval.nextState;
      saveAchievementState(this.achievementProgress);
      if (achEval.newlyUnlocked.length > 0) {
        this.achievementQueue.push(...achEval.newlyUnlocked);
        this.sound.playAchievement();
        this.spawnConfetti(this.rider.x, deckY + 1.8, -this.rider.z, 22);
        // Auto-equip newly unlocked 3D hat or accessory immediately during gameplay!
        for (const unlocked of achEval.newlyUnlocked) {
          if (unlocked.hatReward) {
            this.equippedHat = unlocked.hatReward;
            this.playerRig.setHat(unlocked.hatReward);
            try {
              localStorage.setItem('pelicycle_hat_v1', unlocked.hatReward);
            } catch {
              // Ignore
            }
          }
          if (unlocked.accessoryReward) {
            this.equippedAccessory = unlocked.accessoryReward;
            this.playerRig.setAccessory(unlocked.accessoryReward);
            try {
              localStorage.setItem('pelicycle_accessory_v1', unlocked.accessoryReward);
            } catch {
              // Ignore
            }
          }
        }
      }
    }

    // Evaluate Daily Cycling Quests using live incremental deltas + track-filtered peaks
    const curDistInt = Math.floor(this.rider.z);
    const distDelta = Math.max(0, curDistInt - this.dailyLastDistanceInt);
    const fishDelta = Math.max(0, this.rider.fishCount - this.dailyLastFish);
    const rampDelta = Math.max(0, this.rider.rampJumps - this.dailyLastRampJumps);
    const gapDelta = Math.max(0, this.rider.gapsCleared - this.dailyLastGapsCleared);
    this.dailyLastDistanceInt = Math.max(this.dailyLastDistanceInt, curDistInt);
    this.dailyLastFish = Math.max(this.dailyLastFish, this.rider.fishCount);
    this.dailyLastRampJumps = Math.max(this.dailyLastRampJumps, this.rider.rampJumps);
    this.dailyLastGapsCleared = Math.max(this.dailyLastGapsCleared, this.rider.gapsCleared);

    const dailyEval = evaluateDailyQuestProgress(
      this.dailyQuestState,
      {
        trackTheme: theme,
        rampJumpsDelta: rampDelta,
        fishDelta,
        distanceDelta: distDelta,
        gapsClearedDelta: gapDelta,
        comboPeak: this.rider.maxComboReached,
        maxSpeedKmhPeak: this.rider.maxSpeedReached * 3.6,
      },
      nowMs
    );
    if (dailyEval.changed) {
      this.dailyQuestState = dailyEval.nextState;
      saveDailyQuestState(this.dailyQuestState);
      if (dailyEval.newlyCompleted.length > 0) {
        this.achievementQueue.push(...dailyEval.newlyCompleted);
        this.sound.playAchievement();
        this.spawnConfetti(this.rider.x, deckY + 1.8, -this.rider.z, 20);
      }
    }

    // Delayed stamina ghost bar trails down smoothly
    if (this.delayedStamina > this.rider.stamina) {
      this.delayedStamina = Math.max(this.rider.stamina, this.delayedStamina - 22 * dt);
    } else {
      this.delayedStamina = this.rider.stamina;
    }

    // Record live cycling trajectory & update 3D ribbon only when a new sample point is appended
    const prevLen = this.trail.length;
    this.trail = appendTrailPoint(
      this.trail,
      {
        x: Number(this.rider.x.toFixed(2)),
        z: Number(this.rider.z.toFixed(2)),
        y: Number(this.rider.y.toFixed(2)),
        speed: Number(this.rider.speed.toFixed(1)),
        t: Number(this.rider.elapsedTime.toFixed(2)),
      },
      0.85,
      900
    );
    if (this.trail.length !== prevLen) {
      this.playerRibbon.updateFromPoints(this.trail, (z) => getTrackElevation(z, this.trackSeed, theme));
    }

    // Stream coastal chunks ahead (max 1 chunk built per frame to completely avoid frame hitches)
    this.ensureChunksAround(this.rider.z, 1);

    // Track best solo distance
    const distInt = Math.floor(this.rider.z);
    if (this.mode === 'solo' && distInt > this.bestDistance) {
      this.bestDistance = distInt;
      try {
        localStorage.setItem(BEST_STORAGE_KEY, String(this.bestDistance));
      } catch {
        // Ignore
      }
    }

    // Emit live state over WebSocket when in multiplayer mode
    if (this.mode === 'multiplayer' && this.callbacks.onLocalRaceState) {
      const latestTrail = this.trail.length > prevLen ? this.trail[this.trail.length - 1] : undefined;
      this.callbacks.onLocalRaceState(
        {
          z: this.rider.z,
          x: this.rider.x,
          y: this.rider.y,
          speed: this.rider.speed,
          lean: this.rider.lean,
          fish: this.rider.fishCount,
          alive: this.rider.alive,
          dnf: this.rider.dnf,
          finished: this.rider.finished,
          finishTime: this.rider.finishTime,
          trailPoint: latestTrail
            ? { x: latestTrail.x, z: latestTrail.z, speed: latestTrail.speed }
            : undefined,
        },
        events.reachedFinish || !this.rider.alive || this.rider.dnf || events.recoveredToTrack
      );
    }

    if (this.mode === 'multiplayer') {
      this.replayElapsed = this.rider.elapsedTime;
      this.captureReplayFrame(false, dt);
    }

    // Check solo/multiplayer defeat (including forced DNF) or multiplayer finish
    if (!this.rider.alive || this.rider.dnf) {
      if (this.mode === 'multiplayer') {
        this.captureReplayFrame(true, 0);
      }
      this.sound.playFinish(false);
      this.setPhase('gameover');
    } else if (events.reachedFinish) {
      if (this.mode === 'multiplayer') {
        this.captureReplayFrame(true, 0);
      }
      this.sound.playFinish(true);
      this.setPhase('gameover');
    }
  }

  private pushHudSnapshot(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 120) return;
    this.lastHudPush = now;

    const lv = getLevelInfo(this.rider.z);
    const bannerVisible = this.levelBanner !== null && now < this.levelBanner.expiresAt;

    // Advance achievement toast queue (each toast shows cleanly for 3.6s)
    if (this.activeAchievementToast && now >= this.activeAchievementToast.expiresAt) {
      this.activeAchievementToast = null;
    }
    if (!this.activeAchievementToast && this.achievementQueue.length > 0) {
      const nextToast = this.achievementQueue.shift()!;
      this.activeAchievementToast = { toast: nextToast, expiresAt: now + 3600 };
    }

    // Compute live rank in multiplayer (or locked spectator target metrics)
    let rank = 1;
    let totalRacers = 1;
    let lockedSpectatorTarget: ReturnType<typeof resolveSpectatorTarget> = null;
    if (this.mode === 'multiplayer') {
      if (this.spectating) {
        const roster = buildSpectatorRoster(this.rivalSnapshots, this.raceGoal);
        lockedSpectatorTarget = resolveSpectatorTarget(roster, this.spectateTargetId);
        if (lockedSpectatorTarget) {
          this.spectateTargetId = lockedSpectatorTarget.id;
          rank = lockedSpectatorTarget.rank;
          totalRacers = lockedSpectatorTarget.totalRacers;
        } else {
          totalRacers = this.rivalSnapshots.length;
        }
      } else {
        const all = [
          {
            id: '__local__',
            z: this.rider.z,
            alive: this.rider.alive,
            dnf: this.rider.dnf,
            finished: this.rider.finished,
            finishTime: this.rider.finishTime,
          },
          ...this.rivalSnapshots.map((r) => ({
            id: r.id,
            z: r.z,
            alive: r.alive,
            dnf: r.dnf,
            finished: r.finished,
            finishTime: r.finishTime,
          })),
        ];
        const sorted = sortRaceRankings(all);
        rank = sorted.findIndex((x) => x.id === '__local__') + 1;
        totalRacers = sorted.length;
      }
    }

    const calloutVisible = this.calloutBanner !== null && now < this.calloutBanner.expiresAt;
    const goldenActive = !this.spectating && this.rider.goldenTimer > 0;
    const goldenProgress = goldenActive
      ? Math.round((this.rider.goldenTimer / GOLDEN_DURATION) * 100)
      : Math.round(this.rider.goldenGauge);

    const nitroActive =
      !this.spectating &&
      this.rider.skillTimer > 0 &&
      getBikePreset(this.rider.bikeType).skillKind === 'nitro';
    const staggerActive = !this.spectating && this.rider.staggerTimer > 0;
    const slowActive = !this.spectating && this.rider.slowTimer > 0;
    document.body.dataset.nitro = nitroActive ? 'true' : 'false';
    document.body.dataset.stagger = staggerActive ? 'true' : 'false';
    document.body.dataset.suddenEvent = this.suddenEventState.activeKind;
    document.body.dataset.spectating = this.spectating ? 'true' : 'false';
    document.body.dataset.cameraMode = this.cameraMode;

    const hudTrail: TrailPoint[] = this.spectating
      ? (lockedSpectatorTarget?.trail ?? []).map((pt, i) => ({
          x: pt.x,
          z: pt.z,
          y: 0,
          speed: pt.speed,
          t: i,
        }))
      : this.phase === 'gameover' || this.trail.length <= 110
        ? this.trail
        : this.trail.slice(this.trail.length - 110);

    const activePlayerPos = this.spectating && lockedSpectatorTarget
      ? { x: lockedSpectatorTarget.x, z: lockedSpectatorTarget.z, speed: lockedSpectatorTarget.speed }
      : { x: this.rider.x, z: this.rider.z, speed: this.rider.speed };

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      distance: this.spectating && lockedSpectatorTarget ? Math.floor(lockedSpectatorTarget.z) : Math.floor(this.rider.z),
      bestDistance: this.bestDistance,
      fish: this.spectating && lockedSpectatorTarget ? lockedSpectatorTarget.fish : this.rider.fishCount,
      stamina: Math.round(this.rider.stamina),
      delayedStamina: Math.round(this.delayedStamina),
      level: lv.level,
      progressDots: lv.progressDots,
      speedKmh: this.spectating && lockedSpectatorTarget ? lockedSpectatorTarget.speedKmh : Math.round(this.rider.speed * 3.6),
      boostActive: !this.spectating && this.rider.boostTimer > 0,
      goldenActive,
      goldenProgress,
      combo: this.rider.combo,
      maxCombo: this.rider.maxComboReached,
      gapsCleared: this.rider.gapsCleared,
      rampJumps: this.rider.rampJumps,
      raceGoal: this.raceGoal,
      rank,
      totalRacers,
      countdownValue: this.countdownValue,
      levelBanner: bannerVisible && this.levelBanner
        ? { level: this.levelBanner.level, subtitle: this.levelBanner.subtitle, visible: true }
        : null,
      calloutBanner: calloutVisible && this.calloutBanner
        ? {
            kind: this.calloutBanner.kind,
            title: this.calloutBanner.title,
            subtitle: this.calloutBanner.subtitle,
            visible: true,
          }
        : null,
      activeAchievementToast: this.activeAchievementToast?.toast ?? null,
      achievementProgress: this.achievementProgress,
      dailyQuestState: this.dailyQuestState,
      equippedHat: this.equippedHat,
      unlockedHats: mergeUnlockedHats(this.achievementProgress, this.dailyQuestState),
      equippedAccessory: this.equippedAccessory,
      unlockedAccessories: mergeUnlockedAccessories(
        this.achievementProgress,
        this.dailyQuestState
      ),
      failReason: this.rider.failReason,
      dnf: !this.spectating && this.rider.dnf,
      isOffTrack: !this.spectating && (this.rider.offTrackTimer > 0.05 || this.engineOffTrackWatchdog > 0.05),
      offTrackTimer: Number(Math.max(this.rider.offTrackTimer, this.engineOffTrackWatchdog).toFixed(2)),
      offTrackDnfLimit:
        this.rider.offTrackRecoveries >= MAX_MP_OFF_TRACK_RECOVERIES
          ? OFF_TRACK_POST_RECOVERY_DNF_DELAY
          : OFF_TRACK_DNF_TIMEOUT,
      offTrackRecoveries: this.rider.offTrackRecoveries,
      maxOffTrackRecoveries: MAX_MP_OFF_TRACK_RECOVERIES,
      finished: this.rider.finished,
      finishTime: this.rider.finishTime,
      elapsedTime: this.rider.elapsedTime,
      maxSpeedKmh: Math.round(this.rider.maxSpeedReached * 3.6),
      playerPos: activePlayerPos,
      trail: hudTrail,
      rivals: this.rivalSnapshots,
      trackSeed: this.trackSeed,
      weather: this.weatherState.target,
      suddenEvent: this.suddenEventState.activeKind,
      suddenEventWindDir: this.suddenEventState.windDirection,
      suddenEventIntensity: this.suddenEventState.intensity,
      bikeType: this.bikeType,
      trackTheme: this.getActiveTheme(),
      skillCharge: Math.round(this.rider.skillCharge),
      skillActive: this.rider.skillTimer > 0,
      skillProgress:
        this.rider.skillTimer > 0
          ? Math.round((this.rider.skillTimer / Math.max(0.1, this.rider.skillDuration)) * 100)
          : Math.round(this.rider.skillCharge),
      nitroActive,
      staggerActive,
      slowActive,
      spectating: this.spectating,
      spectateTargetId: this.spectateTargetId,
      cameraMode: this.cameraMode,
    });
  }

  /**
   * Software-WebGL-safe afterDraw pacing (never starves CPU/Chromium headless).
   */
  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.phase !== 'paused') {
      this.stepSimulation(dt);
      this.syncPlayerVisual(dt);
      this.updateRivalsVisuals(dt);
      this.updateAmbientWorld(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
    } else {
      const audioMix = blendWeatherAudioMix(
        this.weatherState.from,
        this.weatherState.target,
        this.weatherState.blendT
      );
      this.sound.updateWeatherAudio(audioMix, dt, false, true);
    }

    this.renderer.render(this.scene, this.camera);
    this.pushHudSnapshot(false);
    this.scheduleNextFrame();
  };

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.render(this.scene, this.camera);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.sound.unlock();
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (this.phase === 'playing') {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!this.keys.has(e.code)) {
          this.jumpQueued = true;
        }
        this.jumpHeld = true;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE' || e.code === 'KeyK') {
        e.preventDefault();
        if (!this.keys.has(e.code)) {
          this.skillQueued = true;
        }
      }
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') {
        e.preventDefault();
      }
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.jumpHeld = false;
    }
  };

  private onBlur = () => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = () => {
    if (document.hidden) this.clearHeldInputs();
  };

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (this.activePointerId !== null) return;
    this.pointerActive = true;
    this.activePointerId = e.pointerId;
    this.pointerLastX = e.clientX;
    this.pointerStartY = e.clientY;
    this.pointerSteerVel = 0;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerActive || this.phase !== 'playing') return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    const dx = e.clientX - this.pointerLastX;
    this.pointerLastX = e.clientX;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const normalized = (dx / width) * 14.5;
    this.pointerSteerVel = Math.max(-1.25, Math.min(1.25, this.pointerSteerVel * 0.4 + normalized));

    // Quick swipe upward triggers hop on mobile WeChat mini-game touch
    if (this.pointerStartY - e.clientY > 48) {
      this.jumpQueued = true;
      this.pointerStartY = e.clientY;
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.pointerActive = false;
    this.activePointerId = null;
    this.pointerSteerVel = 0;
  };

  private onGlobalPointerDown = () => {
    this.sound.unlock();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerdown', this.onGlobalPointerDown, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  public dispose() {
    this.disposed = true;
    this.sound.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerdown', this.onGlobalPointerDown);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    this.clearRivals();
    this.playerRibbon.dispose();
    for (const ch of this.chunks.values()) {
      this.disposeChunk(ch);
    }
    this.chunks.clear();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.nitroStreakMesh.geometry.dispose();
    (this.nitroStreakMesh.material as THREE.Material).dispose();
    this.skyTex.dispose();
    for (const d of this.weatherDisposables) {
      d.dispose();
    }
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
