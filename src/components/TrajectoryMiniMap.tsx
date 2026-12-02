import React, { useId, useMemo } from 'react';
import {
  buildFieldHeatmapGrid,
  getHeatmapColor,
  type HeatmapBucketTuple,
} from '../game/heatmap';
import { getTrackCenterX, getTrackWidth } from '../game/trackMath';
import type { SpectatorRosterEntry } from '../game/spectator';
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
  showHeatmap: boolean;
  heatmapBuckets?: HeatmapBucketTuple[];
  spectating?: boolean;
  lockedRacer?: SpectatorRosterEntry | null;
  onToggleExpand: () => void;
  onToggleHeatmap: () => void;
}

/**
 * Live Real-Time Cycling Trajectory & Full-Field Track Heatmap Mini-Map!
 * Projects the curving coastal boardwalk corridor around the player, overlays a
 * translucent color-gradient heatmap aggregated from all players' riding data
 * (plus optimal route guide line for novice riders), and plots live trajectories
 * and markers for the local rider and online rivals.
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
  showHeatmap,
  heatmapBuckets,
  spectating = false,
  lockedRacer = null,
  onToggleExpand,
  onToggleHeatmap,
}) => {
  const uid = useId().replace(/:/g, '');
  const corridorClipId = `mm-corridor-${uid}`;
  const heatBlurId = `mm-heatblur-${uid}`;

  const width = expanded ? 228 : spectating ? 182 : 148;
  const height = expanded ? 252 : spectating ? 182 : 176;

  const focusPos =
    spectating && lockedRacer
      ? { x: lockedRacer.x, z: lockedRacer.z, speed: lockedRacer.speed }
      : playerPos;

  const {
    leftEdgePath,
    centerDashPath,
    heatmapQuads,
    optimalRoutePath,
    heatmapMeta,
    playerPathGroups,
    otherRivalPaths,
    lockedRivalPath,
    playerScreen,
    finishY,
  } = useMemo(() => {
    const zMin = focusPos.z - (expanded ? 65 : 38);
    const zMax = focusPos.z + (expanded ? 115 : 82);
    const zSpan = zMax - zMin;
    const centerAnchorX = getTrackCenterX(focusPos.z + 18, trackSeed, trackTheme);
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
    const steps = 22;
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

    // Compute full-field translucent track heatmap cells & optimal guidance spine
    const hQuads: Array<{ key: string; d: string; fill: string }> = [];
    let optPath = '';
    let hMeta = {
      totalSamples: trail.length,
      activeRiderCount: 1 + rivals.filter((r) => r.alive && !r.dnf).length,
      cellCount: 0,
    };

    if (showHeatmap) {
      const grid = buildFieldHeatmapGrid({
        zMin,
        zMax,
        trackSeed,
        trackTheme,
        playerPos: focusPos,
        playerTrail: spectating ? [] : trail,
        rivals,
        serverBuckets: heatmapBuckets,
        includeBaseline: true,
      });

      for (let i = 0; i < grid.cells.length; i++) {
        const cell = grid.cells[i];
        // Slight overlap in z & laneNorm lets the blur filter fuse adjacent bands seamlessly
        const z0 = Math.max(-2, cell.zStart - 0.35);
        const z1 = cell.zEnd + 0.35;
        const ln0 = Math.max(-1.05, cell.laneNormStart - 0.06);
        const ln1 = Math.min(1.05, cell.laneNormEnd + 0.06);

        const cx0 = getTrackCenterX(z0, trackSeed, trackTheme);
        const hw0 = getTrackWidth(z0, trackSeed, trackTheme) * 0.5;
        const cx1 = getTrackCenterX(z1, trackSeed, trackTheme);
        const hw1 = getTrackWidth(z1, trackSeed, trackTheme) * 0.5;

        const p00 = toSvg(cx0 + ln0 * hw0, z0);
        const p10 = toSvg(cx0 + ln1 * hw0, z0);
        const p11 = toSvg(cx1 + ln1 * hw1, z1);
        const p01 = toSvg(cx1 + ln0 * hw1, z1);

        const color = getHeatmapColor(cell.intensity);
        hQuads.push({
          key: cell.key,
          d: `M ${p00.x.toFixed(1)} ${p00.y.toFixed(1)} L ${p10.x.toFixed(1)} ${p10.y.toFixed(1)} L ${p11.x.toFixed(1)} ${p11.y.toFixed(1)} L ${p01.x.toFixed(1)} ${p01.y.toFixed(1)} Z`,
          fill: color.css,
        });
      }

      // Build smooth optimal route spine ahead of the player so novices see the ideal lane
      const spinePts: string[] = [];
      for (let i = 0; i < grid.optimalSpine.length; i++) {
        const sp = grid.optimalSpine[i];
        if (sp.z < focusPos.z - 6 || sp.z > zMax) continue;
        const cx = getTrackCenterX(sp.z, trackSeed, trackTheme);
        const hw = getTrackWidth(sp.z, trackSeed, trackTheme) * 0.5;
        const pt = toSvg(cx + sp.laneNorm * hw, sp.z);
        spinePts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      }
      if (spinePts.length >= 2) {
        optPath = `M ${spinePts.join(' L ')}`;
      }

      hMeta = {
        totalSamples: grid.totalSamples,
        activeRiderCount: grid.activeRiderCount,
        cellCount: hQuads.length,
      };
    }

    // Batch visible player trajectory segments by speed tier into at most 3 SVG <path> nodes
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

    const pathGroups: Array<{ id: 'base' | 'fast' | 'boost'; stroke: string; d: string }> = [];
    if (baseCmds.length > 0) pathGroups.push({ id: 'base', stroke: playerColor, d: baseCmds.join(' ') });
    if (fastCmds.length > 0) pathGroups.push({ id: 'fast', stroke: '#38bdf8', d: fastCmds.join(' ') });
    if (boostCmds.length > 0) pathGroups.push({ id: 'boost', stroke: '#fde047', d: boostCmds.join(' ') });

    // Rivals live trajectories & dots (separating locked spectator target so it renders cleanly on top)
    const rPaths = rivals.map((r) => {
      const pts: string[] = [];
      for (let i = 0; i < r.trail.length; i++) {
        const pt = r.trail[i];
        if (pt.z < zMin - 6 || pt.z > zMax + 6) continue;
        const p = toSvg(pt.x, pt.z);
        pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      }
      const pos = toSvg(r.x, r.z);
      if (pts.length === 1) {
        pts.push(`${pos.x.toFixed(1)},${pos.y.toFixed(1)}`);
      }
      return {
        id: r.id,
        name: r.name,
        color: r.color,
        isLocked: Boolean(spectating && lockedRacer && r.id === lockedRacer.id),
        path: pts.length >= 2 ? `M ${pts.join(' L ')}` : '',
        x: pos.x,
        y: pos.y,
        inView: pos.y >= -6 && pos.y <= height + 6,
      };
    });

    const lockedPath = rPaths.find((r) => r.isLocked) ?? null;
    const otherPaths = rPaths.filter((r) => !r.isLocked);

    const pScr = toSvg(focusPos.x, focusPos.z);
    const fin = mode === 'multiplayer' ? toSvg(getTrackCenterX(raceGoal, trackSeed, trackTheme), raceGoal) : null;

    return {
      leftEdgePath: corridorPolygon,
      centerDashPath: centerLine,
      heatmapQuads: hQuads,
      optimalRoutePath: optPath,
      heatmapMeta: hMeta,
      playerPathGroups: spectating ? [] : pathGroups,
      otherRivalPaths: otherPaths,
      lockedRivalPath: lockedPath,
      playerScreen: pScr,
      finishY: fin && fin.y >= 0 && fin.y <= height ? fin.y : null,
    };
  }, [
    focusPos,
    trail,
    rivals,
    trackSeed,
    trackTheme,
    mode,
    raceGoal,
    playerColor,
    expanded,
    showHeatmap,
    heatmapBuckets,
    spectating,
    lockedRacer,
    width,
    height,
  ]);

  return (
    <div
      className="pointer-events-auto rounded-2xl border-2 border-[#25384a] overflow-hidden shadow-[0_4px_0_rgba(24,42,58,0.35)]"
      style={{ backgroundColor: 'rgba(13, 108, 130, 0.88)', width }}
      data-testid="trajectory-minimap"
      data-heatmap={showHeatmap ? 'on' : 'off'}
    >
      <div className="flex items-center justify-between gap-1 px-2 py-1.5 border-b border-white/15">
        <span className="text-[11px] font-bold tracking-wide text-[#e8fbff] whitespace-nowrap truncate">
          {spectating ? '观战轨迹小地图' : expanded ? '赛道轨迹热力图' : '赛道轨迹'}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            tabIndex={-1}
            data-testid="minimap-heatmap-toggle"
            aria-pressed={showHeatmap}
            aria-label={showHeatmap ? '关闭赛道热力图' : '开启赛道热力图'}
            title="切换赛道热力图 [H]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleHeatmap();
            }}
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer whitespace-nowrap transition-colors ${
              showHeatmap
                ? 'bg-[#f97316] text-white hover:bg-[#ea580c]'
                : 'bg-black/25 text-[#d4f2fa] hover:text-white'
            }`}
          >
            热力
          </button>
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
      </div>

      {/* Synchronized Spectator Locked Player Position & Track Ranking Banner */}
      {spectating && lockedRacer && (
        <div
          className="px-2 py-1.5 bg-[#093647]/90 border-b border-white/15 text-[#eefbff]"
          data-testid="minimap-spectate-info"
          data-locked-id={lockedRacer.id}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white shrink-0"
                style={{ backgroundColor: lockedRacer.color }}
              />
              <span className="text-[11px] font-extrabold truncate" data-testid="minimap-spectate-name">
                {lockedRacer.name}
              </span>
            </div>
            <span
              className="text-[10px] font-black font-hud-num px-1.5 py-0.5 rounded bg-[#ffe484] text-[#25384a] shrink-0 leading-none"
              data-testid="minimap-spectate-rank"
            >
              第 {lockedRacer.rank}/{lockedRacer.totalRacers} 名
            </span>
          </div>
          <div
            className="mt-1 flex items-center justify-between gap-1 text-[10px] font-bold font-hud-num text-[#bceeff]"
            data-testid="minimap-spectate-pos"
          >
            <span>
              位置 {Math.round(lockedRacer.z)}m / {raceGoal}m
            </span>
            <span>
              {lockedRacer.finished
                ? '已完赛'
                : lockedRacer.dnf
                  ? 'DNF'
                  : `${lockedRacer.progressPct}%`}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${lockedRacer.progressPct}%`,
                backgroundColor: lockedRacer.color,
              }}
            />
          </div>
        </div>
      )}

      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block"
        aria-label="实时骑行轨迹与赛道热力图"
      >
        <defs>
          {leftEdgePath && (
            <clipPath id={corridorClipId}>
              <path d={leftEdgePath} />
            </clipPath>
          )}
          <filter id={heatBlurId} x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur stdDeviation={expanded ? '2.0' : '1.4'} />
          </filter>
        </defs>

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

        {/* Boardwalk deck corridor (switches to deep translucent coastal slate in heatmap mode for high contrast) */}
        {leftEdgePath && (
          <path
            d={leftEdgePath}
            fill={showHeatmap ? '#213c4f' : '#d9b280'}
            stroke={showHeatmap ? '#a5e6f5' : '#f5e3be'}
            strokeWidth="2.5"
            opacity="0.94"
          />
        )}

        {/* Translucent full-field rider density heatmap clipped smoothly to boardwalk corridor */}
        {showHeatmap && leftEdgePath && heatmapQuads.length > 0 && (
          <g
            clipPath={`url(#${corridorClipId})`}
            data-testid="minimap-heatmap-layer"
            data-cells={heatmapMeta.cellCount}
          >
            <g filter={`url(#${heatBlurId})`}>
              {heatmapQuads.map((q) => (
                <path key={q.key} d={q.d} fill={q.fill} />
              ))}
            </g>
          </g>
        )}

        {/* Boardwalk center divider line */}
        {centerDashPath && (
          <path
            d={centerDashPath}
            fill="none"
            stroke={showHeatmap ? 'rgba(255, 255, 255, 0.24)' : 'rgba(90, 58, 28, 0.30)'}
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}

        {/* Optimal crowd-concentrated route guide spine for novice steering */}
        {showHeatmap && optimalRoutePath && (
          <path
            d={optimalRoutePath}
            fill="none"
            stroke="rgba(255, 250, 224, 0.88)"
            strokeWidth={expanded ? '2.1' : '1.6'}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="3 4"
            data-testid="minimap-optimal-route"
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

        {/* Online Rivals live cycling trajectories (dimmed for non-locked racers during Spectate) */}
        {otherRivalPaths.map((r) => (
          <g key={r.id}>
            {r.path && (
              <path
                d={r.path}
                fill="none"
                stroke={r.color}
                strokeWidth={spectating ? '1.8' : '2.5'}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={spectating ? '0.38' : '0.88'}
              />
            )}
            {r.inView && (
              <circle
                cx={r.x}
                cy={r.y}
                r={spectating ? '3.5' : '4.2'}
                fill={r.color}
                stroke="#ffffff"
                strokeWidth={spectating ? '1.2' : '1.5'}
                opacity={spectating ? '0.78' : '1'}
              />
            )}
          </g>
        ))}

        {/* Spectator Mode: Locked Racer Highlighted Trajectory & Target Reticle */}
        {spectating && lockedRacer && (
          <g>
            {lockedRivalPath?.path && (
              <>
                <path
                  d={lockedRivalPath.path}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.88)"
                  strokeWidth="6.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={lockedRivalPath.path}
                  fill="none"
                  stroke={lockedRacer.color}
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  data-testid="minimap-locked-trail"
                />
              </>
            )}
            <g
              transform={`translate(${playerScreen.x.toFixed(1)}, ${playerScreen.y.toFixed(1)})`}
              data-testid="minimap-locked-marker"
            >
              <circle
                r="10.5"
                fill="none"
                stroke="#ffe484"
                strokeWidth="2"
                strokeDasharray="3.5 2.5"
              />
              <circle r="6.4" fill="#ffffff" stroke="#25384a" strokeWidth="2" />
              <path d="M 0 -4.2 L 3.6 2.8 L 0 1.2 L -3.6 2.8 Z" fill={lockedRacer.color} />
            </g>
          </g>
        )}

        {/* Local Player live cycling trajectory batched into <=3 speed-colored SVG paths */}
        {!spectating &&
          playerPathGroups.map((grp) => (
            <path
              key={grp.id}
              d={grp.d}
              fill="none"
              stroke={grp.stroke}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          ))}

        {/* Local Player live pelican chevron marker */}
        {!spectating && (
          <g transform={`translate(${playerScreen.x.toFixed(1)}, ${playerScreen.y.toFixed(1)})`}>
            <circle r="6" fill="#ffffff" stroke="#25384a" strokeWidth="2" />
            <path d="M 0 -4 L 3.4 2.8 L 0 1.2 L -3.4 2.8 Z" fill="#f97316" />
          </g>
        )}
      </svg>

      {/* Translucent gradient legend bar when heatmap is active */}
      {showHeatmap && (
        <div
          className="px-2 py-1 border-t border-white/15 bg-black/25 flex items-center gap-1.5 text-[9.5px] font-bold text-[#e8fbff]"
          data-testid="minimap-heatmap-legend"
        >
          <span className="text-[#9be7ff] shrink-0">稀疏</span>
          <div
            className="h-2 flex-1 rounded-full border border-white/25"
            style={{
              background:
                'linear-gradient(90deg, rgba(56,189,248,0.45) 0%, rgba(250,204,21,0.78) 48%, rgba(249,115,22,0.88) 78%, rgba(239,68,68,0.95) 100%)',
            }}
            aria-hidden="true"
          />
          <span className="text-[#ffd2b5] shrink-0">集中路线</span>
        </div>
      )}

      <div className="flex items-center justify-between px-2.5 py-1 text-[10.5px] font-hud-num text-[#e8fbff] bg-black/20">
        <span>{Math.round(focusPos.speed * 3.6)} km/h</span>
        <span>
          {spectating && lockedRacer
            ? `锁定轨迹 · ${lockedRacer.trail.length}点`
            : showHeatmap
              ? `${heatmapMeta.activeRiderCount}人 · ${heatmapMeta.totalSamples}采样`
              : `${trail.length} 轨迹点`}
        </span>
      </div>
    </div>
  );
});
