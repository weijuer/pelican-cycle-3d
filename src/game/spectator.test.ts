import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpectatorRoster,
  cycleSpectatorTarget,
  resolveSpectatorTarget,
} from './spectator.ts';
import type { RivalSnapshot } from './types.ts';

function makeRacer(overrides: Partial<RivalSnapshot> & { id: string; name: string }): RivalSnapshot {
  return {
    id: overrides.id,
    name: overrides.name,
    color: overrides.color ?? '#38bdf8',
    isBot: overrides.isBot ?? false,
    z: overrides.z ?? 100,
    x: overrides.x ?? 0,
    y: overrides.y ?? 0,
    speed: overrides.speed ?? 16,
    lean: 0,
    fish: overrides.fish ?? 10,
    alive: overrides.alive ?? true,
    dnf: overrides.dnf ?? false,
    finished: overrides.finished ?? false,
    finishTime: overrides.finishTime ?? null,
    trail: overrides.trail ?? [{ x: 0, z: overrides.z ?? 100, speed: 16 }],
  };
}

test('buildSpectatorRoster orders racers by finishTime, active distance, and DNF status with exact ranks', () => {
  const racers: RivalSnapshot[] = [
    makeRacer({ id: 'p_dnf', name: '脱轨选手', z: 540, alive: false, dnf: true }),
    makeRacer({ id: 'p_mid', name: '冲刺选手', z: 600, speed: 20 }),
    makeRacer({ id: 'p_fin', name: '冠军鹈鹕', z: 1200, finished: true, finishTime: 58.2 }),
    makeRacer({ id: 'p_lead', name: '领跑选手', z: 840, speed: 22 }),
  ];

  const roster = buildSpectatorRoster(racers, 1200);
  assert.deepEqual(
    roster.map((r) => [r.id, r.rank, r.totalRacers]),
    [
      ['p_fin', 1, 4],
      ['p_lead', 2, 4],
      ['p_mid', 3, 4],
      ['p_dnf', 4, 4],
    ]
  );
  assert.equal(roster[1].progressPct, 70);
  assert.equal(roster[1].speedKmh, Math.round(22 * 3.6));
  assert.equal(roster[3].dnf, true);
});

test('resolveSpectatorTarget preserves explicitly locked racer and falls back to active leader when missing', () => {
  const roster = buildSpectatorRoster(
    [
      makeRacer({ id: 'a', name: 'A', z: 1200, finished: true, finishTime: 60 }),
      makeRacer({ id: 'b', name: 'B', z: 750, alive: true }),
      makeRacer({ id: 'c', name: 'C', z: 420, alive: true }),
    ],
    1200
  );

  // Explicit click lock on 'c'
  assert.equal(resolveSpectatorTarget(roster, 'c')?.id, 'c');
  // Explicit click lock on finished racer 'a' is also respected
  assert.equal(resolveSpectatorTarget(roster, 'a')?.id, 'a');
  // Missing or null target falls back to highest-ranked active racer ('b')
  assert.equal(resolveSpectatorTarget(roster, null)?.id, 'b');
  assert.equal(resolveSpectatorTarget(roster, 'nonexistent')?.id, 'b');
});

test('cycleSpectatorTarget wraps cleanly forward and backward across the ranked player list', () => {
  const roster = buildSpectatorRoster(
    [
      makeRacer({ id: 'r1', name: 'One', z: 500 }),
      makeRacer({ id: 'r2', name: 'Two', z: 350 }),
      makeRacer({ id: 'r3', name: 'Three', z: 200 }),
    ],
    1200
  );

  assert.equal(cycleSpectatorTarget(roster, 'r1', 1), 'r2');
  assert.equal(cycleSpectatorTarget(roster, 'r3', 1), 'r1');
  assert.equal(cycleSpectatorTarget(roster, 'r1', -1), 'r3');
});
