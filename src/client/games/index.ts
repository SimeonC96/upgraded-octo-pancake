import { Quiz } from './Quiz.tsx';
import { Splashtoon } from './Splashtoon.tsx';
import type { GameId } from '../../shared/games/index.ts';
import { TapRace } from './TapRace.tsx';
import { TargetRush } from './TargetRush.tsx';
import { BackDownTheWell } from './BackDownTheWell.tsx';
import { HogletsExpress } from './HogletsExpress.tsx';
import { VibeCoders } from './VibeCoders.tsx';
import type { ClientGame } from './types.ts';

/** How each mini game draws itself: `Big` on the shared screens, `Pad` on phones (trial games get both from `trialClient`). */
export const CLIENT_GAMES: { [K in GameId]: ClientGame<K> } = {
  taprace: TapRace,
  splashtoon: Splashtoon,
  vibecoders: VibeCoders,
  hogletsexpress: HogletsExpress,
  targetrush: TargetRush,
  backdownthewell: BackDownTheWell,
  quiz: Quiz,
};
