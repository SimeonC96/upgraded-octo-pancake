/**
 * Trial games: each player does their own run, any time while the round is open, and teams rank by
 * their players' scores. The round-level part is shared (src/server/games/trial.ts,
 * src/client/games/trial.tsx); a trial game only defines one run.
 */

export type ScoreFormat = 'time' | 'points';

export interface TrialPlayer {
  id: string;
  teamId: string;
  /** Best finished score, or null. */
  best: number | null;
  /** When their current run started, or null if they're not running. */
  runningSince: number | null;
}

/** What every screen sees. */
export interface TrialState {
  endsAt: number;
  /** Each team's score so far (null: nobody has finished a run). */
  teams: { teamId: string; score: number | null }[];
  players: TrialPlayer[];
}

/** What one phone sees: where they are in their runs, and the run itself while it's going. */
export interface TrialMine<RunView> {
  phase: 'ready' | 'running' | 'done';
  run: RunView | null;
  best: number | null;
  triesLeft: number;
}

/** "12.34s" for times (ms), "120" for points. */
export function formatScore(format: ScoreFormat, n: number | null): string {
  if (n === null) return '–';
  return format === 'time' ? `${(n / 1000).toFixed(2)}s` : String(Math.round(n));
}
