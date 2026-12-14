import { splashtoon } from './splashtoon.ts';
import type { GameId } from '../../shared/games/index.ts';
import { tapRace } from './taprace.ts';
import { targetRush } from './targetrush.ts';
import type { GameFactory } from './types.ts';

/** How the room starts a round of each mini game. */
export const FACTORIES: { [K in GameId]: GameFactory<K> } = {
  taprace: tapRace,
  splashtoon,
  targetrush: targetRush,
};
