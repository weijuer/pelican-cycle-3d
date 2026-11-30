import React, { useMemo } from 'react';
import { computeTrailStats, getTrackCenterX } from '../game/trackMath';
import type { RivalSnapshot, TrailPoint } from '../game/types';

interface TrajectorySummaryChartProps {
  trail: TrailPoint[];
  rivals: RivalSnapshot[];
  trackSeed: number;
  playerColor: string;
}

/**
 * Full-run Cycling Trajectory Replay chart rendered inside the finish / game-over card.
 * Displays the entire curving coastal path, your speed-colored cycling line, and rivals' paths.
 */
export const TrajectorySummaryChart: React.FC<TrajectorySummaryChartProps> = ({
  trail,
  rivals,
  trackSeed,
  playerColor,
}) => {
  const stats = useMemo(() => computeTrailStats(trail), [trail]);

  const { width, height, roadPath, playerSegments, rivalLines, startPt, endPt } = useMemo(() => {
    const w = 440;
    const h = 148;
    const padX = 24;
    const padY = 20;

    const maxZ = Math.max(
      40,
      trail.reduce((acc, p) => Math.max(acc, p.z), 0),
      ...rivals.map((r) => r.z)
    );

    let minX = -6;
    let maxX = 6;
    const sampleSteps = 44;
    const roadSamples: Array<{ x: number; z: number }> = [];
    for (let i = 0; i <= sampleSteps; i++) {
      const z = (i / sampleSteps) * maxZ;
      const cx = getTrackCenterX(z, trackSeed);
      roadSamples.push({ x: cx, z });
      if (cx - 4 < minX) minX = cx - 4;
      if (cx + 4 > maxX) maxX = cx + 4;
    }
    for (const p of trail) {
      if (p.x - 2 < minX) minX = p.x - 2;
      if (p.x + 2 > maxX) maxX = p.x + 2;
    }

    const xSpan = Math.max(10, maxX - minX);
    const toSvg = (wx: number, wz: number) => ({
      x: padX + (wz / maxZ) * (w - padX * 2),
      y: padY + ((wx - minX) / xSpan) * (h - padY * 2),
    });

    const roadD =
      roadSamples.length >= 2
        ? `M ${roadSamples
            .map((p) => {
              const s = toSvg(p.x, p.z);
              return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
            })
            .join(' L ')}`
        : '';

    const segs: Array<{ x1: number; y1: number; x2: number; y2: number; stroke: string }> = [];
    for (let i = 1; i < trail.length; i++) {
      const a = toSvg(trail[i - 1].x, trail[i - 1].z);
      const b = toSvg(trail[i].x, trail[i].z);
      const spd = trail[i].speed;
      const stroke = spd >= 21 ? '#facc15' : spd >= 17.5 ? '#0ea5e9' : playerColor;
      segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke });
    }

    const rLines = rivals.map((r) => {
      const d =
        r.trail.length >= 2
          ? `M ${r.trail
              .map((p) => {
                const s = toSvg(p.x, p.z);
                return `${s.x.toFixed(1)},${s.y.toFixed(1)}`;
              })
              .join(' L ')}`
          : '';
      return { id: r.id, name: r.name, color: r.color, d };
    });

    const sPt = trail.length > 0 ? toSvg(trail[0].x, trail[0].z) : toSvg(0, 0);
    const ePt =
      trail.length > 0 ? toSvg(trail[trail.length - 1].x, trail[trail.length - 1].z) : toSvg(0, 0);

    return {
      width: w,
      height: h,
      roadPath: roadD,
      playerSegments: segs,
      rivalLines: rLines,
      startPt: sPt,
      endPt: ePt,
    };
  }, [trail, rivals, trackSeed, playerColor]);

  return (
    <div className="rounded-xl border border-[#d9ccb2] bg-[#e9f7fa] p-3">
      <div className="flex items-center justify-between gap-2 mb-2 text-xs text-[#25384a]">
        <span className="font-bold">本次骑行轨迹复盘</span>
        <span className="font-hud-num text-[#4a6478]">
          均速 {stats.avgSpeedKmh} km/h · 极速 {stats.maxSpeedKmh} km/h · 横向走位 {stats.totalSwerve}m
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[132px] rounded-lg bg-[#1293ad]"
        role="img"
        aria-label="本次完整骑行轨迹曲线"
      >
        {/* Boardwalk corridor reference */}
        {roadPath && (
          <path
            d={roadPath}
            fill="none"
            stroke="#d9b484"
            strokeWidth="16"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.88"
          />
        )}

        {/* Rivals comparison lines */}
        {rivalLines.map((rl) =>
          rl.d ? (
            <path
              key={rl.id}
              d={rl.d}
              fill="none"
              stroke={rl.color}
              strokeWidth="2.2"
              strokeDasharray="4 3"
              opacity="0.85"
            />
          ) : null
        )}

        {/* Player full trajectory colored by speed */}
        {playerSegments.map((seg, i) => (
          <line
            key={i}
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke={seg.stroke}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ))}

        {/* Start & Finish markers */}
        <circle cx={startPt.x} cy={startPt.y} r="4.5" fill="#ffffff" stroke="#25384a" strokeWidth="2" />
        <circle cx={endPt.x} cy={endPt.y} r="5.5" fill="#f97316" stroke="#ffffff" strokeWidth="2" />
      </svg>

      <div className="flex items-center justify-between mt-1.5 text-[11px] text-[#456173]">
        <span>起点 (0m)</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-3 h-1 rounded" style={{ backgroundColor: playerColor }} />
            巡航
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block w-3 h-1 rounded bg-[#facc15]" />
            加速冲刺
          </span>
          {rivals.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-3 h-0.5 border-t-2 border-dashed border-[#fb7185]" />
              在线对手
            </span>
          )}
        </div>
        <span>终点 ({Math.round(trail[trail.length - 1]?.z ?? 0)}m)</span>
      </div>
    </div>
  );
};
