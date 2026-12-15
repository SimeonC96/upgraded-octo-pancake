import type { QuizMine, QuizState } from './quiz.ts';
import type { SplashtoonMine, SplashtoonState } from './splashtoon.ts';
import type { VibeMine, VibeState } from './vibecoders.ts';
import type { TapRaceMine, TapRaceState } from './taprace.ts';
import type { TargetRunView } from './targetrush.ts';
import type { WellRunView } from './backdownthewell.ts';
import type { TrainMine, TrainState } from './hogletsexpress.ts';
import type { ScoreFormat, TrialMine, TrialState } from '../trial.ts';

/**
 * Every mini game. Adding one: see .claude/skills/mini-game/SKILL.md.
 * `state` is what every screen sees, `mine` what one phone sees on top of it.
 */
export interface GameViews {
  taprace: { state: TapRaceState; mine: TapRaceMine };
  splashtoon: { state: SplashtoonState; mine: SplashtoonMine };
  vibecoders: { state: VibeState; mine: VibeMine };
  hogletsexpress: { state: TrainState; mine: TrainMine };
  targetrush: { state: TrialState; mine: TrialMine<TargetRunView> };
  backdownthewell: { state: TrialState; mine: TrialMine<WellRunView> };
  quiz: { state: QuizState; mine: QuizMine };
}

export type GameId = keyof GameViews;

interface MetaBase {
  name: string;
  icon: string;
  /** One short line: the host's picker and the phones' countdown. */
  blurb: string;
  /** Trivia games: the fewest of the host's questions a round needs. Without that many, it isn't played. */
  trivia?: { minQuestions: number };
}

/**
 * `versus`: every team plays at once, live against each other.
 * `trial`: each player does their own run while the round is open; `better` says which way scores win.
 */
export type GameMeta = MetaBase & ({ kind: 'versus' } | { kind: 'trial'; better: 'lower' | 'higher'; format: ScoreFormat });

export const GAMES: Record<GameId, GameMeta> = {
  taprace: { kind: 'versus', name: 'Tap Race', icon: '👆', blurb: 'Tap to race your team to the finish' },
  splashtoon: { kind: 'versus', name: 'Splashtoon', icon: '💦', blurb: 'Tap to mark turf; most ground wins' },
  vibecoders: { kind: 'versus', name: 'Prompt Cauldron', icon: '🧪', blurb: 'Draw tokens, ship before 8 glitches; shop between rounds' },
  hogletsexpress: { kind: 'versus', name: 'The Hoglets Express', icon: '🚂', blurb: 'Answer trivia to race your sleigh; sabotage rivals', trivia: { minQuestions: 3 } },
  targetrush: { kind: 'trial', name: 'Target Rush', icon: '🎯', blurb: 'Hit 10 targets fast; misses cost time', better: 'lower', format: 'time' },
  backdownthewell: { kind: 'trial', name: 'Back Down the Well', icon: '🪣', blurb: 'Whack the women on the beat; leave the honey', better: 'higher', format: 'points' },
  quiz: { kind: 'versus', name: 'Quiz', icon: '❓', blurb: 'Answer fast; right answers score', trivia: { minQuestions: 3 } },
};

export const GAME_IDS = Object.keys(GAMES) as GameId[];

export const isGameId = (x: unknown): x is GameId => typeof x === 'string' && Object.hasOwn(GAMES, x);
