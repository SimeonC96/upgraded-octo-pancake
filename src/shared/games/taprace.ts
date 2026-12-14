/** Tap Race: every tap pushes your team along its lane; first to the finish wins. */

/** Taps each player is worth: a team's finish line is this times its players online at the start. */
export const TAPS_PER_PLAYER = 40;
export const TAP_RACE_MS = 30_000;
/** Taps closer together than this are dropped, so autoclickers gain nothing. */
export const MIN_TAP_GAP_MS = 45;

export interface TapLane {
  teamId: string;
  taps: number;
  target: number;
  /** When the team crossed the line, or null. */
  finishedAt: number | null;
}

/** What every screen sees. */
export interface TapRaceState {
  lanes: TapLane[];
  endsAt: number;
}

/** What one phone sees on top of that. */
export interface TapRaceMine {
  taps: number;
}

/** The one thing a phone sends. */
export interface TapRaceInput {
  tap: true;
}
