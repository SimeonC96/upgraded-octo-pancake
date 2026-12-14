import { MIN_SPLASH_GAP_MS, SPLASH_COLS, SPLASH_MS, SPLASH_ROWS } from '../../shared/games/splashtoon.ts';
import type { Entrant, GameSetup, MiniGame } from './types.ts';

/** Splashtoon: teams overwrite each other's patches; most turf per player at the buzzer wins. */
export function splashtoon(setup: GameSetup): MiniGame<'splashtoon'> {
  const endsAt = setup.startsAt + SPLASH_MS;
  const size = SPLASH_COLS * SPLASH_ROWS;
  const cells: number[] = Array(size).fill(-1);
  // Bigger teams cover more ground, so rank by patches per player online at the start.
  const heads = setup.teams.map((id) => Math.max(1, setup.players().filter((p) => p.teamId === id && p.online).length));
  const last = new Map<string, number>();
  const splashes = new Map<string, number>();
  let over = false;

  const share = () => setup.teams.map((_, i) => cells.filter((c) => c === i).length / heads[i]);

  return {
    input(p: Entrant, data: unknown, now: number) {
      if (over || now < setup.startsAt || !data) return null;
      const cell = (data as { cell?: unknown }).cell;
      if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell >= size) return null;
      const team = setup.teams.indexOf(p.teamId);
      if (team < 0) return null;
      if (now - (last.get(p.id) ?? -Infinity) < MIN_SPLASH_GAP_MS) return null;
      last.set(p.id, now);
      cells[cell] = team;
      splashes.set(p.id, (splashes.get(p.id) ?? 0) + 1);
      return null;
    },

    tick(now: number) {
      if (over || now < endsAt) return false;
      over = true;
      return true;
    },

    result() {
      if (!over) return null;
      const s = share();
      const groups = new Map<number, string[]>();
      setup.teams.forEach((id, i) => groups.set(s[i], [...(groups.get(s[i]) ?? []), id]));
      return [...groups.entries()].sort(([a], [b]) => b - a).map(([, t]) => t);
    },

    state: () => ({ cells: [...cells], teams: [...setup.teams], share: share(), endsAt }),

    mine: (p: Entrant) => ({ splashes: splashes.get(p.id) ?? 0 }),

    bot: (_p: Entrant) => (setup.rng(3) === 0 ? { cell: setup.rng(size) } : null),
  };
}
