import React from 'react';
import {
  Bike,
  Check,
  Flame,
  Flower2,
  Magnet,
  MapPin,
  Palmtree,
  Shield,
  Snowflake,
  Star,
  Wind,
  X,
} from 'lucide-react';
import { BIKE_TYPES, type BikeSkillKind, type BikeTypeId } from '../game/bikes';
import { TRACK_THEMES, type TrackThemeId } from '../game/tracks';

interface GarageTrackModalProps {
  selectedBike: BikeTypeId;
  selectedTrack: TrackThemeId;
  onSelectBike: (bike: BikeTypeId) => void;
  onSelectTrack: (track: TrackThemeId) => void;
  onStartSolo: () => void;
  onClose: () => void;
}

export const BikeSkillIcon: React.FC<{ kind: BikeSkillKind; className?: string }> = ({ kind, className = 'w-4 h-4' }) => {
  switch (kind) {
    case 'nitro':
      return <Flame className={className} />;
    case 'takeoff':
      return <Wind className={className} />;
    case 'shield':
      return <Shield className={className} />;
    default:
      return <Magnet className={className} />;
  }
};

export const TrackThemeIcon: React.FC<{ theme: TrackThemeId; className?: string }> = ({
  theme,
  className = 'w-4 h-4',
}) => {
  switch (theme) {
    case 'volcano':
      return <Flame className={className} />;
    case 'sakura':
      return <Flower2 className={className} />;
    case 'glacier':
      return <Snowflake className={className} />;
    default:
      return <Palmtree className={className} />;
  }
};

const StatDots: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#3f596c]">
    <span className="w-7 shrink-0">{label}</span>
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className="inline-block w-3 h-1.5 rounded-sm border border-[#25384a]/30"
          style={{ backgroundColor: n <= value ? color : '#e7e1d4' }}
        />
      ))}
    </div>
  </div>
);

export const GarageTrackModal: React.FC<GarageTrackModalProps> = ({
  selectedBike,
  selectedTrack,
  onSelectBike,
  onSelectTrack,
  onStartSolo,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#122636]/55"
      role="dialog"
      aria-modal="true"
      aria-label="单车车库与关卡赛道"
      data-testid="garage-track-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[820px] max-h-[90vh] flex flex-col rounded-3xl border-[3px] border-[#25384a] bg-[#fffdf6] text-[#25384a] shadow-[0_8px_0_rgba(24,42,58,0.42)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b-2 border-[#e9dec9] bg-[#fff4da]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-[#f46b55] text-white flex items-center justify-center">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black leading-tight">单车车库与关卡赛道</h2>
              <p className="text-xs font-bold text-[#5a7284]">
                实时切换 3D 车型与场景 · 骑行中按 Shift / E 或右下角技能键释放专属技能
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭车库与赛道"
            className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Section 1: 4 Bike Types */}
          <section aria-label="选择单车类型">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5 text-sm font-black text-[#25384a]">
                <Bike className="w-4 h-4 text-[#f46b55]" />
                <span>单车类型（专属外观与主动技能）</span>
              </div>
              <span className="text-xs font-bold text-[#5d778a]">共 {BIKE_TYPES.length} 款机型</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BIKE_TYPES.map((bike) => {
                const active = bike.id === selectedBike;
                return (
                  <button
                    key={bike.id}
                    type="button"
                    data-testid={`select-bike-${bike.id}`}
                    aria-pressed={active}
                    onClick={() => onSelectBike(bike.id)}
                    className={`text-left p-3.5 rounded-2xl border-[2.5px] transition-all cursor-pointer ${
                      active
                        ? 'border-[#25384a] bg-[#fff5db] shadow-[0_4px_0_#25384a]'
                        : 'border-[#d6cab2] bg-white hover:border-[#25384a] hover:bg-[#fffaf0]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl border-2 border-[#25384a] text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: bike.accentHex }}
                        >
                          <BikeSkillIcon kind={bike.skillKind} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm sm:text-base font-black text-[#25384a] leading-tight">
                              {bike.nameZh}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-black text-white leading-none"
                              style={{ backgroundColor: bike.accentHex }}
                            >
                              {bike.skillNameZh}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold text-[#5a7284] truncate">{bike.taglineZh}</div>
                        </div>
                      </div>

                      {active && (
                        <span className="w-6 h-6 rounded-full bg-[#10b981] border-2 border-[#25384a] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs font-bold text-[#3f596c] leading-snug">{bike.skillDescZh}</p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <StatDots label="极速" value={bike.stats.speed} color={bike.accentHex} />
                      <StatDots label="操控" value={bike.stats.handling} color={bike.accentHex} />
                      <StatDots label="跳跃" value={bike.stats.jump} color={bike.accentHex} />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 2: 4 Track Themes / Level Routes */}
          <section aria-label="选择关卡赛道">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5 text-sm font-black text-[#25384a]">
                <MapPin className="w-4 h-4 text-[#17a7bd]" />
                <span>关卡赛道与场景（路线起伏 · 地标景观）</span>
              </div>
              <span className="text-xs font-bold text-[#5d778a]">单人骑行即时生效</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TRACK_THEMES.map((track) => {
                const active = track.id === selectedTrack;
                return (
                  <button
                    key={track.id}
                    type="button"
                    data-testid={`select-track-${track.id}`}
                    aria-pressed={active}
                    onClick={() => onSelectTrack(track.id)}
                    className={`text-left p-3.5 rounded-2xl border-[2.5px] transition-all cursor-pointer ${
                      active
                        ? 'border-[#25384a] bg-[#eaf9fc] shadow-[0_4px_0_#25384a]'
                        : 'border-[#d6cab2] bg-white hover:border-[#25384a] hover:bg-[#f7fdff]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl border-2 border-[#25384a] text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: track.badgeHex }}
                        >
                          <TrackThemeIcon theme={track.id} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm sm:text-base font-black text-[#25384a] leading-tight">
                              {track.nameZh}
                            </span>
                            <span
                              className="px-1.5 py-0.5 rounded-md text-[10px] font-black text-white leading-none"
                              style={{ backgroundColor: track.badgeHex }}
                            >
                              {track.difficultyZh}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-0.5 text-[#f59e0b]" aria-label={`难度 ${track.difficultyStars} 星`}>
                            {[1, 2, 3, 4].map((s) => (
                              <Star
                                key={s}
                                className={`w-3 h-3 ${s <= track.difficultyStars ? 'fill-[#f59e0b] text-[#d97706]' : 'text-[#d9d2c3]'}`}
                              />
                            ))}
                            <span className="ml-1 text-[10px] font-bold text-[#667d8e]">{track.nameEn}</span>
                          </div>
                        </div>
                      </div>

                      {active && (
                        <span className="w-6 h-6 rounded-full bg-[#10b981] border-2 border-[#25384a] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs font-bold text-[#3f596c] leading-snug">{track.descriptionZh}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-t-2 border-[#e9dec9] bg-[#fff9ec]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] text-sm font-extrabold text-[#25384a] cursor-pointer"
          >
            返回主页
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartSolo();
            }}
            className="px-6 py-2.5 rounded-xl border-[2.5px] border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white text-sm sm:text-base font-black shadow-[0_3px_0_#25384a] cursor-pointer"
          >
            立即出发骑行
          </button>
        </div>
      </div>
    </div>
  );
};
