export type CameraModeId = 'chase' | 'topdown' | 'firstperson' | 'side';

export interface CameraPreset {
  id: CameraModeId;
  nameZh: string;
  shortZh: string;
  descZh: string;
  baseFov: number;
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'chase',
    nameZh: '标准追尾',
    shortZh: '追尾',
    descZh: '经典后上方跟随，兼顾操作手感与赛道视野',
    baseFov: 55,
  },
  {
    id: 'topdown',
    nameZh: '高空俯视',
    shortZh: '俯视',
    descZh: '高空鸟瞰整条海岸栈道，提前预判断桥与弯道',
    baseFov: 52,
  },
  {
    id: 'firstperson',
    nameZh: '第一人称',
    shortZh: '第一人称',
    descZh: '贴近车把的沉浸骑行视角，极速穿梭海滨赛道',
    baseFov: 68,
  },
  {
    id: 'side',
    nameZh: '低空侧追',
    shortZh: '侧追',
    descZh: '低空斜后方电影感运镜，立体欣赏单车与海景',
    baseFov: 58,
  },
];

export const CAMERA_MODE_ORDER: CameraModeId[] = ['chase', 'topdown', 'firstperson', 'side'];

const CAMERA_STORAGE_KEY = 'pelicycle_camera_mode';

export function isValidCameraMode(value: unknown): value is CameraModeId {
  return value === 'chase' || value === 'topdown' || value === 'firstperson' || value === 'side';
}

export function getCameraPreset(mode: CameraModeId): CameraPreset {
  return CAMERA_PRESETS.find((p) => p.id === mode) ?? CAMERA_PRESETS[0];
}

export function cycleCameraMode(current: CameraModeId): CameraModeId {
  const idx = CAMERA_MODE_ORDER.indexOf(current);
  if (idx < 0) return CAMERA_MODE_ORDER[0];
  return CAMERA_MODE_ORDER[(idx + 1) % CAMERA_MODE_ORDER.length];
}

export function loadCameraMode(): CameraModeId {
  try {
    if (typeof localStorage === 'undefined') return 'chase';
    const saved = localStorage.getItem(CAMERA_STORAGE_KEY);
    return isValidCameraMode(saved) ? saved : 'chase';
  } catch {
    return 'chase';
  }
}

export function saveCameraMode(mode: CameraModeId): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CAMERA_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / privacy restrictions
  }
}

export interface CameraRigInput {
  targetX: number;
  targetZ: number;
  targetY: number; // height above boardwalk deck
  deckY: number;
  aheadX: number; // track centerline X ahead of rider
  lean: number; // -1..1 rider lean angle
  spectating: boolean;
}

export interface CameraRigTarget {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  baseFov: number;
  posDampSpeed: number;
  lookDampSpeed: number;
  rollRadians: number;
  hideLocalRider: boolean;
}

/**
 * Computes deterministic 3D world-space camera position, lookAt point, FOV, and roll
 * for the selected player/spectator perspective.
 * Note: Forward motion along the coastal boardwalk progresses in Three.js -Z (-targetZ).
 */
export function computeCameraRigTarget(
  mode: CameraModeId,
  input: CameraRigInput
): CameraRigTarget {
  const airborneY = Math.max(0, input.targetY);
  const worldZ = -input.targetZ;

  switch (mode) {
    case 'topdown': {
      // High overhead bird's-eye angle (~57 deg downward) keeping the pelican comfortably
      // in the lower-third while revealing sweeping upcoming curves, gaps, and lanes.
      const centerBlendX = input.targetX * 0.6 + input.aheadX * 0.4;
      return {
        posX: centerBlendX,
        posY: input.deckY + 23.5 + airborneY * 0.45,
        posZ: worldZ + 9.2,
        lookX: centerBlendX,
        lookY: input.deckY + 0.5,
        lookZ: worldZ - 6.5,
        baseFov: 52,
        posDampSpeed: 10.5,
        lookDampSpeed: 12.0,
        rollRadians: 0,
        hideLocalRider: false,
      };
    }

    case 'firstperson': {
      // Road-hugging POV seated right at the pelican's forward sightline (-Z forward).
      // Slightly further forward when spectating so rival meshes never clip the near plane.
      const forwardLead = input.spectating ? 1.25 : 0.65;
      return {
        posX: input.targetX,
        posY: input.deckY + 2.15 + airborneY,
        posZ: worldZ - forwardLead,
        lookX: input.targetX * 0.72 + input.aheadX * 0.28,
        lookY: input.deckY + 1.65 + airborneY * 0.85,
        lookZ: worldZ - 26,
        baseFov: 68,
        posDampSpeed: 22,
        lookDampSpeed: 18,
        rollRadians: -input.lean * 0.09,
        hideLocalRider: !input.spectating,
      };
    }

    case 'side': {
      // Cinematic low-slung 3/4 diagonal chase framing the entire pelican & bicycle cleanly
      // clear of bottom-left touch controls while looking diagonally down the coastal track.
      const sideOffset = 3.9;
      return {
        posX: input.targetX + sideOffset,
        posY: input.deckY + 3.45 + airborneY * 0.7,
        posZ: worldZ + 6.4 + Math.min(1.2, airborneY * 0.4),
        lookX: input.targetX * 0.65 + input.aheadX * 0.35,
        lookY: input.deckY + 1.45 + airborneY * 0.5,
        lookZ: worldZ - 14,
        baseFov: 57,
        posDampSpeed: 10.5,
        lookDampSpeed: 12.0,
        rollRadians: -input.lean * 0.03,
        hideLocalRider: false,
      };
    }

    case 'chase':
    default: {
      // Classic elevated Pelicycle rear chase view
      const backDist = input.spectating ? 7.6 : 6.9 + Math.min(1.6, airborneY * 0.55);
      const height = input.spectating ? 5.6 + airborneY * 0.75 : 5.15 + airborneY * 0.82;
      return {
        posX: input.targetX * 0.8 + input.aheadX * 0.2,
        posY: input.deckY + height,
        posZ: worldZ + backDist,
        lookX: input.targetX * 0.55 + input.aheadX * 0.45,
        lookY: input.deckY + 1.55 + airborneY * 0.5,
        lookZ: worldZ - 20,
        baseFov: input.spectating ? 57 : 55,
        posDampSpeed: input.spectating ? 8.5 : 9.5,
        lookDampSpeed: 11.0,
        rollRadians: 0,
        hideLocalRider: false,
      };
    }
  }
}
