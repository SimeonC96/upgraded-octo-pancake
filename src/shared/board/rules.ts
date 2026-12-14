/**
 * The board game around the mini games. Each round every team moves at once: the captain rolls,
 * picks a route stop by stop (changing line only at junctions), then all teams travel together and
 * whatever is at the station they stop on happens. Then everyone plays a versus mini game, plus a
 * trial game if a team stopped on a game station. Most points after the last round wins.
 */

/** What a station does to a team that stops there. Home bases are per team, on top of these. */
export type StationEffect = 'shop' | 'event' | 'bonus' | 'game';

export const EFFECTS: Record<StationEffect, { name: string; icon: string; count: number }> = {
  shop: { name: 'Shop', icon: '🛒', count: 8 },
  event: { name: 'Trouble', icon: '⚠️', count: 16 },
  bonus: { name: 'Bonus', icon: '⭐', count: 14 },
  game: { name: 'Game', icon: '🎮', count: 10 },
};

export type ItemId = 'double' | 'express' | 'shield';

export const ITEMS: Record<ItemId, { name: string; icon: string; price: number; desc: string }> = {
  double: { name: 'Double Dice', icon: '🎲', price: 2, desc: 'Roll two dice' },
  express: { name: 'Express', icon: '⚡', price: 2, desc: '+3 stops' },
  shield: { name: 'Umbrella', icon: '☂️', price: 2, desc: 'Blocks trouble' },
};
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
/** Most items a team can hold. */
export const MAX_ITEMS = 3;
export const EXPRESS_STOPS = 3;

export type EventId = 'delay' | 'fine' | 'lost' | 'wrong';

export const EVENTS: Record<EventId, { name: string; icon: string; text: string }> = {
  delay: { name: 'Signal failure', icon: '🚦', text: 'Miss your next move' },
  fine: { name: 'Fare fine', icon: '🎫', text: '−2 points' },
  lost: { name: 'Lost property', icon: '🧳', text: 'Lose an item' },
  wrong: { name: 'Wrong train', icon: '↩️', text: 'Back to home' },
};
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];
export const FINE_POINTS = 2;
export const BONUS_POINTS = 2;

/** Home bases, handed out in this order so even a few teams start far apart. */
export const HOMES = ['Paddington', 'Liverpool Street', 'Camden Town', 'Elephant & Castle', 'Hammersmith', 'Stratford', 'Finsbury Park', 'Brixton'];

export const MOVE_MS = 45_000;
/** Time per stop when the screens replay the moves. */
export const STEP_MS = 600;
export const SHOP_MS = 20_000;
/** How long landings stay up when nobody is shopping. */
export const LAND_MS = 5_000;
/** How long a mini game's results stay up before the board moves on. */
export const RESULTS_MS = 7_000;
export const DEFAULT_ROUNDS = 8;

export type BoardPhase = 'move' | 'travel' | 'land' | 'game' | 'over';

/** What happened where a team stopped. */
export interface Landing {
  effect: StationEffect | 'home' | null;
  event: EventId | null;
  /** An umbrella took the event. */
  blocked: boolean;
  /** Points gained or lost here. */
  points: number;
  /** Shopping (shops and the team's own home) until the captain is done or time runs out. */
  shopping: boolean;
}

export interface TeamBoard {
  teamId: string;
  /** Station id. */
  at: string;
  home: string;
  items: ItemId[];
  /** This move's dice, once rolled. */
  dice: number[] | null;
  /** Stops to travel this move (dice plus Express). */
  stops: number;
  /** The route chosen so far, not counting `at`. */
  path: string[];
  /** Line taken for each stop of `path`. */
  pathLines: string[];
  ready: boolean;
  /** Missing this move (signal failure). */
  skip: boolean;
  landing: Landing | null;
}

export interface BoardView {
  round: number;
  rounds: number;
  phase: BoardPhase;
  /** When the current phase times out. */
  endsAt: number;
  /** Station id → effect. */
  effects: Record<string, StationEffect>;
  teams: TeamBoard[];
  /** During `travel`: when the replay started; each team's route is its `path` from where it was. */
  travel: { startedAt: number; from: Record<string, string> } | null;
}

/** Board moves a phone can send, as `{t:'board', move}`. Only the captain's count. */
export type BoardMove = { roll: true } | { step: string } | { undo: true } | { go: true } | { buy: ItemId } | { done: true };
