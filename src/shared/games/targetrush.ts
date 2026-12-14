/** Target Rush (trial): tap the targets as they appear; fastest time wins, misses cost time. */

export const TARGETS = 10;
/** Added to your time for each tap that misses. */
export const MISS_MS = 300;
export const RUN_MS = 30_000;
export const WINDOW_MS = 60_000;
export const ATTEMPTS = 2;

/** One target, as a percentage of the play area. */
export interface Target {
  x: number;
  y: number;
}

/** What the runner's phone sees. */
export interface TargetRunView {
  startedAt: number;
  /** The one to tap now; null once all are hit. */
  target: Target | null;
  hit: number;
  misses: number;
}
