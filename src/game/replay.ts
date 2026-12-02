import { sortRaceRankings } from './trackMath.ts';
import type { TrackThemeId } from './tracks.ts';
import type { RivalSnapshot, TrailPoint } from './types.ts';

export interface ReplayRiderMeta {
  id: string;
  name: string;
  color: string;
  isLocal: boolean;
  isBot: boolean;
}

export interface ReplayRiderSample {
  id: string;
  x: number;
  z: number;
  y: number;
  speed: number; // m/s
  fish: number;
  alive: boolean;
  dnf: boolean;
  finished: boolean;
  finishTime: number | null;
}

export interface ReplayFrame {
  t: number; // seconds since race start
  riders: ReplayRiderSample[];
}

export interface RaceReplayRecording {
  trackSeed: number;
  trackTheme: TrackThemeId;
  raceGoal: number;
  duration: number;
  riders: ReplayRiderMeta[];
  frames: ReplayFrame[];
}

export type HighlightKind =
  | 'top_speed'
  | 'overtake'
  | 'close_battle'
  | 'sharp_swerve'
  | 'finish_sprint'
  | 'dramatic_dnf';

export interface ReplayHighlightClip {
  id: string;
  kind: HighlightKind;
  titleZh: string;
  badgeZh: string;
  subtitleZh: string;
  accentHex: string;
  focusRiderId: string;
  focusRiderName: string;
  focusRiderColor: string;
  startTime: number;
  peakTime: number;
  endTime: number;
  peakSpeedKmh: number;
  peakDistanceM: number;
  peakRank: number;
  totalRacers: number;
  metricLabel: string;
  score: number;
}

export interface SampledReplayRider {
  id: string;
  name: string;
  color: string;
  isLocal: boolean;
  isBot: boolean;
  x: number;
  z: number;
  y: number;
  speed: number;
  speedKmh: number;
  fish: number;
  alive: boolean;
  dnf: boolean;
  finished: boolean;
  finishTime: number | null;
  rank: number;
  trail: Array<{ x: number; z: number; speed: number }>;
}

export interface SampledReplayState {
  t: number;
  duration: number;
  riders: SampledReplayRider[];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getFrameRanks(riders: ReplayRiderSample[]): Map<string, number> {
  const ranked = sortRaceRankings(riders);
  const map = new Map<string, number>();
  ranked.forEach((r, idx) => map.set(r.id, idx + 1));
  return map;
}

/**
 * Fallback synthesizer that constructs a playable replay timeline from rider trail
 * arrays whenever recorded synchronized frames are sparse (e.g. instant finish or late join).
 */
export function buildReplayRecordingFromTrails(params: {
  trackSeed: number;
  trackTheme: TrackThemeId;
  raceGoal: number;
  elapsedTime: number;
  spectating: boolean;
  localRider: {
    name: string;
    color: string;
    z: number;
    x: number;
    y: number;
    speed: number;
    fish: number;
    alive: boolean;
    dnf: boolean;
    finished: boolean;
    finishTime: number | null;
    trail: TrailPoint[];
  };
  rivals: RivalSnapshot[];
}): RaceReplayRecording {
  const ridersMeta: ReplayRiderMeta[] = [];
  if (!params.spectating) {
    ridersMeta.push({
      id: '__local__',
      name: params.localRider.name,
      color: params.localRider.color,
      isLocal: true,
      isBot: false,
    });
  }
  for (const r of params.rivals) {
    ridersMeta.push({
      id: r.id,
      name: r.name,
      color: r.color,
      isLocal: false,
      isBot: r.isBot,
    });
  }

  const duration = Math.max(
    4,
    params.elapsedTime,
    params.localRider.trail.length > 0
      ? params.localRider.trail[params.localRider.trail.length - 1].t
      : 0
  );
  const frameCount = 24;
  const frames: ReplayFrame[] = [];

  for (let i = 0; i < frameCount; i++) {
    const ratio = i / Math.max(1, frameCount - 1);
    const t = Number((ratio * duration).toFixed(2));
    const frameRiders: ReplayRiderSample[] = [];

    if (!params.spectating) {
      const tr = params.localRider.trail;
      const pt =
        tr.length > 0
          ? tr[Math.min(tr.length - 1, Math.floor(ratio * (tr.length - 1)))]
          : {
              x: params.localRider.x,
              z: params.localRider.z * ratio,
              y: params.localRider.y,
              speed: params.localRider.speed,
            };
      frameRiders.push({
        id: '__local__',
        x: pt.x,
        z: pt.z,
        y: pt.y ?? 0,
        speed: pt.speed,
        fish: Math.round(params.localRider.fish * ratio),
        alive: i === frameCount - 1 ? params.localRider.alive : true,
        dnf: i === frameCount - 1 ? params.localRider.dnf : false,
        finished: i === frameCount - 1 ? params.localRider.finished : false,
        finishTime: i === frameCount - 1 ? params.localRider.finishTime : null,
      });
    }

    for (const r of params.rivals) {
      const tr = r.trail;
      const pt =
        tr.length > 0
          ? tr[Math.min(tr.length - 1, Math.floor(ratio * (tr.length - 1)))]
          : { x: r.x, z: r.z * ratio, speed: r.speed };
      frameRiders.push({
        id: r.id,
        x: pt.x,
        z: pt.z,
        y: 0,
        speed: pt.speed,
        fish: Math.round(r.fish * ratio),
        alive: i === frameCount - 1 ? r.alive : true,
        dnf: i === frameCount - 1 ? Boolean(r.dnf || !r.alive) : false,
        finished: i === frameCount - 1 ? r.finished : false,
        finishTime: i === frameCount - 1 ? r.finishTime : null,
      });
    }

    frames.push({ t, riders: frameRiders });
  }

  return {
    trackSeed: params.trackSeed,
    trackTheme: params.trackTheme,
    raceGoal: params.raceGoal,
    duration,
    riders: ridersMeta,
    frames,
  };
}

/**
 * Analyzes synchronized position & speed history across all racers to extract
 * up to 4 dramatic key-moment highlight clips (Top Speed, Overtake, Close Battle,
 * Sharp Swerve, Finish Sprint / Dramatic DNF).
 */
export function extractReplayHighlights(recording: RaceReplayRecording): ReplayHighlightClip[] {
  const { frames, riders } = recording;
  if (frames.length < 2 || riders.length === 0) return [];

  const duration = Math.max(0.5, recording.duration || frames[frames.length - 1].t);
  const metaMap = new Map<string, ReplayRiderMeta>();
  riders.forEach((m) => metaMap.set(m.id, m));

  // Prioritize the local player if present, else the final race winner
  const lastFrame = frames[frames.length - 1];
  const lastRanks = getFrameRanks(lastFrame.riders);
  const localMeta = riders.find((r) => r.isLocal) ?? null;
  const winnerSample = [...lastFrame.riders].sort(
    (a, b) => (lastRanks.get(a.id) ?? 99) - (lastRanks.get(b.id) ?? 99)
  )[0];
  const primaryId = localMeta?.id ?? winnerSample?.id ?? riders[0].id;
  const totalRacers = riders.length;

  const makeClipWindow = (peakTime: number, preSec = 2.0, postSec = 2.2) => {
    const startTime = Number(clamp(peakTime - preSec, 0, Math.max(0, duration - 1.5)).toFixed(2));
    const endTime = Number(clamp(Math.max(startTime + 2.4, peakTime + postSec), 0, duration).toFixed(2));
    return { startTime, peakTime: Number(clamp(peakTime, 0, duration).toFixed(2)), endTime };
  };

  const candidates: ReplayHighlightClip[] = [];

  // 1. TOP SPEED SPIKE (highest recorded velocity for focal racer or fastest overall)
  let bestSpeedVal = -1;
  let bestSpeedFrameIdx = 0;
  let bestSpeedRiderId = primaryId;
  for (let i = 1; i < frames.length; i++) {
    const fr = frames[i];
    for (const s of fr.riders) {
      if (!s.alive && !s.finished) continue;
      // Give slight weight preference (+1.2 m/s) to the local player's speed bursts
      const weighted = s.speed + (s.id === primaryId ? 1.2 : 0);
      if (weighted > bestSpeedVal) {
        bestSpeedVal = weighted;
        bestSpeedFrameIdx = i;
        bestSpeedRiderId = s.id;
      }
    }
  }
  if (bestSpeedVal > 0) {
    const fr = frames[bestSpeedFrameIdx];
    const sample = fr.riders.find((r) => r.id === bestSpeedRiderId) ?? fr.riders[0];
    const meta = metaMap.get(sample.id);
    const ranks = getFrameRanks(fr.riders);
    const speedKmh = Math.round(sample.speed * 3.6);
    const win = makeClipWindow(fr.t, 1.8, 2.2);
    candidates.push({
      id: 'clip-top-speed',
      kind: 'top_speed',
      titleZh: '极速冲刺巅峰',
      badgeZh: '极速瞬间',
      subtitleZh: `${meta?.name ?? '骑手'} 飙出 ${speedKmh} km/h 全场高能冲刺`,
      accentHex: '#f97316',
      focusRiderId: sample.id,
      focusRiderName: meta?.name ?? '骑手',
      focusRiderColor: meta?.color ?? '#38bdf8',
      ...win,
      peakSpeedKmh: speedKmh,
      peakDistanceM: Math.round(sample.z),
      peakRank: ranks.get(sample.id) ?? 1,
      totalRacers,
      metricLabel: `${speedKmh} km/h`,
      score: 90,
    });
  }

  // 2. OVERTAKE (best rank climb between frames for primary racer, or any racer if primary never climbed)
  let bestOvertakeGain = 0;
  let bestOvertakeIdx = -1;
  let bestOvertakeRiderId = primaryId;
  let bestPrevRank = 0;
  let bestNewRank = 0;

  let prevRanks = getFrameRanks(frames[0].riders);
  for (let i = 1; i < frames.length; i++) {
    const fr = frames[i];
    const curRanks = getFrameRanks(fr.riders);
    for (const s of fr.riders) {
      if (!s.alive && !s.finished) continue;
      const oldR = prevRanks.get(s.id);
      const newR = curRanks.get(s.id);
      if (oldR && newR && newR < oldR) {
        const gain = oldR - newR + (s.id === primaryId ? 0.6 : 0) + (newR === 1 ? 0.5 : 0);
        if (gain > bestOvertakeGain) {
          bestOvertakeGain = gain;
          bestOvertakeIdx = i;
          bestOvertakeRiderId = s.id;
          bestPrevRank = oldR;
          bestNewRank = newR;
        }
      }
    }
    prevRanks = curRanks;
  }

  if (bestOvertakeIdx > 0) {
    const fr = frames[bestOvertakeIdx];
    const sample = fr.riders.find((r) => r.id === bestOvertakeRiderId)!;
    const meta = metaMap.get(sample.id);
    const speedKmh = Math.round(sample.speed * 3.6);
    const win = makeClipWindow(fr.t, 2.2, 2.0);
    candidates.push({
      id: 'clip-overtake',
      kind: 'overtake',
      titleZh: bestNewRank === 1 ? '反超登顶时刻' : '强势弯道超车',
      badgeZh: '精彩超越',
      subtitleZh: `${meta?.name ?? '骑手'} 从第 ${bestPrevRank} 名一举反超至第 ${bestNewRank} 名`,
      accentHex: '#0ea5e9',
      focusRiderId: sample.id,
      focusRiderName: meta?.name ?? '骑手',
      focusRiderColor: meta?.color ?? '#38bdf8',
      ...win,
      peakSpeedKmh: speedKmh,
      peakDistanceM: Math.round(sample.z),
      peakRank: bestNewRank,
      totalRacers,
      metricLabel: `#${bestPrevRank} → #${bestNewRank}`,
      score: 96,
    });
  }

  // 3. CLOSE BATTLE (tightest high-speed wheel-to-wheel duel after start line > 25m)
  let bestBattleScore = -1;
  let bestBattleIdx = -1;
  let bestBattleFocusId = primaryId;
  let bestBattleGapM = 99;
  let bestBattleRivalName = '';

  for (let i = 1; i < frames.length; i++) {
    const fr = frames[i];
    const active = fr.riders.filter((r) => r.alive && !r.dnf && r.z >= 25);
    for (let a = 0; a < active.length; a++) {
      for (let b = a + 1; b < active.length; b++) {
        const ra = active[a];
        const rb = active[b];
        const gapZ = Math.abs(ra.z - rb.z);
        if (gapZ > 10) continue;
        const avgSpeed = (ra.speed + rb.speed) * 0.5;
        const involvesPrimary = ra.id === primaryId || rb.id === primaryId;
        const score = (11 - gapZ) * 4 + avgSpeed * 0.8 + (involvesPrimary ? 12 : 0);
        if (score > bestBattleScore) {
          bestBattleScore = score;
          bestBattleIdx = i;
          bestBattleGapM = gapZ;
          if (rb.id === primaryId) {
            bestBattleFocusId = rb.id;
            bestBattleRivalName = metaMap.get(ra.id)?.name ?? '对手';
          } else {
            bestBattleFocusId = ra.id;
            bestBattleRivalName = metaMap.get(rb.id)?.name ?? '对手';
          }
        }
      }
    }
  }

  if (bestBattleIdx > 0) {
    const fr = frames[bestBattleIdx];
    const sample = fr.riders.find((r) => r.id === bestBattleFocusId) ?? fr.riders[0];
    const meta = metaMap.get(sample.id);
    const ranks = getFrameRanks(fr.riders);
    const speedKmh = Math.round(sample.speed * 3.6);
    const gapDisplay = Math.max(0.2, bestBattleGapM).toFixed(1);
    const win = makeClipWindow(fr.t, 2.0, 2.2);
    candidates.push({
      id: 'clip-close-battle',
      kind: 'close_battle',
      titleZh: '贴身卡位激战',
      badgeZh: '焦点缠斗',
      subtitleZh: `${meta?.name ?? '骑手'} 与 ${bestBattleRivalName} 相差仅 ${gapDisplay}m 并驾齐驱`,
      accentHex: '#ec4899',
      focusRiderId: sample.id,
      focusRiderName: meta?.name ?? '骑手',
      focusRiderColor: meta?.color ?? '#fb7185',
      ...win,
      peakSpeedKmh: speedKmh,
      peakDistanceM: Math.round(sample.z),
      peakRank: ranks.get(sample.id) ?? 1,
      totalRacers,
      metricLabel: `间距 ${gapDisplay}m`,
      score: 84,
    });
  }

  // 4. SHARP SWERVE / AGILE EVASION (highest lateral agility maneuver)
  let bestSwerveRate = 0;
  let bestSwerveIdx = -1;
  let bestSwerveRiderId = primaryId;
  for (let i = 1; i < frames.length; i++) {
    const dt = Math.max(0.08, frames[i].t - frames[i - 1].t);
    for (const cur of frames[i].riders) {
      if (!cur.alive || cur.dnf) continue;
      const prev = frames[i - 1].riders.find((r) => r.id === cur.id);
      if (!prev) continue;
      const latSpeed = Math.abs(cur.x - prev.x) / dt;
      const weighted = latSpeed + (cur.id === primaryId ? 1.5 : 0);
      if (latSpeed >= 2.2 && weighted > bestSwerveRate) {
        bestSwerveRate = weighted;
        bestSwerveIdx = i;
        bestSwerveRiderId = cur.id;
      }
    }
  }
  if (bestSwerveIdx > 0) {
    const fr = frames[bestSwerveIdx];
    const sample = fr.riders.find((r) => r.id === bestSwerveRiderId) ?? fr.riders[0];
    const meta = metaMap.get(sample.id);
    const ranks = getFrameRanks(fr.riders);
    const speedKmh = Math.round(sample.speed * 3.6);
    const win = makeClipWindow(fr.t, 1.8, 2.0);
    candidates.push({
      id: 'clip-sharp-swerve',
      kind: 'sharp_swerve',
      titleZh: '灵动弯道闪避',
      badgeZh: '走位大师',
      subtitleZh: `${meta?.name ?? '骑手'} 在 ${Math.round(sample.z)}m 处完成高速变道切线`,
      accentHex: '#10b981',
      focusRiderId: sample.id,
      focusRiderName: meta?.name ?? '骑手',
      focusRiderColor: meta?.color ?? '#2dd4bf',
      ...win,
      peakSpeedKmh: speedKmh,
      peakDistanceM: Math.round(sample.z),
      peakRank: ranks.get(sample.id) ?? 1,
      totalRacers,
      metricLabel: `${Math.round(sample.z)}m 切线`,
      score: 76,
    });
  }

  // 5. FINISH SPRINT or DRAMATIC DNF FINALE
  const primaryLast = lastFrame.riders.find((r) => r.id === primaryId) ?? winnerSample;
  if (primaryLast) {
    const meta = metaMap.get(primaryLast.id);
    const finalRank = lastRanks.get(primaryLast.id) ?? 1;
    const speedKmh = Math.round(primaryLast.speed * 3.6);
    const isDnf = !primaryLast.finished && (primaryLast.dnf || !primaryLast.alive);
    const win = makeClipWindow(lastFrame.t, 3.2, 0.4);
    candidates.push({
      id: isDnf ? 'clip-dramatic-dnf' : 'clip-finish-sprint',
      kind: isDnf ? 'dramatic_dnf' : 'finish_sprint',
      titleZh: isDnf ? '惊险终局瞬间' : finalRank === 1 ? '冠军冲线绝杀' : '最终冲刺定格',
      badgeZh: isDnf ? '赛道惊魂' : '决胜冲线',
      subtitleZh: isDnf
        ? `${meta?.name ?? '骑手'} 推进至 ${Math.round(primaryLast.z)}m 处遗憾退赛`
        : `${meta?.name ?? '骑手'} 以第 ${finalRank} 名冲过 ${Math.round(primaryLast.z)}m 终点`,
      accentHex: isDnf ? '#e5483b' : '#eab308',
      focusRiderId: primaryLast.id,
      focusRiderName: meta?.name ?? '骑手',
      focusRiderColor: meta?.color ?? '#f59e0b',
      ...win,
      peakSpeedKmh: speedKmh,
      peakDistanceM: Math.round(primaryLast.z),
      peakRank: finalRank,
      totalRacers,
      metricLabel: isDnf ? `DNF · ${Math.round(primaryLast.z)}m` : `第 ${finalRank} 名`,
      score: 93,
    });
  }

  // Deduplicate clips whose peakTime overlaps too closely (< 2.2s apart), keeping higher-scored clip
  candidates.sort((a, b) => b.score - a.score);
  const selected: ReplayHighlightClip[] = [];
  for (const clip of candidates) {
    const overlaps = selected.some((s) => Math.abs(s.peakTime - clip.peakTime) < 2.2);
    if (!overlaps || selected.length === 0) {
      selected.push(clip);
    }
    if (selected.length >= 4) break;
  }

  // Present clips chronologically like a real sports highlight reel
  selected.sort((a, b) => a.peakTime - b.peakTime);
  return selected;
}

/**
 * Samples and interpolates all racers' positions, speeds, live ranks, and
 * trail histories at playback time `t`.
 */
export function sampleReplayAtTime(
  recording: RaceReplayRecording,
  t: number
): SampledReplayState {
  const { frames, riders } = recording;
  const duration = Math.max(0.1, recording.duration || frames[frames.length - 1]?.t || 0.1);
  if (frames.length === 0) {
    return { t: 0, duration, riders: [] };
  }

  const clampedT = clamp(t, frames[0].t, frames[frames.length - 1].t);

  // Locate surrounding frames [idxA, idxB]
  let idxB = frames.findIndex((f) => f.t >= clampedT);
  if (idxB === -1) idxB = frames.length - 1;
  const idxA = Math.max(0, idxB - 1);
  const frameA = frames[idxA];
  const frameB = frames[idxB];
  const span = Math.max(0.0001, frameB.t - frameA.t);
  const alpha = idxA === idxB ? 0 : clamp((clampedT - frameA.t) / span, 0, 1);

  const metaMap = new Map<string, ReplayRiderMeta>();
  riders.forEach((m) => metaMap.set(m.id, m));

  const interpolated: ReplayRiderSample[] = riders.map((meta) => {
    const a = frameA.riders.find((r) => r.id === meta.id);
    const b = frameB.riders.find((r) => r.id === meta.id) ?? a;
    if (!a && !b) {
      return {
        id: meta.id,
        x: 0,
        z: 0,
        y: 0,
        speed: 0,
        fish: 0,
        alive: true,
        dnf: false,
        finished: false,
        finishTime: null,
      };
    }
    const base = a ?? b!;
    const next = b ?? base;
    return {
      id: meta.id,
      x: base.x + (next.x - base.x) * alpha,
      z: base.z + (next.z - base.z) * alpha,
      y: base.y + (next.y - base.y) * alpha,
      speed: base.speed + (next.speed - base.speed) * alpha,
      fish: Math.round(base.fish + (next.fish - base.fish) * alpha),
      alive: alpha < 0.5 ? base.alive : next.alive,
      dnf: alpha < 0.5 ? base.dnf : next.dnf,
      finished: alpha < 0.5 ? base.finished : next.finished,
      finishTime: alpha < 0.5 ? base.finishTime : next.finishTime,
    };
  });

  const ranks = getFrameRanks(interpolated);

  // Build trail polyline up to idxA + current interpolated point (keeping last 48 pts for snappy rendering)
  const startTrailIdx = Math.max(0, idxA - 46);
  const sampledRiders: SampledReplayRider[] = interpolated.map((s) => {
    const meta = metaMap.get(s.id)!;
    const trail: Array<{ x: number; z: number; speed: number }> = [];
    for (let k = startTrailIdx; k <= idxA; k++) {
      const sample = frames[k].riders.find((r) => r.id === s.id);
      if (sample) {
        trail.push({ x: sample.x, z: sample.z, speed: sample.speed });
      }
    }
    trail.push({ x: s.x, z: s.z, speed: s.speed });

    return {
      id: meta.id,
      name: meta.name,
      color: meta.color,
      isLocal: meta.isLocal,
      isBot: meta.isBot,
      x: s.x,
      z: s.z,
      y: s.y,
      speed: s.speed,
      speedKmh: Math.round(Math.max(0, s.speed) * 3.6),
      fish: s.fish,
      alive: s.alive,
      dnf: s.dnf,
      finished: s.finished,
      finishTime: s.finishTime,
      rank: ranks.get(s.id) ?? 1,
      trail,
    };
  });

  sampledRiders.sort((a, b) => a.rank - b.rank);

  return {
    t: clampedT,
    duration,
    riders: sampledRiders,
  };
}

/**
 * Formats a concise, engaging Chinese share text for copying or Web Share API.
 */
export function formatHighlightShareText(
  recording: RaceReplayRecording,
  clip: ReplayHighlightClip,
  finalRank: number
): string {
  const rankBadge = finalRank === 1 ? '🏆 冠军' : `🏅 第 ${finalRank}/${clip.totalRacers} 名`;
  return [
    `【鹈鹕单车 · 多人海滨竞技高光】`,
    `${rankBadge} · ${clip.focusRiderName}`,
    `🎬 ${clip.titleZh}（${clip.peakTime.toFixed(1)}s）：${clip.subtitleZh}`,
    `⚡ 瞬时时速 ${clip.peakSpeedKmh} km/h · 赛道位置 ${clip.peakDistanceM}m / ${recording.raceGoal}m`,
    `来海滨木栈道和我同场竞速吧！`,
  ].join('\n');
}
