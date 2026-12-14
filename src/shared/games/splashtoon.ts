/** Splashtoon: tap the ground to mark it for your team; the team holding the most turf wins. */

export const SPLASH_COLS = 6;
export const SPLASH_ROWS = 8;
export const SPLASH_MS = 30_000;
/** Taps closer together than this are dropped. */
export const MIN_SPLASH_GAP_MS = 90;

/** What every screen sees. */
export interface SplashtoonState {
  /** Row-major; the index into `teams` of whoever holds each patch, or -1 for dry ground. */
  cells: number[];
  teams: string[];
  /** Patches each team holds, per player online at the start (the ranking number), same order as `teams`. */
  share: number[];
  endsAt: number;
}

export interface SplashtoonMine {
  splashes: number;
}

/** The one thing a phone sends: the patch to mark. */
export interface SplashtoonInput {
  cell: number;
}
