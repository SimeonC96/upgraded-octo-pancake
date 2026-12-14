import { GAMES, type GameId, type GameViews } from '../../shared/games/index.ts';
import type { TrialMine, TrialState } from '../../shared/trial.ts';
import type { Entrant, GameFactory, MiniGame } from './types.ts';

/** One player's run in a trial game. Everything round-level (window, attempts, ranking) is handled by `trial()`. */
export interface TrialDef<Run, RunView> {
  /** How long the round stays open for runs. */
  windowMs: number;
  /** Longest a run can last; it ends then whatever has happened. Runs also end when the window closes. */
  runMs: number;
  /** Runs each player gets; their best one counts. Default 1. */
  attempts?: number;
  /**
   * How a team's score is made from its players' bests. `average` (default): every player counts, and
   * one who has no score counts as the round's worst, so a team can't sit out its weaker players.
   * `best`: the team's best player.
   */
  aggregate?: 'average' | 'best';
  start(p: Entrant, now: number, rng: (n: number) => number): Run;
  /** A move in this run; `move` comes off the network, so check its shape. */
  input(run: Run, move: unknown, now: number): void;
  /** Timers inside a run. Return true if the runner's view changed. */
  tick?(run: Run, now: number): boolean;
  /** The run finished by itself (e.g. last target hit). */
  over(run: Run, now: number): boolean;
  /** The run's score when it ends, or null if it didn't count (e.g. a time trial not finished). */
  score(run: Run, endedAt: number): number | null;
  /** What the runner's phone sees. */
  view(run: Run): RunView;
  /** A plausible move for a test bot, or null to wait. */
  bot(run: Run, now: number, rng: (n: number) => number): unknown;
}

interface Slot<Run> {
  run: Run | null;
  startedAt: number;
  tries: number;
  best: number | null;
}

/** Games whose views are trial views. */
type TrialId = { [K in GameId]: GameViews[K] extends { state: TrialState } ? K : never }[GameId];

/**
 * Turns one run's rules into a whole round: players start runs with `{start: true}`, send moves as
 * `{move}`, and the round ends when the window closes or every online player has used their attempts.
 */
export function trial<K extends TrialId, Run, RunView>(game: K, def: TrialDef<Run, RunView>): GameFactory<K> {
  const meta = GAMES[game];
  if (meta.kind !== 'trial') throw new Error(`${game} is not a trial game`);
  const beats = (a: number, b: number) => (meta.better === 'lower' ? a < b : a > b);
  const attempts = def.attempts ?? 1;

  return (setup) => {
    const endsAt = setup.startsAt + def.windowMs;
    const slots = new Map<string, Slot<Run>>();
    let over = false;

    const slot = (id: string) => {
      let s = slots.get(id);
      if (!s) slots.set(id, (s = { run: null, startedAt: 0, tries: 0, best: null }));
      return s;
    };

    /** Ends a run if it's done, timed out or the window closed. Returns true if it ended. */
    const step = (s: Slot<Run>, now: number) => {
      if (!s.run) return false;
      const timedOut = now >= s.startedAt + def.runMs || now >= endsAt;
      if (!def.over(s.run, now) && !timedOut) return false;
      const score = def.score(s.run, Math.min(now, s.startedAt + def.runMs, endsAt));
      s.run = null;
      if (score !== null && Number.isFinite(score) && (s.best === null || beats(score, s.best))) s.best = score;
      return true;
    };

    const checkOver = (now: number) => {
      if (now >= endsAt) return (over = true);
      const online = setup.players().filter((p) => p.online);
      if (online.length && online.every((p) => slots.get(p.id) && !slots.get(p.id)!.run && slots.get(p.id)!.tries >= attempts)) over = true;
      return over;
    };

    /** Each team's score from its players' bests. */
    const teamScores = () => {
      const players = setup.players();
      const all = players.map((p) => slots.get(p.id)?.best ?? null).filter((x): x is number => x !== null);
      const worst = all.length ? all.reduce((a, b) => (beats(a, b) ? b : a)) : null;
      return setup.teams.map((teamId) => {
        // Players who are here or have played; someone who left without playing doesn't drag the team down.
        const mine = players.filter((p) => p.teamId === teamId && (p.online || slots.has(p.id)));
        const bests = mine.map((p) => slots.get(p.id)?.best ?? null);
        if (!bests.some((b) => b !== null)) return { teamId, score: null };
        if (def.aggregate === 'best') return { teamId, score: bests.filter((b): b is number => b !== null).reduce((a, b) => (beats(a, b) ? a : b)) };
        return { teamId, score: bests.reduce<number>((sum, b) => sum + (b ?? worst!), 0) / bests.length };
      });
    };

    const game: MiniGame<K> = {
      input(p: Entrant, data: unknown, now: number) {
        if (over || !setup.teams.includes(p.teamId) || !data || typeof data !== 'object') return null;
        const s = slot(p.id);
        if ((data as { start?: unknown }).start === true) {
          if (s.run || s.tries >= attempts || now >= endsAt) return null;
          s.tries++;
          s.startedAt = now;
          s.run = def.start(p, now, setup.rng);
          return null;
        }
        if (s.run && 'move' in data) {
          def.input(s.run, (data as { move: unknown }).move, now);
          step(s, now);
          checkOver(now);
        }
        return null;
      },

      tick(now: number) {
        if (over) return false;
        let changed = false;
        for (const s of slots.values()) {
          if (s.run && def.tick?.(s.run, now)) changed = true;
          if (step(s, now)) changed = true;
        }
        return checkOver(now) || changed;
      },

      result() {
        if (!over) return null;
        const scored = teamScores();
        const groups: string[][] = [];
        const ranked = scored.filter((t) => t.score !== null).sort((a, b) => (beats(a.score!, b.score!) ? -1 : beats(b.score!, a.score!) ? 1 : 0));
        for (const t of ranked) {
          const prev = groups.at(-1);
          const prevScore = prev && scored.find((x) => x.teamId === prev[0])!.score;
          if (prev && prevScore === t.score) prev.push(t.teamId);
          else groups.push([t.teamId]);
        }
        const none = scored.filter((t) => t.score === null).map((t) => t.teamId);
        return none.length ? [...groups, none] : groups;
      },

      state: () =>
        ({
          endsAt,
          teams: teamScores(),
          players: setup.players().map((p) => {
            const s = slots.get(p.id);
            return { id: p.id, teamId: p.teamId, best: s?.best ?? null, runningSince: s?.run ? s.startedAt : null };
          }),
        }) satisfies TrialState as GameViews[K]['state'],

      mine: (p: Entrant) => {
        const s = slots.get(p.id);
        const mine: TrialMine<RunView> = {
          phase: s?.run ? 'running' : s && s.tries >= attempts ? 'done' : 'ready',
          run: s?.run ? def.view(s.run) : null,
          best: s?.best ?? null,
          triesLeft: attempts - (s?.tries ?? 0),
        };
        return mine as GameViews[K]['mine'];
      },

      bot(p: Entrant, now: number) {
        if (over) return null;
        const s = slots.get(p.id);
        if (!s?.run) return (s?.tries ?? 0) < attempts && setup.rng(20) === 0 ? { start: true } : null;
        const move = def.bot(s.run, now, setup.rng);
        return move === null || move === undefined ? null : { move };
      },
    };
    return game;
  };
}
