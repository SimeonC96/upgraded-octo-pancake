import type { GameViews, GameId } from '../../shared/games/index.ts';
import type { CommonView, PlayerView } from '../../shared/protocol.ts';

/** The game on the big screens (main screen and host page): readable across a room, no controls. */
export interface BigProps<K extends GameId> {
  v: CommonView;
  state: GameViews[K]['state'];
  now: number;
}

/** The game on a phone: one screen, no scrolling, a few big controls. */
export interface PadProps<K extends GameId> {
  v: PlayerView;
  state: GameViews[K]['state'];
  mine: GameViews[K]['mine'];
  /** Sends this player's move to the game's `input`. */
  move: (data: unknown) => void;
  now: number;
}

export interface ClientGame<K extends GameId> {
  Big: (props: BigProps<K>) => preact.JSX.Element | null;
  Pad: (props: PadProps<K>) => preact.JSX.Element | null;
}
