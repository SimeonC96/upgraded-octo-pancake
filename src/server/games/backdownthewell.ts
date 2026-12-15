import {
  ATTEMPTS, BEATS, BEAT_MS, GOOD_MS, LEAD_MS, LIFE_MS, PERFECT_MS, RUN_MS, WELLS, WINDOW_MS, multiplier,
  type Verdict, type WellEvent, type WellRunView,
} from '../../shared/games/backdownthewell.ts';
import { trial } from './trial.ts';

interface Run {
  startedAt: number;
  events: WellEvent[];
  score: number;
  streak: number;
  fb: { n: number; v: Verdict } | null;
}

const judge = (run: Run, v: Verdict) => {
  run.fb = { n: (run.fb?.n ?? 0) + 1, v };
};

/** Women who got away break the streak; honey left alone is fine. Returns true if anything changed. */
function settle(run: Run, now: number): boolean {
  let changed = false;
  for (const e of run.events) {
    if (e.state === 0 && now - run.startedAt >= e.at + LIFE_MS) {
      e.state = 2;
      changed = true;
      if (!e.honey) {
        run.streak = 0;
        judge(run, 'miss');
      }
    }
  }
  return changed;
}

/** Back Down the Well: whack the women on the beat; honey costs a point; streaks multiply. */
export const backDownTheWell = trial<'backdownthewell', Run, WellRunView>('backdownthewell', {
  windowMs: WINDOW_MS,
  runMs: RUN_MS,
  attempts: ATTEMPTS,

  start(_p, now, rng) {
    const events: WellEvent[] = [];
    const freeAt = Array<number>(WELLS).fill(-Infinity);
    for (let b = 0; b < BEATS; b++) {
      const at = LEAD_MS + b * BEAT_MS;
      // Every other beat is a rest, so the rhythm is readable; some beats have two.
      if (b % 2 === 1 && rng(3) !== 0) continue;
      const count = rng(4) === 0 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const free = [...Array(WELLS).keys()].filter((w) => at - freeAt[w] >= LIFE_MS);
        if (!free.length) break;
        const well = free[rng(free.length)];
        freeAt[well] = at;
        events.push({ at, well, honey: rng(100) < 15, state: 0 });
      }
    }
    return { startedAt: now, events, score: 0, streak: 0, fb: null };
  },

  input(run, move, now) {
    if (!move || typeof move !== 'object') return;
    const well = (move as { well?: unknown }).well;
    if (typeof well !== 'number' || !Number.isInteger(well) || well < 0 || well >= WELLS) return;
    settle(run, now);
    const t = now - run.startedAt;
    const e = run.events.find((x) => x.well === well && x.state === 0 && x.at <= t && t < x.at + LIFE_MS);
    if (!e) {
      // An empty well.
      run.streak = 0;
      judge(run, 'oops');
      return;
    }
    e.state = 1;
    if (e.honey) {
      run.score -= 1;
      run.streak = 0;
      judge(run, 'honey');
      return;
    }
    const d = t - e.at;
    const [base, v]: [number, Verdict] = d <= PERFECT_MS ? [3, 'perfect'] : d <= GOOD_MS ? [2, 'good'] : [1, 'ok'];
    run.streak++;
    run.score += base * multiplier(run.streak);
    judge(run, v);
  },

  tick: (run, now) => settle(run, now),

  over: (run, now) => now - run.startedAt >= LEAD_MS + BEATS * BEAT_MS + LIFE_MS,

  score: (run) => run.score,

  view: (run) => ({ startedAt: run.startedAt, events: run.events, score: run.score, streak: run.streak, fb: run.fb }),

  bot(run, now, rng) {
    const t = now - run.startedAt;
    const up = run.events.filter((e) => e.state === 0 && e.at <= t && t < e.at + LIFE_MS);
    if (rng(40) === 0) return { well: rng(WELLS) };
    const e = up.find((x) => !x.honey && t - x.at > rng(700));
    return e ? { well: e.well } : null;
  },
});
