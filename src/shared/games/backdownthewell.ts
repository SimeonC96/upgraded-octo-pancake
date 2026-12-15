/** Back Down the Well (trial): rhythm game. Tap the women popping out of the wells on the beat; leave the honey alone. */

export const WELLS = 9;
export const BEATS = 32;
export const BEAT_MS = 500;
/** Quiet time before the first beat. */
export const LEAD_MS = 1500;
/** How long a woman stays up. */
export const LIFE_MS = 900;
/** Taps within these many ms of a woman popping up are perfect / good; later ones are ok. */
export const PERFECT_MS = 250;
export const GOOD_MS = 550;
/** Streak needed per multiplier step, and the highest multiplier. */
export const STREAK_STEP = 4;
export const MAX_MULT = 4;
export const RUN_MS = LEAD_MS + BEATS * BEAT_MS + LIFE_MS + 500;
export const WINDOW_MS = 75_000;
export const ATTEMPTS = 2;

export const multiplier = (streak: number) => Math.min(MAX_MULT, 1 + Math.floor(streak / STREAK_STEP));

/** 0 waiting, 1 whacked, 2 got away (or the honey was left alone). */
export type WellEventState = 0 | 1 | 2;

export interface WellEvent {
  /** ms after the run started. */
  at: number;
  well: number;
  honey: boolean;
  state: WellEventState;
}

export type Verdict = 'perfect' | 'good' | 'ok' | 'honey' | 'miss' | 'oops';

export interface WellRunView {
  startedAt: number;
  events: WellEvent[];
  score: number;
  streak: number;
  /** Latest verdict; `n` counts up so repeats can be told apart. */
  fb: { n: number; v: Verdict } | null;
}
