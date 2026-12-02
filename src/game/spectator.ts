import { sortRaceRankings } from './trackMath.ts';
import type { RivalSnapshot } from './types.ts';

export interface SpectatorRosterEntry {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  z: number;
  x: number;
  y: number;
  speed: number;
  speedKmh: number;
  fish: number;
  alive: boolean;
  dnf: boolean;
  finished: boolean;
  finishTime: number | null;
  rank: number;
  totalRacers: number;
  progressPct: number;
  trail: Array<{ x: number; z: number; speed: number }>;
}

/**
 * Builds an authoritative rank-ordered roster of all racers for Spectator Mode.
 * Finished racers rank first (fastest finishTime), then active racers by distance Z,
 * then eliminated/DNF racers by distance reached.
 */
export function buildSpectatorRoster(
  racers: RivalSnapshot[],
  raceGoal: number
): SpectatorRosterEntry[] {
  if (racers.length === 0) return [];
  const safeGoal = Math.max(1, raceGoal);
  const ranked = sortRaceRankings(racers);
  const totalRacers = ranked.length;

  return ranked.map((r, index) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    isBot: r.isBot,
    z: r.z,
    x: r.x,
    y: r.y,
    speed: r.speed,
    speedKmh: Math.round(Math.max(0, r.speed) * 3.6),
    fish: r.fish,
    alive: r.alive,
    dnf: Boolean(r.dnf) || (!r.alive && !r.finished),
    finished: r.finished,
    finishTime: r.finishTime,
    rank: index + 1,
    totalRacers,
    progressPct: Math.min(100, Math.max(0, Math.round((r.z / safeGoal) * 100))),
    trail: r.trail ?? [],
  }));
}

/**
 * Resolves the locked spectator target from the current rank-ordered roster.
 * Preserves the user's explicitly clicked racer while present; otherwise falls back
 * to the highest-ranked active racer (or #1 overall if all finished/DNF).
 */
export function resolveSpectatorTarget(
  roster: SpectatorRosterEntry[],
  requestedId: string | null | undefined
): SpectatorRosterEntry | null {
  if (roster.length === 0) return null;
  if (requestedId) {
    const exact = roster.find((entry) => entry.id === requestedId);
    if (exact) return exact;
  }
  const activeLeader = roster.find((entry) => entry.alive && !entry.dnf && !entry.finished);
  return activeLeader ?? roster[0];
}

/**
 * Cycles the locked spectator perspective forward (+1) or backward (-1)
 * through the rank-ordered racer list.
 */
export function cycleSpectatorTarget(
  roster: SpectatorRosterEntry[],
  currentId: string | null | undefined,
  delta: 1 | -1
): string | null {
  if (roster.length === 0) return null;
  const idx = currentId ? roster.findIndex((entry) => entry.id === currentId) : -1;
  if (idx < 0) return roster[0].id;
  const nextIdx = (idx + delta + roster.length) % roster.length;
  return roster[nextIdx].id;
}
