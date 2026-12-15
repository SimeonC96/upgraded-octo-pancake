/**
 * The Hoglets Express: relay-style trivia race. One driver per team answers each question; right answers move the sleigh.
 * A trivia game: its questions come from the shared list (`setup.questions`).
 */

export const TRACK_LENGTH = 15;
/** Passing or landing on these gives the team a modifier. */
export const MYSTERY_SPACES = [4, 8, 12];
/** Once any sleigh reaches this space, every question is a double-stakes lightning round. */
export const HYPER_FROM = 12;
export const QUESTION_MS = 10_000;
export const REVEAL_MS = 2_500;
/** Most questions a race asks; it ends sooner if a sleigh finishes or the list runs out. */
export const MAX_QUESTIONS = 12;
export const SCRAMBLE_MS = 3_000;
export const ICE_SLIDE = 3;

export type ModId = 'rudolph' | 'nitro' | 'dobby' | 'ice' | 'brick';

export const MODS: Record<ModId, { name: string; icon: string; blurb: string; /** Needs a rival to aim at. */ aimed: boolean }> = {
  rudolph: { name: 'Overclocked Rudolph', icon: '🦌', blurb: '2× next right answer; wrong slides you back 2', aimed: false },
  nitro: { name: 'Candy-Cane Nitro', icon: '🍬', blurb: 'Jump forward 2 now', aimed: false },
  dobby: { name: "Dobby's Bad Advice", icon: '🧦', blurb: 'Knock a rival back 2', aimed: true },
  ice: { name: 'Infinite Loop Ice', icon: '🧊', blurb: 'Next rival to pass slides back 3', aimed: false },
  brick: { name: 'Hallucinated Brick Wall', icon: '🧱', blurb: "Scramble a rival's answers for 3s", aimed: true },
};
export const MOD_IDS = Object.keys(MODS) as ModId[];

export interface TrainTeam {
  teamId: string;
  pos: number;
  /** Player answering this question, or null if the team has nobody. */
  driver: string | null;
  answered: boolean;
  held: ModId | null;
  /** Rudolph is armed for the next answer. */
  boosted: boolean;
  /** Answers are glitched until this time. */
  scrambledUntil: number;
  /** Reveal only: how far the sleigh moved this question, and whether the answer was right. */
  gain: number | null;
  correct: boolean | null;
  finished: boolean;
}

export interface IcePatch {
  at: number;
  by: string;
}

/** What every screen sees. */
export interface TrainState {
  phase: 'question' | 'reveal';
  /** 1-based question number. */
  q: number;
  total: number;
  text: string;
  options: string[];
  /** Correct option, revealed only after the question closes. */
  answer: number | null;
  /** When this phase ends. */
  deadline: number;
  hyper: boolean;
  teams: TrainTeam[];
  patches: IcePatch[];
  /** Latest happening, one short line. */
  news: string;
}

/** What one phone sees on top of that. */
export interface TrainMine {
  driver: boolean;
  choice: number | null;
}

/** What a phone sends: pick an option, or play the held modifier (aimed ones name a team). */
export type TrainInput = { answer: number } | { use: true; target?: string };
