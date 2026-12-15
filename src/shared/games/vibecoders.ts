/** Vibe Coders: Prompt Cauldron — a three-round push-your-luck bag-builder with a token shop between rounds. */

export type Color = 'w' | 'o' | 'g' | 'b' | 'r' | 'y';
export interface Tok {
  c: Color;
  v: number;
}

export const BUST_AT = 8;
export const TRACK = 30;
export const ROUNDS = 3;
export const DRAW_MS = 30_000;
export const EVAL_MS = 6_000;
export const SHOP_MS = 20_000;
export const MIN_DRAW_GAP_MS = 150;
export const SOCK_COST = 2;
export const SHOP_LIMIT = 2;

export const START_BAG: Tok[] = [
  ...Array.from({ length: 4 }, () => ({ c: 'w' as const, v: 1 })),
  { c: 'w', v: 2 },
  { c: 'w', v: 2 },
  { c: 'w', v: 3 },
  { c: 'o', v: 1 },
  { c: 'g', v: 1 },
];

export const COLOR_NAME: Record<Color, string> = {
  w: 'Hallucination Glitch',
  o: 'Gingerbread Byte',
  g: 'Holly-Berry Loop',
  b: 'Frost-Byte Predictor',
  r: 'Rudolph Overclocker',
  y: 'Star-Light Sanitizer',
};
export const COLOR_BLURB: Record<Color, string> = {
  w: 'Moves you; 8 in the cauldron crashes it',
  o: 'Pure speed',
  g: 'Last 2 placed at the end: +1 🧦',
  b: 'Peek that many tokens, place one free',
  r: '+1 space with an orange, +2 with 3+',
  y: 'Returns the glitch just before it',
};

export const SHOP: Record<Exclude<Color, 'w'>, { v: number; cost: number }[]> = {
  o: [{ v: 1, cost: 3 }, { v: 2, cost: 6 }, { v: 4, cost: 11 }],
  g: [{ v: 1, cost: 4 }, { v: 2, cost: 8 }],
  b: [{ v: 1, cost: 5 }, { v: 2, cost: 10 }],
  r: [{ v: 1, cost: 6 }, { v: 2, cost: 11 }],
  y: [{ v: 1, cost: 8 }, { v: 2, cost: 12 }],
};

/** What standing on a space pays out. */
export const coinsAt = (pos: number) => pos;
export const vpAt = (pos: number) => Math.floor(pos / 3);

export type Phase = 'draw' | 'eval' | 'shop' | 'done';
export type PlayerStatus = 'draw' | 'shipped' | 'busted';

export interface VibePlayer {
  id: string;
  teamId: string;
  pos: number;
  white: number;
  status: PlayerStatus;
  vp: number;
}

/** What every screen sees. */
export interface VibeState {
  round: number;
  phase: Phase;
  endsAt: number;
  /** Dobby the Free-Tier Elf's latest remark. */
  banner: string;
  players: VibePlayer[];
}

/** What one phone sees on top of that. */
export interface VibeMine {
  placed: Tok[];
  /** Tokens still in the bag (order hidden). */
  bag: Tok[];
  pos: number;
  white: number;
  status: PlayerStatus;
  undo: boolean;
  socks: number;
  coins: number;
  vp: number;
  /** Blue token: choose one of these to place for free. */
  peek: Tok[] | null;
  /** Busted: what this round would pay, and which one was taken. */
  roundCoins: number;
  roundVp: number;
  took: 'coins' | 'vp' | null;
  bought: Color[];
  ready: boolean;
  /** Candy-cane + sleigh boost to this round's start. */
  boost: number;
}

/** What a phone may send. */
export type VibeInput =
  | { draw: true }
  | { ship: true }
  | { undo: true }
  | { pick: number }
  | { take: 'coins' | 'vp' }
  | { buy: { c: Exclude<Color, 'w'>; v: number } }
  | { sock: 'undo' | 'sleigh' }
  | { ready: true };
