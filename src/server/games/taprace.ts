import { MIN_TAP_GAP_MS, TAP_RACE_MS, TAPS_PER_PLAYER, type TapLane } from '../../shared/games/taprace.ts';
import type { Entrant, GameSetup, MiniGame } from './types.ts';

/** Tap Race: first team to its finish line wins; when time runs out, the rest rank by how far they got. */
export function tapRace(setup: GameSetup): MiniGame<'taprace'> {
  const endsAt = setup.startsAt + TAP_RACE_MS;
  // Bigger teams have further to go, so every player counts the same. Offline players don't count.
  const online = (teamId: string) => setup.players().filter((p) => p.teamId === teamId && p.online).length;
  const lanes: TapLane[] = setup.teams.map((teamId) => ({ teamId, taps: 0, target: TAPS_PER_PLAYER * Math.max(1, online(teamId)), finishedAt: null }));
  const lane = (teamId: string) => lanes.find((l) => l.teamId === teamId);
  const myTaps = new Map<string, number>();
  const lastTap = new Map<string, number>();
  let over = false;

  return {
    input(p: Entrant, data: unknown, now: number) {
      if (over || !data || (data as { tap?: unknown }).tap !== true) return null;
      const l = lane(p.teamId);
      if (!l || l.finishedAt !== null) return null;
      if (now - (lastTap.get(p.id) ?? -Infinity) < MIN_TAP_GAP_MS) return null;
      lastTap.set(p.id, now);
      myTaps.set(p.id, (myTaps.get(p.id) ?? 0) + 1);
      l.taps++;
      if (l.taps >= l.target) l.finishedAt = now;
      if (lanes.every((x) => x.finishedAt !== null)) over = true;
      return null;
    },

    tick(now: number) {
      if (over || now < endsAt) return false;
      over = true;
      return true;
    },

    result() {
      if (!over) return null;
      // Finishers by time, then everyone else by how far along they got; equal keys tie.
      const key = (l: TapLane) => (l.finishedAt !== null ? -1e15 + l.finishedAt : -l.taps / l.target);
      const groups = new Map<number, string[]>();
      for (const l of lanes) groups.set(key(l), [...(groups.get(key(l)) ?? []), l.teamId]);
      return [...groups.entries()].sort(([a], [b]) => a - b).map(([, teams]) => teams);
    },

    state: () => ({ lanes: lanes.map((l) => ({ ...l })), endsAt }),

    mine: (p: Entrant) => ({ taps: myTaps.get(p.id) ?? 0 }),

    bot: (_p: Entrant) => (setup.rng(3) === 0 ? { tap: true } : null),
  };
}
