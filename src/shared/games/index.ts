import type { TapRaceMine, TapRaceState } from './taprace.ts';

/**
 * Every mini game. Adding one: see .claude/skills/mini-game/SKILL.md.
 * `state` is what every screen sees, `mine` what one phone sees on top of it.
 */
export interface GameViews {
  taprace: { state: TapRaceState; mine: TapRaceMine };
}

export type GameId = keyof GameViews;

export const GAMES: Record<GameId, { name: string; icon: string; blurb: string }> = {
  taprace: { name: 'Tap Race', icon: '👆', blurb: 'Tap to race your team to the finish' },
};

export const GAME_IDS = Object.keys(GAMES) as GameId[];

export const isGameId = (x: unknown): x is GameId => typeof x === 'string' && Object.hasOwn(GAMES, x);
