import { ATTEMPTS, MISS_MS, RUN_MS, TARGETS, WINDOW_MS, type Target, type TargetRunView } from '../../shared/games/targetrush.ts';
import { trial } from './trial.ts';

interface Run {
  startedAt: number;
  targets: Target[];
  hit: number;
  misses: number;
  finishedAt: number | null;
}

/** Target Rush: tap each target as it appears; time to clear them all, plus a penalty per miss. */
export const targetRush = trial<'targetrush', Run, TargetRunView>('targetrush', {
  windowMs: WINDOW_MS,
  runMs: RUN_MS,
  attempts: ATTEMPTS,

  start: (_p, now, rng) => ({
    startedAt: now,
    // Kept away from the edges so a target is never half off the play area.
    targets: Array.from({ length: TARGETS }, () => ({ x: 12 + rng(77), y: 12 + rng(77) })),
    hit: 0,
    misses: 0,
    finishedAt: null,
  }),

  input(run, move, now) {
    if (!move || typeof move !== 'object') return;
    const m = move as { hit?: unknown; miss?: unknown };
    // A hit names the target it meant, so a double tap or a late tap can't count twice.
    if (m.hit === run.hit && run.hit < TARGETS) {
      run.hit++;
      if (run.hit === TARGETS) run.finishedAt = now;
    } else if (m.miss === true) run.misses++;
  },

  over: (run) => run.finishedAt !== null,

  // Unfinished runs don't count: this is a time trial.
  score: (run) => (run.finishedAt === null ? null : run.finishedAt - run.startedAt + run.misses * MISS_MS),

  view: (run) => ({ startedAt: run.startedAt, target: run.targets[run.hit] ?? null, hit: run.hit, misses: run.misses }),

  bot: (run, _now, rng) => (rng(4) === 0 ? { hit: run.hit } : rng(30) === 0 ? { miss: true } : null),
});
