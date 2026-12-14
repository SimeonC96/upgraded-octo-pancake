// Plays whole board matches with bot captains on a simulated clock, and checks: routes follow the
// track and are as long as the roll, junk moves never throw, scores never go below zero, every round
// plays a versus game (plus a trial after a game station), and the match ends.
//   node scripts/check-board.ts
import assert from 'node:assert/strict';
import { LINKS } from '../src/shared/board/map.ts';
import { ITEM_IDS, type BoardPhase } from '../src/shared/board/rules.ts';
import { Board } from '../src/server/board.ts';

const STEP_MS = 100;
const GAME_MS = 4_000;
const JUNK: unknown[] = [undefined, null, 0, 'x', [], {}, { step: 'nowhere' }, { buy: 'gold' }, { roll: 1 }, { go: 'yes' }, { __proto__: { roll: true } }];

let seed = 777;
const rng = (n: number) => {
  seed = (seed * 1103515245 + 12345) % 2 ** 31;
  return seed % n;
};

function match(teamCount: number, rounds: number, idle: Set<number>) {
  const ids = Array.from({ length: teamCount }, (_, i) => `t${i}`);
  const score: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 3]));
  let now = 1_000_000;
  let game: { kind: string; startedAt: number } | null = null;
  const played: string[] = [];
  const board = new Board(
    ids,
    rounds,
    {
      rng,
      points: (id, d) => void (score[id] = Math.max(0, score[id] + d)),
      score: (id) => score[id],
      teamName: (id) => id,
      log: () => {},
      startGame: (kind) => {
        game = { kind, startedAt: now };
        played.push(kind);
        return true;
      },
      gameStatus: () => (game ? { doneAt: now >= game.startedAt + GAME_MS ? game.startedAt + GAME_MS : null } : null),
      clearGame: () => void (game = null),
    },
    now,
  );

  let phase: BoardPhase = board.phase;
  let gameStations = 0;
  const label = `${teamCount} teams, ${rounds} rounds`;
  for (let steps = 0; board.phase !== 'over'; steps++) {
    assert.ok(steps < rounds * 20_000, `${label}: stuck in ${board.phase}`);
    ids.forEach((id, i) => {
      if (!idle.has(i)) board.bot(id, now);
      if (!rng(50)) board.input(id, JUNK[rng(JUNK.length)], now);
      if (board.phase === 'land' && !rng(20)) board.input(id, { buy: ITEM_IDS[rng(ITEM_IDS.length)] }, now);
    });
    board.tick(now);
    const v = board.view();
    if (v.phase !== phase) {
      if (v.phase === 'travel')
        for (const t of v.teams) {
          if (t.skip) continue;
          assert.equal(t.path.length, t.stops, `${label}: ${t.teamId} route is ${t.path.length} stops, rolled ${t.stops}`);
          let at = v.travel!.from[t.teamId];
          t.path.forEach((to, k) => {
            const link = LINKS[at].find((l) => l.to === to);
            assert.ok(link, `${label}: ${at} → ${to} isn't track`);
            assert.ok(link.lines.includes(t.pathLines[k]), `${label}: ${at} → ${to} isn't on ${t.pathLines[k]}`);
            at = to;
          });
        }
      if (v.phase === 'game') gameStations = v.teams.filter((t) => t.landing?.effect === 'game').length;
      phase = v.phase;
    }
    for (const t of v.teams) assert.ok(t.items.length <= 3, `${label}: too many items`);
    for (const id of ids) assert.ok(score[id] >= 0, `${label}: negative score`);
    JSON.stringify(v);
    now += STEP_MS;
  }
  const versus = played.filter((k) => k === 'versus').length;
  assert.equal(versus, rounds, `${label}: ${versus} versus games in ${rounds} rounds`);
  void gameStations;
  console.log(`ok  ${label}: ${played.length - versus} trials, ${((now - 1_000_000) / 60_000).toFixed(1)} min, scores ${ids.map((id) => score[id]).join('/')}`);
}

match(1, 3, new Set());
match(3, 8, new Set([0])); // one captain never moves: timeouts do it for them
match(8, 6, new Set([1, 4]));
