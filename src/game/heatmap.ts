import {
  SEGMENT_LENGTH,
  generateSegmentEntities,
  getSegmentGap,
  getTrackCenterX,
  getTrackWidth,
} from './trackMath.ts';
import type { TrackThemeId } from './tracks.ts';
import type { RivalSnapshot, TrailPoint } from './types.ts';

/** Longitudinal slice length (meters) for track heatmap density cells */
export const HEATMAP_Z_STEP = 5;

/** Lateral lane buckets across boardwalk width [-1, +1] */
export const HEATMAP_LANE_COUNT = 5;

/** Compact wire format: [zBin, laneBin, weight] */
export type HeatmapBucketTuple = [number, number, number];

export interface QuantizedTrackSample {
  zBin: number;
  laneBin: number;
  laneNorm: number; // -1 (left edge) .. +1 (right edge)
  onTrack: boolean;
}

export interface HeatmapRenderCell {
  key: string;
  zBin: number;
  laneBin: number;
  zStart: number;
  zEnd: number;
  laneNormStart: number;
  laneNormEnd: number;
  rawWeight: number;
  intensity: number; // 0..1 normalized smoothed density
}

export interface OptimalRoutePoint {
  z: number;
  laneNorm: number;
  intensity: number;
}

export interface FieldHeatmapResult {
  cells: HeatmapRenderCell[];
  optimalSpine: OptimalRoutePoint[];
  totalSamples: number;
  activeRiderCount: number;
  maxDensity: number;
}

export function heatmapBucketKey(zBin: number, laneBin: number): string {
  return `${zBin}:${laneBin}`;
}

/**
 * Projects a world (x, z) riding point onto normalized track-relative coordinates
 * (zBin, laneBin) so curved coastal boardwalk traffic aligns accurately across
 * all players, sessions, and expanded MiniMap views.
 */
export function quantizeTrackPoint(
  x: number,
  z: number,
  trackSeed: number,
  trackTheme: TrackThemeId = 'tropical'
): QuantizedTrackSample {
  if (!Number.isFinite(x) || !Number.isFinite(z) || z < 0) {
    return { zBin: 0, laneBin: Math.floor(HEATMAP_LANE_COUNT / 2), laneNorm: 0, onTrack: false };
  }

  const center = getTrackCenterX(z, trackSeed, trackTheme);
  const halfWidth = Math.max(1, getTrackWidth(z, trackSeed, trackTheme) * 0.5);
  const laneNorm = (x - center) / halfWidth;
  const onTrack = Math.abs(laneNorm) <= 1.18;

  const clampedNorm = Math.max(-0.999, Math.min(0.999, laneNorm));
  const laneRatio = (clampedNorm + 1) * 0.5; // 0..1
  const laneBin = Math.max(
    0,
    Math.min(HEATMAP_LANE_COUNT - 1, Math.floor(laneRatio * HEATMAP_LANE_COUNT))
  );
  const zBin = Math.max(0, Math.floor(z / HEATMAP_Z_STEP));

  return { zBin, laneBin, laneNorm, onTrack };
}

/**
 * Accumulates riding coordinate samples into a (zBin:laneBin -> weight) map,
 * skipping off-track outliers so the heatmap only reinforces valid boardwalk routes.
 */
export function accumulateHeatmapSamples(
  buckets: Map<string, number>,
  samples: Array<{ x: number; z: number }>,
  trackSeed: number,
  trackTheme: TrackThemeId = 'tropical',
  weightPerSample = 1
): number {
  let added = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const q = quantizeTrackPoint(s.x, s.z, trackSeed, trackTheme);
    if (!q.onTrack) continue;
    const key = heatmapBucketKey(q.zBin, q.laneBin);
    buckets.set(key, (buckets.get(key) ?? 0) + weightPerSample);
    added += 1;
  }
  return added;
}

/**
 * Serializes a bucket map into compact [zBin, laneBin, weight] tuples capped to `maxEntries`
 * (prioritizing highest-density buckets) for lightweight WebSocket/API transfer.
 */
export function serializeHeatmapBuckets(
  buckets: Map<string, number>,
  maxEntries = 1400
): HeatmapBucketTuple[] {
  const entries: HeatmapBucketTuple[] = [];
  for (const [key, val] of buckets.entries()) {
    if (val <= 0.01) continue;
    const sep = key.indexOf(':');
    if (sep <= 0) continue;
    const zBin = Number(key.slice(0, sep));
    const laneBin = Number(key.slice(sep + 1));
    if (!Number.isInteger(zBin) || !Number.isInteger(laneBin)) continue;
    if (laneBin < 0 || laneBin >= HEATMAP_LANE_COUNT || zBin < 0) continue;
    entries.push([zBin, laneBin, Number(val.toFixed(2))]);
  }
  if (entries.length <= maxEntries) return entries;
  entries.sort((a, b) => b[2] - a[2]);
  return entries.slice(0, maxEntries);
}

/**
 * Converts serialized wire tuples back into a fast lookup Map.
 */
export function deserializeHeatmapBuckets(
  tuples: HeatmapBucketTuple[] | undefined | null
): Map<string, number> {
  const map = new Map<string, number>();
  if (!Array.isArray(tuples)) return map;
  for (let i = 0; i < tuples.length; i++) {
    const item = tuples[i];
    if (!Array.isArray(item) || item.length < 3) continue;
    const zBin = Math.floor(Number(item[0]));
    const laneBin = Math.floor(Number(item[1]));
    const weight = Number(item[2]);
    if (
      !Number.isFinite(zBin) ||
      !Number.isFinite(laneBin) ||
      !Number.isFinite(weight) ||
      zBin < 0 ||
      laneBin < 0 ||
      laneBin >= HEATMAP_LANE_COUNT ||
      weight <= 0
    ) {
      continue;
    }
    const key = heatmapBucketKey(zBin, laneBin);
    map.set(key, (map.get(key) ?? 0) + weight);
  }
  return map;
}

/**
 * Generates deterministic track-aware baseline route weights for a visible Z window
 * using the actual boardwalk's fish streams, boost ramps, and hazard-free corridors.
 * Weighted lightly so real full-field player riding data always dominates as riders
 * race across the track, while ensuring novices immediately see optimal lines ahead.
 */
export function buildTrackGuidanceBaseline(
  zMin: number,
  zMax: number,
  trackSeed: number,
  trackTheme: TrackThemeId = 'tropical',
  baseWeight = 0.55
): Map<string, number> {
  const baseline = new Map<string, number>();
  const segStart = Math.max(0, Math.floor(Math.max(0, zMin) / SEGMENT_LENGTH));
  const segEnd = Math.max(segStart, Math.ceil(Math.max(0, zMax) / SEGMENT_LENGTH));

  for (let seg = segStart; seg <= segEnd; seg++) {
    const { fish, hazards } = generateSegmentEntities(seg, trackSeed, trackTheme);
    const gap = getSegmentGap(seg, trackSeed, trackTheme);

    // 1. Fish lines naturally trace high-value rhythmic lines
    for (let i = 0; i < fish.length; i++) {
      const f = fish[i];
      if (f.z < zMin - HEATMAP_Z_STEP || f.z > zMax + HEATMAP_Z_STEP) continue;
      const halfW = Math.max(1, getTrackWidth(f.z, trackSeed, trackTheme) * 0.5);
      const laneNorm = Math.max(-0.95, Math.min(0.95, f.laneOffset / halfW));
      const laneBin = Math.max(
        0,
        Math.min(HEATMAP_LANE_COUNT - 1, Math.floor(((laneNorm + 1) * 0.5) * HEATMAP_LANE_COUNT))
      );
      const zBin = Math.max(0, Math.floor(f.z / HEATMAP_Z_STEP));
      const key = heatmapBucketKey(zBin, laneBin);
      baseline.set(key, (baseline.get(key) ?? 0) + baseWeight * 0.95);
    }

    // 2. Boost ramps draw riders toward high-speed launch lines; static hazards steer riders to opposite lane
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (h.z < zMin - HEATMAP_Z_STEP || h.z > zMax + HEATMAP_Z_STEP) continue;
      const halfW = Math.max(1, getTrackWidth(h.z, trackSeed, trackTheme) * 0.5);
      const zBin = Math.max(0, Math.floor(h.z / HEATMAP_Z_STEP));

      if (h.kind === 'ramp') {
        const laneNorm = Math.max(-0.95, Math.min(0.95, h.laneOffset / halfW));
        const laneBin = Math.max(
          0,
          Math.min(HEATMAP_LANE_COUNT - 1, Math.floor(((laneNorm + 1) * 0.5) * HEATMAP_LANE_COUNT))
        );
        const key = heatmapBucketKey(zBin, laneBin);
        baseline.set(key, (baseline.get(key) ?? 0) + baseWeight * 1.65);
      } else if (h.kind === 'barricade' || h.kind === 'scattered_planks') {
        // Favor the opposite clear lane around static boardwalk obstacles
        const avoidNorm = h.laneOffset >= 0 ? -0.52 : 0.52;
        const avoidBin = Math.max(
          0,
          Math.min(HEATMAP_LANE_COUNT - 1, Math.floor(((avoidNorm + 1) * 0.5) * HEATMAP_LANE_COUNT))
        );
        const key = heatmapBucketKey(zBin, avoidBin);
        baseline.set(key, (baseline.get(key) ?? 0) + baseWeight * 1.35);
      }
    }

    // 3. Centerline safety reinforcement over jumpable gaps
    if (gap) {
      const midZ = (gap.zStart + gap.zEnd) * 0.5;
      if (midZ >= zMin - HEATMAP_Z_STEP && midZ <= zMax + HEATMAP_Z_STEP) {
        const zBin = Math.max(0, Math.floor(midZ / HEATMAP_Z_STEP));
        const centerBin = Math.floor(HEATMAP_LANE_COUNT / 2);
        const key = heatmapBucketKey(zBin, centerBin);
        baseline.set(key, (baseline.get(key) ?? 0) + baseWeight * 1.45);
      }
    }
  }

  return baseline;
}

export interface BuildFieldHeatmapOptions {
  zMin: number;
  zMax: number;
  trackSeed: number;
  trackTheme?: TrackThemeId;
  playerPos: { x: number; z: number };
  playerTrail: TrailPoint[];
  rivals: RivalSnapshot[];
  serverBuckets?: HeatmapBucketTuple[];
  includeBaseline?: boolean;
}

/**
 * Computes a smooth, normalized full-field riding heatmap for the visible MiniMap window.
 * Merges:
 *  1) Authoritative server-collected riding telemetry across all players on this track/room,
 *  2) Live in-match rival trails & current positions (weighted higher for real-time clustering),
 *  3) Local player's live riding trajectory & current position,
 *  4) Optional lightweight track-guidance baseline for unvisited forward segments.
 */
export function buildFieldHeatmapGrid(options: BuildFieldHeatmapOptions): FieldHeatmapResult {
  const {
    zMin,
    zMax,
    trackSeed,
    trackTheme = 'tropical',
    playerPos,
    playerTrail,
    rivals,
    serverBuckets,
    includeBaseline = true,
  } = options;

  const minZBin = Math.max(0, Math.floor(Math.max(0, zMin) / HEATMAP_Z_STEP));
  const maxZBin = Math.max(minZBin, Math.ceil(Math.max(0, zMax) / HEATMAP_Z_STEP));

  const rawGrid = new Map<string, number>();
  let totalSamples = 0;

  // 1. Server-collected full-field riding telemetry (other players & completed laps)
  if (serverBuckets && serverBuckets.length > 0) {
    for (let i = 0; i < serverBuckets.length; i++) {
      const [zBin, laneBin, weight] = serverBuckets[i];
      if (zBin < minZBin - 1 || zBin > maxZBin + 1) continue;
      if (laneBin < 0 || laneBin >= HEATMAP_LANE_COUNT || weight <= 0) continue;
      const key = heatmapBucketKey(zBin, laneBin);
      rawGrid.set(key, (rawGrid.get(key) ?? 0) + weight * 1.15);
      totalSamples += Math.max(1, Math.round(weight));
    }
  }

  // 2. Live online rivals' trails & real-time positions (strong live cluster signal)
  let activeRivals = 0;
  for (let rIdx = 0; rIdx < rivals.length; rIdx++) {
    const rival = rivals[rIdx];
    if (rival.alive && !rival.dnf) activeRivals += 1;

    if (rival.trail && rival.trail.length > 0) {
      for (let i = 0; i < rival.trail.length; i++) {
        const pt = rival.trail[i];
        if (pt.z < zMin - HEATMAP_Z_STEP || pt.z > zMax + HEATMAP_Z_STEP) continue;
        const q = quantizeTrackPoint(pt.x, pt.z, trackSeed, trackTheme);
        if (!q.onTrack) continue;
        const key = heatmapBucketKey(q.zBin, q.laneBin);
        rawGrid.set(key, (rawGrid.get(key) ?? 0) + 1.8);
        totalSamples += 1;
      }
    }

    if (rival.z >= zMin - HEATMAP_Z_STEP && rival.z <= zMax + HEATMAP_Z_STEP) {
      const q = quantizeTrackPoint(rival.x, rival.z, trackSeed, trackTheme);
      if (q.onTrack) {
        const key = heatmapBucketKey(q.zBin, q.laneBin);
        // Live position carries extra heat so pack concentration pops immediately
        rawGrid.set(key, (rawGrid.get(key) ?? 0) + 3.2);
        totalSamples += 1;
      }
    }
  }

  // 3. Local player trail & current position
  for (let i = 0; i < playerTrail.length; i++) {
    const pt = playerTrail[i];
    if (pt.z < zMin - HEATMAP_Z_STEP || pt.z > zMax + HEATMAP_Z_STEP) continue;
    const q = quantizeTrackPoint(pt.x, pt.z, trackSeed, trackTheme);
    if (!q.onTrack) continue;
    const key = heatmapBucketKey(q.zBin, q.laneBin);
    rawGrid.set(key, (rawGrid.get(key) ?? 0) + 1.35);
    totalSamples += 1;
  }
  const qSelf = quantizeTrackPoint(playerPos.x, playerPos.z, trackSeed, trackTheme);
  if (qSelf.onTrack && qSelf.zBin >= minZBin - 1 && qSelf.zBin <= maxZBin + 1) {
    const key = heatmapBucketKey(qSelf.zBin, qSelf.laneBin);
    rawGrid.set(key, (rawGrid.get(key) ?? 0) + 2.0);
    totalSamples += 1;
  }

  // 4. Track-aware baseline guidance (blends softly so forward optimal routes stay readable)
  if (includeBaseline) {
    const baseline = buildTrackGuidanceBaseline(zMin, zMax, trackSeed, trackTheme, 0.72);
    for (const [key, val] of baseline.entries()) {
      rawGrid.set(key, (rawGrid.get(key) ?? 0) + val);
    }
  }

  // 5. Apply lightweight 3x3 spatial smoothing kernel across adjacent (zBin, laneBin) cells
  const smoothed = new Map<string, number>();
  let maxDensity = 0;

  for (let zBin = minZBin; zBin <= maxZBin; zBin++) {
    for (let laneBin = 0; laneBin < HEATMAP_LANE_COUNT; laneBin++) {
      let acc = 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dl = -1; dl <= 1; dl++) {
          const nz = zBin + dz;
          const nl = laneBin + dl;
          if (nz < 0 || nl < 0 || nl >= HEATMAP_LANE_COUNT) continue;
          const w = rawGrid.get(heatmapBucketKey(nz, nl));
          if (!w) continue;
          const kernelWeight =
            dz === 0 && dl === 0 ? 1.0 : dz === 0 || dl === 0 ? 0.42 : 0.18;
          acc += w * kernelWeight;
        }
      }
      if (acc > 0.05) {
        const key = heatmapBucketKey(zBin, laneBin);
        smoothed.set(key, acc);
        if (acc > maxDensity) maxDensity = acc;
      }
    }
  }

  const cells: HeatmapRenderCell[] = [];
  const optimalSpine: OptimalRoutePoint[] = [];

  if (maxDensity <= 0.05) {
    return {
      cells,
      optimalSpine,
      totalSamples,
      activeRiderCount: 1 + activeRivals,
      maxDensity: 0,
    };
  }

  const laneStep = 2 / HEATMAP_LANE_COUNT;
  // Blend 90th-percentile density with maxDensity so one stationary rider spike
  // never flattens the rest of the track's translucent heat gradient.
  const allValues = Array.from(smoothed.values()).sort((a, b) => a - b);
  const p90 = allValues[Math.min(allValues.length - 1, Math.floor(allValues.length * 0.9))] ?? maxDensity;
  const denom = Math.max(1.15, p90 * 0.72 + maxDensity * 0.28);

  for (let zBin = minZBin; zBin <= maxZBin; zBin++) {
    let bestWeight = 0;
    let weightedLaneSum = 0;
    let totalRowWeight = 0;

    for (let laneBin = 0; laneBin < HEATMAP_LANE_COUNT; laneBin++) {
      const key = heatmapBucketKey(zBin, laneBin);
      const val = smoothed.get(key) ?? 0;
      if (val <= 0) continue;

      const intensity = Math.max(0, Math.min(1, Math.pow(val / denom, 0.78)));
      const laneNormStart = -1 + laneBin * laneStep;
      const laneNormEnd = laneNormStart + laneStep;
      const laneCenter = (laneNormStart + laneNormEnd) * 0.5;

      // Bias optimal spine toward top-density lanes
      const spineWeight = val * val;
      weightedLaneSum += laneCenter * spineWeight;
      totalRowWeight += spineWeight;
      if (val > bestWeight) bestWeight = val;

      if (intensity >= 0.1) {
        cells.push({
          key,
          zBin,
          laneBin,
          zStart: zBin * HEATMAP_Z_STEP,
          zEnd: (zBin + 1) * HEATMAP_Z_STEP,
          laneNormStart,
          laneNormEnd,
          rawWeight: val,
          intensity,
        });
      }
    }

    if (totalRowWeight > 0 && bestWeight / denom >= 0.22) {
      const bestLaneNorm = Math.max(-0.82, Math.min(0.82, weightedLaneSum / totalRowWeight));
      optimalSpine.push({
        z: (zBin + 0.5) * HEATMAP_Z_STEP,
        laneNorm: bestLaneNorm,
        intensity: Math.min(1, bestWeight / denom),
      });
    }
  }

  return {
    cells,
    optimalSpine,
    totalSamples,
    activeRiderCount: 1 + activeRivals,
    maxDensity,
  };
}

export interface HeatmapRgba {
  r: number;
  g: number;
  b: number;
  a: number;
  css: string;
}

/**
 * Maps normalized heatmap density intensity (0..1) into a smooth translucent
 * coastal-readable color gradient:
 *   low  (0.12) -> cool aqua-cyan   rgba(56, 189, 248, 0.22)
 *   mid  (0.50) -> sunlit amber     rgba(250, 204, 21, 0.52)
 *   high (0.80) -> warm coral       rgba(249, 115, 22, 0.68)
 *   peak (1.00) -> hot crimson-red  rgba(239, 68, 68, 0.80)
 */
export function getHeatmapColor(intensity: number): HeatmapRgba {
  const t = Math.max(0, Math.min(1, Number.isFinite(intensity) ? intensity : 0));

  // Color stops: [stop, r, g, b, alpha]
  const stops: Array<[number, number, number, number, number]> = [
    [0.0, 14, 165, 233, 0.14],
    [0.28, 34, 211, 238, 0.42],
    [0.54, 250, 204, 21, 0.66],
    [0.78, 249, 115, 22, 0.8],
    [1.0, 239, 68, 68, 0.9],
  ];

  let lo = stops[0];
  let hi = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i][0] && t <= stops[i + 1][0]) {
      lo = stops[i];
      hi = stops[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, hi[0] - lo[0]);
  const f = Math.max(0, Math.min(1, (t - lo[0]) / span));
  const r = Math.round(lo[1] + (hi[1] - lo[1]) * f);
  const g = Math.round(lo[2] + (hi[2] - lo[2]) * f);
  const b = Math.round(lo[3] + (hi[3] - lo[3]) * f);
  const a = Number((lo[4] + (hi[4] - lo[4]) * f).toFixed(3));

  return {
    r,
    g,
    b,
    a,
    css: `rgba(${r}, ${g}, ${b}, ${a})`,
  };
}
