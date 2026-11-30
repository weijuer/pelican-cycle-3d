export type BikeTypeId = 'cruiser' | 'nitro' | 'aero' | 'offroad';

export type BikeSkillKind = 'magnet' | 'nitro' | 'takeoff' | 'shield';

export interface BikeTypePreset {
  id: BikeTypeId;
  nameZh: string;
  nameEn: string;
  taglineZh: string;
  skillKind: BikeSkillKind;
  skillNameZh: string;
  skillShortZh: string;
  skillDescZh: string;
  skillDuration: number; // active duration in seconds
  skillPassiveChargePerSec: number; // passive energy gain per second
  skillFishCharge: number; // bonus energy per collected fish
  accentHex: string;
  stats: {
    speed: number; // 1..5 UI rating
    handling: number; // 1..5 UI rating
    jump: number; // 1..5 UI rating
  };
  physics: {
    speedMul: number;
    lateralMul: number;
    jumpMul: number;
    slopeResistMul: number; // lower = climbs hills easier
    glideGravityMul: number; // air gravity multiplier when holding jump
  };
}

export const BIKE_TYPES: BikeTypePreset[] = [
  {
    id: 'cruiser',
    nameZh: '海滨巡航车',
    nameEn: 'Beach Cruiser',
    taglineZh: '均衡顺手 · 磁吸鱼潮',
    skillKind: 'magnet',
    skillNameZh: '海风磁吸',
    skillShortZh: '磁吸',
    skillDescZh: '开启海风磁力场 4.2 秒，大范围自动吸附小鱼并持续回血',
    skillDuration: 4.2,
    skillPassiveChargePerSec: 6.5,
    skillFishCharge: 9,
    accentHex: '#06b6d4',
    stats: { speed: 3, handling: 5, jump: 3 },
    physics: {
      speedMul: 1.0,
      lateralMul: 1.06,
      jumpMul: 1.0,
      slopeResistMul: 1.0,
      glideGravityMul: 0.96,
    },
  },
  {
    id: 'nitro',
    nameZh: '氮气竞速车',
    nameEn: 'Nitro Racer',
    taglineZh: '双涡轮喷射 · 极速破障',
    skillKind: 'nitro',
    skillNameZh: '氮气加速',
    skillShortZh: '氮气',
    skillDescZh: '双喷气涡轮点火 2.6 秒，极速飙升并直接撞碎前方障碍',
    skillDuration: 2.6,
    skillPassiveChargePerSec: 7.2,
    skillFishCharge: 10,
    accentHex: '#0ea5e9',
    stats: { speed: 5, handling: 4, jump: 3 },
    physics: {
      speedMul: 1.09,
      lateralMul: 0.98,
      jumpMul: 0.98,
      slopeResistMul: 0.9,
      glideGravityMul: 1.0,
    },
  },
  {
    id: 'aero',
    nameZh: '羽翼滑翔车',
    nameEn: 'Aero Glider',
    taglineZh: '折叠滑翔翼 · 瞬时起飞',
    skillKind: 'takeoff',
    skillNameZh: '瞬时起飞',
    skillShortZh: '起飞',
    skillDescZh: '原地或空中瞬间腾空展翼，低重力滑翔 2.9 秒飞跃断桥与障碍',
    skillDuration: 2.9,
    skillPassiveChargePerSec: 7.0,
    skillFishCharge: 9.5,
    accentHex: '#f59e0b',
    stats: { speed: 4, handling: 4, jump: 5 },
    physics: {
      speedMul: 1.03,
      lateralMul: 1.05,
      jumpMul: 1.12,
      slopeResistMul: 0.95,
      glideGravityMul: 0.72,
    },
  },
  {
    id: 'offroad',
    nameZh: '越野重装车',
    nameEn: 'Trail Tank',
    taglineZh: '防撞钢架 · 无敌护盾',
    skillKind: 'shield',
    skillNameZh: '震荡护盾',
    skillShortZh: '护盾',
    skillDescZh: '张开翡翠能量护盾 4.0 秒，无视撞击并撞飞所有路障与海鸥',
    skillDuration: 4.0,
    skillPassiveChargePerSec: 6.8,
    skillFishCharge: 9,
    accentHex: '#10b981',
    stats: { speed: 4, handling: 3, jump: 4 },
    physics: {
      speedMul: 1.04,
      lateralMul: 1.0,
      jumpMul: 1.06,
      slopeResistMul: 0.52,
      glideGravityMul: 0.95,
    },
  },
];

export function getBikePreset(id: BikeTypeId): BikeTypePreset {
  return BIKE_TYPES.find((b) => b.id === id) ?? BIKE_TYPES[0];
}

export function getNextBikeType(current: BikeTypeId): BikeTypeId {
  const idx = BIKE_TYPES.findIndex((b) => b.id === current);
  return BIKE_TYPES[(idx + 1) % BIKE_TYPES.length].id;
}
