/** Quiz: the host's questions on the TV, answers on phones; right and fast scores most. A trivia game. */

/** Questions a round asks (fewer if the host's list is shorter). */
export const QUIZ_QUESTIONS = 5;
export const ANSWER_MS = 12_000;
export const REVEAL_MS = 3_500;
/** A right answer scores between these, more the faster it came. */
export const SLOW_POINTS = 500;
export const FAST_POINTS = 1000;

export interface QuizTeam {
  teamId: string;
  /** Points per player so far, so team size doesn't matter. */
  score: number;
  /** Players who have answered the current question. */
  answered: number;
  players: number;
  /** During the reveal: how many got this one right. */
  right: number | null;
}

/** What every screen sees. The right answer only appears once answering has closed. */
export interface QuizState {
  /** 0-based index of the current question. */
  n: number;
  total: number;
  text: string;
  answers: string[];
  phase: 'ask' | 'reveal' | 'done';
  /** When the current phase ends. */
  endsAt: number;
  correct: number | null;
  teams: QuizTeam[];
}

/** What one phone sees on top of that. */
export interface QuizMine {
  /** This question's pick, or null. */
  pick: number | null;
  /** During the reveal: points this answer scored. */
  gained: number | null;
}

/** The one thing a phone sends: an answer to question `q`. */
export interface QuizInput {
  q: number;
  answer: number;
}
