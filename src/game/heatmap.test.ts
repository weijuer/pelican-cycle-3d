import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEATMAP_LANE_COUNT,
  HEATMAP_Z_STEP,
  accumulateHeatmapSamples,
  buildFieldHeatmapGrid,
  deserializeHeatmapBuckets,
  getHeatmapColor,
  quantizeTrackPoint,
  serializeHeatmapBuckets,
  type HeatmapBucketTuple,
} from './heatmap.ts';
import { getTrackCenterX, getTrackWidth } from './trackMath.ts';
import type { RivalSnapshot, TrailPoint } from './types.ts';

test('quantizeTrackPoint maps curved boardwalk centerline to center lane and flags off-track points', () => {
  const seed = 202611;
  const z = 120;
  const cx = getTrackCenterX(z, seed, 'tropical');
  const halfW = getTrackWidth(z, seed, 'tropical') * 0.5;

  const center = quantizeTrackPoint(cx, z, seed, 'tropical');
  assert.equal(center.onTrack, true);
  assert.equal(center.zBin, Math.floor(z / HEATMAP_Z_STEP));
  assert.equal(center.laneBin, Math.floor(HEATMAP_LANE_COUNT / 2));

  const leftEdge = quantizeTrackPoint(cx - halfW * 0.85, z, seed, 'tropical');
  assert.equal(leftEdge.onTrack, true);
  assert.equal(leftEdge.laneBin, 0);

  const rightEdge = quantizeTrackPoint(cx + halfW * 0.85, z, seed, 'tropical');
  assert.equal(rightEdge.onTrack, true);
  assert.equal(rightEdge.laneBin, HEATMAP_LANE_COUNT - 1);

  const wayOff = quantizeTrackPoint(cx + halfW * 2.5, z, seed, 'tropical');
  assert.equal(wayOff.onTrack, false);
});

test('accumulateHeatmapSamples aggregates only valid on-track points and serializes cleanly', () => {
  const seed = 424242;
  const z = 52;
  const cx = getTrackCenterX(z, seed, 'tropical');
  const buckets = new Map<string, number>();

  const added = accumulateHeatmapSamples(
    buckets,
    [
      { x: cx, z },
      { x: cx + 0.1, z: z + 0.5 },
      { x: cx + 18, z }, // off-track outlier ignored
    ],
    seed,
    'tropical',
    2
  );

  assert.equal(added, 2);
  const serialized = serializeHeatmapBuckets(buckets, 50);
  assert.equal(serialized.length, 1);
  assert.equal(serialized[0][0], Math.floor(z / HEATMAP_Z_STEP));
  assert.equal(serialized[0][2], 4);

  const restored = deserializeHeatmapBuckets(serialized);
  assert.equal(restored.get(`${Math.floor(z / HEATMAP_Z_STEP)}:2`), 4);
});

test('buildFieldHeatmapGrid highlights lanes where multiple rivals cluster and shifts optimal spine', () => {
  const seed = 777123;
  const targetZ = 82;
  const cx = getTrackCenterX(targetZ, seed, 'tropical');
  const halfW = getTrackWidth(targetZ, seed, 'tropical') * 0.5;
  const rightLaneX = cx + halfW * 0.72;

  const makeRival = (id: string, xOffset: number): RivalSnapshot => ({
    id,
    name: id,
    color: '#38bdf8',
    isBot: false,
    z: targetZ,
    x: rightLaneX + xOffset,
    y: 0,
    speed: 18,
    lean: 0,
    fish: 5,
    alive: true,
    finished: false,
    finishTime: null,
    trail: [
      { x: getTrackCenterX(targetZ - 8, seed, 'tropical') + halfW * 0.72, z: targetZ - 8, speed: 17 },
      { x: getTrackCenterX(targetZ - 4, seed, 'tropical') + halfW * 0.72, z: targetZ - 4, speed: 18 },
      { x: rightLaneX, z: targetZ, speed: 18 },
    ],
  });

  const rivals = [makeRival('r1', 0), makeRival('r2', -0.1), makeRival('r3', 0.1)];
  const playerTrail: TrailPoint[] = [
    { x: getTrackCenterX(70, seed, 'tropical'), z: 70, y: 0, speed: 15, t: 1 },
  ];

  const result = buildFieldHeatmapGrid({
    zMin: 55,
    zMax: 110,
    trackSeed: seed,
    trackTheme: 'tropical',
    playerPos: { x: getTrackCenterX(72, seed, 'tropical'), z: 72 },
    playerTrail,
    rivals,
    includeBaseline: false,
  });

  assert.equal(result.activeRiderCount, 4);
  assert.ok(result.cells.length > 0, 'Expected heatmap cells from rival cluster');

  const targetZBin = Math.floor(targetZ / HEATMAP_Z_STEP);
  const rightHotCell = result.cells.find(
    (c) => c.zBin === targetZBin && c.laneBin === HEATMAP_LANE_COUNT - 1
  );
  const leftCell = result.cells.find((c) => c.zBin === targetZBin && c.laneBin === 0);

  assert.ok(rightHotCell, 'Expected hot cell in right-most lane where rivals clustered');
  assert.ok(
    rightHotCell.intensity > (leftCell?.intensity ?? 0) + 0.35,
    `Expected right lane intensity (${rightHotCell.intensity}) to clearly exceed left lane (${leftCell?.intensity ?? 0})`
  );

  const spineAtCluster = result.optimalSpine.find((p) => Math.abs(p.z - (targetZBin + 0.5) * HEATMAP_Z_STEP) < 0.1);
  assert.ok(spineAtCluster && spineAtCluster.laneNorm > 0.35, 'Optimal spine should steer toward the hot right lane');
});

test('buildFieldHeatmapGrid merges server-wide telemetry buckets with live riders', () => {
  const seed = 202611;
  const serverBuckets: HeatmapBucketTuple[] = [
    [10, 1, 12],
    [11, 1, 14],
    [12, 1, 10],
  ];

  const res = buildFieldHeatmapGrid({
    zMin: 40,
    zMax: 80,
    trackSeed: seed,
    trackTheme: 'tropical',
    playerPos: { x: getTrackCenterX(45, seed, 'tropical'), z: 45 },
    playerTrail: [],
    rivals: [],
    serverBuckets,
    includeBaseline: false,
  });

  assert.ok(res.totalSamples >= 36, 'Should count server telemetry samples');
  const hotCell = res.cells.find((c) => c.zBin === 11 && c.laneBin === 1);
  assert.ok(hotCell && hotCell.intensity >= 0.75, 'Server hotspot should render as high intensity');
});

test('getHeatmapColor returns translucent RGBA gradient progressing from cool cyan to warm red', () => {
  const low = getHeatmapColor(0.2);
  const mid = getHeatmapColor(0.55);
  const peak = getHeatmapColor(1.0);

  assert.ok(low.a > 0 && low.a < 0.45, 'Low intensity should be subtly translucent');
  assert.ok(peak.a > mid.a && mid.a > low.a, 'Opacity should increase with rider concentration');
  assert.ok(low.b > low.r, 'Low intensity should be cool cyan/blue');
  assert.ok(peak.r > peak.b && peak.r >= 220, 'Peak intensity should be warm coral/red');
  assert.match(peak.css, /^rgba\(\d+, \d+, \d+, [0-9.]+\)$/);
});
