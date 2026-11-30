import React, { useMemo } from 'react';
import { getTrackCenterX, getTrackWidth } from '../game/trackMath';
import type { TrackThemeId } from '../game/tracks';
import type { GameMode, RivalSnapshot, TrailPoint } from '../game/types';

interface TrajectoryMiniMapProps {
  playerPos: { x: number; z: number; speed: number };
  trail: TrailPoint[];
  rivals: RivalSnapshot[];
  trackSeed: number;
  trackTheme?: TrackThemeId;
  mode: GameMode;
  raceGoal: number;
  playerColor: string;
  expanded: boolean;
  onToggleExpand: () => void;
}

/**
 * Live Real-Time Cycling Trajectory Mini-Map!
 * Projects the curving coastal boardwalk corridor around the player, plots the
 * player's live cycling trajectory colored by speed, and plots all online rivals'
 * real-time trajectories & markers on the same nautical route radar.
 */
export const TrajectoryMiniMap: React.FC<TrajectoryMiniMapProps> = React.memo(({
  playerPos,
  trail,
  rivals,
  trackSeed,
  trackTheme = 'tropical',
  mode,
  raceGoal,
  playerColor,
  expanded,
  onToggleExpand,
}) => {
  const width = expanded ? 210 : 136;
  const height = expanded ? 248 : 176;

  const { leftEdgePath, centerDashPath, playerPathGroups, rivalPaths, playerScreen, finishY } =
    useMemo(() => {
      const zMin = playerPos.z - (expanded ? 65 : 38);
      const zMax = playerPos.z + (expanded ? 115 : 82);
      const zSpan = zMax - zMin;
      const centerAnchorX = getTrackCenterX(playerPos.z + 18, trackSeed, trackTheme);
      const xScale = expanded ? 4.4 : 3.2;

      const toSvg = (wx: number, wz: number) => {
        const sx = width * 0.5 + (wx - centerAnchorX) * xScale;
        const sy = height - ((wz - zMin) / zSpan) * height;
        return { x: sx, y: sy };
      };

      // Build coastal boardwalk corridor polygon
      const leftPts: string[] = [];
      const rightPts: string[] = [];
      const midPts: string[] = [];
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const z = zMin + (i / steps) * zSpan;
        if (z < -4) continue;
        const cx = getTrackCenterX(z, trackSeed, trackTheme);
        const hw = getTrackWidth(z, trackSeed, trackTheme) * 0.5;
        const lp = toSvg(cx - hw, z);
        const rp = toSvg(cx + hw, z);
        const mp = toSvg(cx, z);
        leftPts.push(`${lp.x.toFixed(1)},${lp.y.toFixed(1)}`);
        rightPts.unshift(`${rp.x.toFixed(1)},${rp.y.toFixed(1)}`);
        midPts.push(`${mp.x.toFixed(1)},${mp.y.toFixed(1)}`);
      }

      const corridorPolygon =
        leftPts.length >= 2 ? `M ${leftPts.join(' L ')} L ${rightPts.join(' L ')} Z` : '';
      const centerLine = midPts.length >= 2 ? `M ${midPts.join(' L ')}` : '';

      // Batch visible player trajectory segments by speed tier into at most 3 SVG <path> nodes!
      const baseCmds: string[] = [];
      const fastCmds: string[] = [];
      const boostCmds: string[] = [];
      let prevPt: TrailPoint | null = null;
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        if (pt.z < zMin - 4 || pt.z > zMax + 4) {
          prevPt = null;
          continue;
        }
        if (prevPt) {
          const a = toSvg(prevPt.x, prevPt.z);
          const b = toSvg(pt.x, pt.z);
          const cmd = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
          if (pt.speed >= 21) boostCmds.push(cmd);
          else if (pt.speed >= 17.5) fastCmds.push(cmd);
          else baseCmds.push(cmd);
        }
        prevPt = pt;
      }

      const pathGroups: Array<{ stroke: string; d: string }> = [];
      if (baseCmds.length > 0) pathGroups.push({ stroke: playerColor, d: baseCmds.join(' ') });
      if (fastCmds.length > 0) pathGroups.push({ stroke: '#38bdf8', d: fastCmds.join(' ') });
      if (boostCmds.length > 0) pathGroups.push({ stroke: '#fde047', d: boostCmds.join(' ') });

      // Rivals live trajectories & dots
      const rPaths = rivals.map((r) => {
        const pts: string[] = [];
        for (let i = 0; i < r.trail.length; i++) {
          const pt = r.trail[i];
          if (pt.z < zMin - 6 || pt.z > zMax + 6) continue;
          const p = toSvg(pt.x, pt.z);
          pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
        }
        const pos = toSvg(r.x, r.z);
        return {
          id: r.id,
          name: r.name,
          color: r.color,
          path: pts.length >= 2 ? `M ${pts.join(' L ')}` : '',
          x: pos.x,
          y: pos.y,
          inView: pos.y >= -6 && pos.y <= height + 6,
        };
      });

      const pScr = toSvg(playerPos.x, playerPos.z);
      const fin = mode === 'multiplayer' ? toSvg(getTrackCenterX(raceGoal, trackSeed, trackTheme), raceGoal) : null;

      return {
        leftEdgePath: corridorPolygon,
        centerDashPath: centerLine,
        playerPathGroups: pathGroups,
        rivalPaths: rPaths,
        playerScreen: pScr,
        finishY: fin && fin.y >= 0 && fin.y <= height ? fin.y : null,
      };
    }, [playerPos, trail, rivals, trackSeed, trackTheme, mode, raceGoal, playerColor, expanded, width, height]);

  return (
    <div
      className="pointer-events-auto rounded-2xl border-2 border-[#25384a] overflow-hidden shadow-[0_4px_0_rgba(24,42,58,0.35)]"
      style={{ backgroundColor: 'rgba(13, 108, 130, 0.86)', width }}
      data-testid="trajectory-minimap"
    >
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/15">
        <span className="text-[11px] font-bold tracking-wide text-[#e8fbff] whitespace-nowrap">
          实时骑行轨迹
        </span>
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleExpand();
          }}
          aria-label={expanded ? '收起轨迹地图' : '放大轨迹地图'}
          className="text-[10px] font-bold text-[#ffe7a3] hover:text-white px-1.5 py-0.5 rounded bg-black/25 cursor-pointer whitespace-nowrap"
        >
          {expanded ? '缩小' : '放大'}
        </button>
      </div>

      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block"
        aria-label="实时骑行轨迹图"
      >
        {/* Subtle nautical wave grid lines */}
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            x1={0}
            y1={height * ratio}
            x2={width}
            y2={height * ratio}
            stroke="rgba(255,255,255,0.12)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
        ))}

        {/* Boardwalk deck corridor */}
        {leftEdgePath && (
          <path
            d={leftEdgePath}
            fill="#d9b280"
            stroke="#f5e3be"
            strokeWidth="2.5"
            opacity="0.92"
          />
        )}
        {centerDashPath && (
          <path
            d={centerDashPath}
            fill="none"
            stroke="rgba(90, 58, 28, 0.35)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}

        {/* Multiplayer Finish Line marker */}
        {finishY !== null && (
          <g>
            <line
              x1={8}
              y1={finishY}
              x2={width - 8}
              y2={finishY}
              stroke="#ff5c4d"
              strokeWidth="3"
              strokeDasharray="5 4"
            />
            <text
              x={width - 10}
              y={Math.max(12, finishY - 4)}
              textAnchor="end"
              fill="#fff7eb"
              fontSize="9"
              fontWeight="700"
            >
              终点
            </text>
          </g>
        )}

        {/* Online Rivals live cycling trajectories */}
        {rivalPaths.map((r) => (
          <g key={r.id}>
            {r.path && (
              <path
                d={r.path}
                fill="none"
                stroke={r.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.88"
              />
            )}
            {r.inView && (
              <circle
                cx={r.x}
                cy={r.y}
                r="4.2"
                fill={r.color}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            )}
          </g>
        ))}

        {/* Player live cycling trajectory batched into <=3 speed-colored SVG paths */}
        {playerPathGroups.map((grp) => (
          <path
            key={grp.stroke}
            d={grp.d}
            fill="none"
            stroke={grp.stroke}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        ))}

        {/* Player live pelican chevron marker */}
        <g transform={`translate(${playerScreen.x.toFixed(1)}, ${playerScreen.y.toFixed(1)})`}>
          <circle r="6" fill="#ffffff" stroke="#25384a" strokeWidth="2" />
          <path d="M 0 -4 L 3.4 2.8 L 0 1.2 L -3.4 2.8 Z" fill="#f97316" />
        </g>
      </svg>

      <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-hud-num text-[#e8fbff] bg-black/20">
        <span>{Math.round(playerPos.speed * 3.6)} km/h</span>
        <span>{trail.length} 轨迹点</span>
      </div>
    </div>
  );
});
