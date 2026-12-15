// Plays every mini game (or the ones named) to the end with bots on a simulated clock, and checks the
// contract in src/server/games/types.ts: junk input never throws, the round ends, the result ranks every
// team exactly once, and state/mine stay JSON-safe.
//   node scripts/check-games.ts            all games
//   node scripts/check-games.ts taprace    just these
import assert from 'node:assert/strict';
import { GAME_IDS, isGameId, type GameId } from '../src/shared/games/index.ts';
import { FACTORIES } from '../src/server/games/index.ts';
import { STARTER_QUESTIONS } from '../src/shared/trivia.ts';
import type { Entrant } from '../src/server/games/types.ts';

const STEP_MS = 50;
/** A round that hasn't ended after this long is stuck. */
const LIMIT_MS = 10 * 60_000;
const JUNK: unknown[] = [undefined, null, 0, 'x', [], {}, { tap: 'yes' }, { pick: -1 }, { pick: 1e9 }, { __proto__: { x: 1 } }];

// Seeded RNG, so a failure repeats.
let seed = 12345;
const rng = (n: number) => {
  seed = (seed * 1103515245 + 12345) % 2 ** 31;
  return seed % n;
};

function play(game: GameId, sizes: number[], label: string) {
  const teams = sizes.map((_, i) => `team${i}`);
  const players: Entrant[] = sizes.flatMap((n, i) => Array.from({ length: n }, (_, k) => ({ id: `p${i}-${k}`, name: `P${i}${k}`, teamId: `team${i}`, online: true })));
  const startsAt = 1_000_000;
  const g = FACTORIES[game]({ teams, players: () => players, startsAt, rng, questions: (n) => STARTER_QUESTIONS.slice(0, n) });

  assert.equal(g.result(), null, `${label}: no result before it starts`);
  for (const junk of JUNK) for (const p of players) g.input(p, junk, startsAt);
  JSON.stringify(g.state());

  let now = startsAt;
  while (g.result() === null) {
    assert.ok(now - startsAt < LIMIT_MS, `${label}: still running after ${LIMIT_MS / 60_000} minutes`);
    for (const p of players) {
      const move = g.bot(p, now);
      if (move !== null && move !== undefined) g.input(p, move, now);
    }
    g.tick(now);
    now += STEP_MS;
  }

  const result = g.result()!;
  const flat = result.flat();
  assert.ok(result.every((group) => group.length > 0), `${label}: empty group in ${JSON.stringify(result)}`);
  assert.equal(flat.length, new Set(flat).size, `${label}: a team placed twice in ${JSON.stringify(result)}`);
  assert.deepEqual([...flat].sort(), [...teams].sort(), `${label}: result must rank every team once, got ${JSON.stringify(result)}`);
  JSON.stringify(g.state());
  for (const p of players) JSON.stringify(g.mine(p));
  // Input after the end is ignored, not an error that would throw.
  for (const p of players) g.input(p, g.bot(p, now), now);
  assert.deepEqual(g.result(), result, `${label}: result changed after the round ended`);
  return { result, ms: now - startsAt };
}

const wanted = process.argv.slice(2);
for (const w of wanted) if (!isGameId(w)) throw new Error(`Unknown game ${w}; known: ${GAME_IDS.join(', ')}`);
let failed = false;
for (const game of wanted.length ? (wanted as GameId[]) : GAME_IDS) {
  try {
    const runs = [
      play(game, [1], `${game} 1 team`),
      play(game, [2, 2], `${game} 2×2`),
      play(game, [1, 3, 2, 4], `${game} uneven`),
    ];
    console.log(`✓ ${game}  (${runs.map((r) => `${(r.ms / 1000).toFixed(1)}s`).join(', ')})`);
  } catch (e) {
    failed = true;
    console.log(`✗ ${game}: ${(e as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);
