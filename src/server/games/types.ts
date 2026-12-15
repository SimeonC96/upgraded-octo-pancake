import type { GameId, GameViews } from '../../shared/games/index.ts';
import type { Question } from '../../shared/trivia.ts';

/** A player as a mini game sees them. */
export interface Entrant {
  id: string;
  name: string;
  teamId: string;
  /** Has a phone connected right now. */
  online: boolean;
}

/** What the room hands a mini game when a round starts. */
export interface GameSetup {
  /** Teams taking part (those with players), in random order. Every one must appear in `result()`. */
  teams: string[];
  /** Players of those teams right now; late joiners show up here too. */
  players: () => Entrant[];
  /** When controls open (after the countdown). */
  startsAt: number;
  /** Uniform integer in [0, n). Use this, never Math.random, so checks can seed it. */
  rng: (n: number) => number;
  /**
   * Trivia games: up to `n` questions from the host's list, ones not yet asked this match first, in
   * random order. Every trivia game takes its questions from here; none keeps its own.
   */
  questions: (n: number) => Question[];
}

/**
 * One round of a mini game. The server owns all of it: phones only send `input`, every screen
 * gets `state()`, each phone also gets `mine()`. The room calls `tick` every 100ms and scores the
 * round once `result()` stops returning null.
 */
export interface MiniGame<K extends GameId = GameId> {
  /** A phone's move. `data` comes straight off the network: check its shape. Returns an error to show, or null. */
  input(p: Entrant, data: unknown, now: number): string | null;
  /** Advances timers. Returns true if anything screens show changed. */
  tick(now: number): boolean;
  /** Teams best first, tied teams sharing a group, every team in `setup.teams` exactly once; null while running. */
  result(): string[][] | null;
  state(): GameViews[K]['state'];
  mine(p: Entrant): GameViews[K]['mine'];
  /** A plausible move for a test bot right now, or null to wait. `scripts/check-games.ts` plays every game with it. */
  bot(p: Entrant, now: number): unknown;
}

export type GameFactory<K extends GameId = GameId> = (setup: GameSetup) => MiniGame<K>;
