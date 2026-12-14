import { STATIONS, nextStops, stationId } from '../shared/board/map.ts';
import {
  BONUS_POINTS,
  EFFECTS,
  EVENTS,
  EVENT_IDS,
  EXPRESS_STOPS,
  FINE_POINTS,
  HOMES,
  ITEMS,
  ITEM_IDS,
  LAND_MS,
  MAX_ITEMS,
  MOVE_MS,
  RESULTS_MS,
  SHOP_MS,
  STEP_MS,
  type BoardPhase,
  type BoardView,
  type ItemId,
  type Landing,
  type StationEffect,
  type TeamBoard,
} from '../shared/board/rules.ts';

/** What the board needs from the room. */
export interface BoardHooks {
  rng(n: number): number;
  /** Adds (or takes) points; a team's score never goes below 0. */
  points(teamId: string, delta: number): void;
  score(teamId: string): number;
  teamName(teamId: string): string;
  log(text: string): void;
  /** Starts a mini game of this kind for everyone. False if there's no such game. */
  startGame(kind: 'versus' | 'trial'): boolean;
  /** The board's mini game: whether it has finished and when, or null if there's none (e.g. the host stopped it). */
  gameStatus(): { doneAt: number | null } | null;
  clearGame(): void;
}

/** Runs the board: phases, routes, landings and shops. The room feeds it moves and ticks. */
export class Board {
  phase: BoardPhase = 'move';
  round = 1;
  readonly rounds: number;
  endsAt: number;
  readonly effects: Record<string, StationEffect> = {};
  readonly teams = new Map<string, TeamBoard>();
  private travel: BoardView['travel'] = null;
  private landAt = 0;
  /** A team stopped on a game station this round, so a trial follows the versus game. */
  private trialDue = false;
  private stage: 'versus' | 'trial' | null = null;
  private hooks: BoardHooks;

  constructor(teamIds: string[], rounds: number, hooks: BoardHooks, now: number) {
    this.rounds = rounds;
    this.hooks = hooks;
    teamIds.forEach((teamId, i) => {
      const home = stationId(HOMES[i % HOMES.length]);
      this.teams.set(teamId, { teamId, at: home, home, items: [], dice: null, stops: 0, path: [], pathLines: [], ready: false, skip: false, landing: null });
    });
    // Scatter the station effects, never on a home base.
    const homes = new Set([...this.teams.values()].map((t) => t.home));
    const free = Object.keys(STATIONS).filter((id) => !homes.has(id));
    for (let i = free.length - 1; i > 0; i--) {
      const j = hooks.rng(i + 1);
      [free[i], free[j]] = [free[j], free[i]];
    }
    for (const [effect, def] of Object.entries(EFFECTS) as [StationEffect, (typeof EFFECTS)[StationEffect]][])
      for (let k = 0; k < def.count && free.length; k++) this.effects[free.pop()!] = effect;
    this.endsAt = now + MOVE_MS;
  }

  view(): BoardView {
    return {
      round: this.round,
      rounds: this.rounds,
      phase: this.phase,
      endsAt: this.endsAt,
      effects: this.effects,
      teams: [...this.teams.values()].map((t) => ({ ...t, items: [...t.items], path: [...t.path], pathLines: [...t.pathLines], landing: t.landing && { ...t.landing } })),
      travel: this.travel,
    };
  }

  // ── moves ──────────────────────────────────────────────────

  /** Where the team's route ends so far, and the stop before it. */
  private tip(t: TeamBoard): [string, string | null] {
    const n = t.path.length;
    return [n ? t.path[n - 1] : t.at, n >= 2 ? t.path[n - 2] : n === 1 ? t.at : null];
  }

  private roll(t: TeamBoard) {
    const die = () => 1 + this.hooks.rng(6);
    const use = (item: ItemId) => {
      const i = t.items.indexOf(item);
      if (i < 0) return false;
      t.items.splice(i, 1);
      return true;
    };
    t.dice = use('double') ? [die(), die()] : [die()];
    t.stops = t.dice.reduce((a, b) => a + b, 0) + (use('express') ? EXPRESS_STOPS : 0);
  }

  private step(t: TeamBoard, to: string): boolean {
    const [at, from] = this.tip(t);
    const link = nextStops(at, from).find((l) => l.to === to);
    if (!link || t.path.length >= t.stops) return false;
    // Stay on the line you're on where you can, so the route draws as one line.
    const line = t.pathLines.at(-1);
    t.path.push(to);
    t.pathLines.push(line && link.lines.includes(line) ? line : link.lines[0]);
    return true;
  }

  /** Rolls and routes at random whatever the captain didn't finish in time (also how bots move). */
  private autoMove(t: TeamBoard) {
    if (t.skip) return;
    if (!t.dice) this.roll(t);
    while (t.path.length < t.stops) {
      const [at, from] = this.tip(t);
      const options = nextStops(at, from);
      this.step(t, options[this.hooks.rng(options.length)].to);
    }
    t.ready = true;
  }

  /** A captain's board move. Returns an error to show, or null. */
  input(teamId: string, move: unknown, now: number): string | null {
    const t = this.teams.get(teamId);
    if (!t || !move || typeof move !== 'object') return null;
    const m = move as Record<string, unknown>;
    if (this.phase === 'move' && !t.ready && !t.skip) {
      if (m.roll === true && !t.dice) this.roll(t);
      else if (typeof m.step === 'string' && t.dice) this.step(t, m.step);
      else if (m.undo === true) {
        t.path.pop();
        t.pathLines.pop();
      } else if (m.go === true && t.dice && t.path.length === t.stops) {
        t.ready = true;
        if ([...this.teams.values()].every((x) => x.ready)) this.toTravel(now);
      }
      return null;
    }
    if (this.phase === 'land' && t.landing?.shopping) {
      if (typeof m.buy === 'string' && (ITEM_IDS as string[]).includes(m.buy)) {
        const item = ITEMS[m.buy as ItemId];
        if (t.items.length >= MAX_ITEMS) return 'Bag full';
        if (this.hooks.score(teamId) < item.price) return 'Not enough points';
        this.hooks.points(teamId, -item.price);
        t.items.push(m.buy as ItemId);
        this.hooks.log(`${this.hooks.teamName(teamId)} bought ${item.icon} ${item.name}`);
      } else if (m.done === true) t.landing.shopping = false;
    }
    return null;
  }

  // ── phases ─────────────────────────────────────────────────

  private toTravel(now: number) {
    for (const t of this.teams.values()) if (!t.ready) this.autoMove(t);
    const from = Object.fromEntries([...this.teams.values()].map((t) => [t.teamId, t.at]));
    const longest = Math.max(0, ...[...this.teams.values()].map((t) => t.path.length));
    for (const t of this.teams.values()) if (t.path.length) t.at = t.path[t.path.length - 1];
    this.travel = { startedAt: now, from };
    this.phase = 'travel';
    this.endsAt = now + longest * STEP_MS + 1_200;
  }

  private toLand(now: number) {
    for (const t of this.teams.values()) {
      // A team that sat this move out doesn't set off its station again.
      if (t.skip) {
        t.skip = false;
        t.landing = null;
        continue;
      }
      const name = this.hooks.teamName(t.teamId);
      const effect = t.at === t.home ? 'home' : (this.effects[t.at] ?? null);
      const landing: Landing = { effect, event: null, blocked: false, points: 0, shopping: false };
      t.landing = landing;
      if (effect === 'home' || effect === 'shop') landing.shopping = true;
      else if (effect === 'bonus') {
        landing.points = BONUS_POINTS;
        this.hooks.points(t.teamId, BONUS_POINTS);
      } else if (effect === 'game') this.trialDue = true;
      else if (effect === 'event') {
        const event = EVENT_IDS[this.hooks.rng(EVENT_IDS.length)];
        landing.event = event;
        const umbrella = t.items.indexOf('shield');
        if (umbrella >= 0) {
          t.items.splice(umbrella, 1);
          landing.blocked = true;
        } else if (event === 'delay') t.skip = true;
        else if (event === 'fine') {
          landing.points = -Math.min(FINE_POINTS, this.hooks.score(t.teamId));
          this.hooks.points(t.teamId, -FINE_POINTS);
        } else if (event === 'lost' && t.items.length) t.items.splice(this.hooks.rng(t.items.length), 1);
        else if (event === 'wrong') t.at = t.home;
        this.hooks.log(`${name}: ${EVENTS[event].icon} ${EVENTS[event].name}${landing.blocked ? ' (umbrella)' : ''}`);
      }
    }
    this.phase = 'land';
    this.landAt = now;
    this.endsAt = now + ([...this.teams.values()].some((t) => t.landing?.shopping) ? SHOP_MS : LAND_MS);
  }

  private nextRound(now: number) {
    this.hooks.clearGame();
    this.stage = null;
    this.trialDue = false;
    this.travel = null;
    if (this.round >= this.rounds) {
      this.phase = 'over';
      this.hooks.log('Final stop: game over');
      return;
    }
    this.round++;
    this.phase = 'move';
    this.endsAt = now + MOVE_MS;
    for (const t of this.teams.values()) {
      Object.assign(t, { dice: null, stops: 0, path: [], pathLines: [], landing: null });
      t.ready = t.skip; // a signal failure sits this move out
    }
  }

  /** The host's skip: ends the current phase now. */
  skip(now: number) {
    this.endsAt = now;
    this.landAt = -Infinity;
    if (this.phase === 'game') this.hooks.clearGame();
  }

  /** Holds every timer while something else (a dev's extra mini game) has the floor. */
  shift(ms: number) {
    this.endsAt += ms;
    this.landAt += ms;
    if (this.travel) this.travel = { ...this.travel, startedAt: this.travel.startedAt + ms };
  }

  /** Advances timers. Returns true if anything on screen changed. */
  tick(now: number): boolean {
    switch (this.phase) {
      case 'move':
        if (now < this.endsAt) return false;
        this.toTravel(now);
        return true;
      case 'travel':
        if (now < this.endsAt) return false;
        this.toLand(now);
        return true;
      case 'land': {
        const shopping = [...this.teams.values()].some((t) => t.landing?.shopping);
        if (now < this.endsAt && (shopping || now < this.landAt + LAND_MS)) return false;
        for (const t of this.teams.values()) if (t.landing) t.landing.shopping = false;
        this.phase = 'game';
        return true;
      }
      case 'game':
        return this.tickGame(now);
      default:
        return false;
    }
  }

  /** A versus game for everyone, then a trial if someone hit a game station, then the next round. */
  private tickGame(now: number): boolean {
    if (this.stage === null) {
      this.stage = 'versus';
      if (!this.hooks.startGame('versus')) return this.afterGame(now);
      return true;
    }
    const status = this.hooks.gameStatus();
    if (status && (status.doneAt === null || now < status.doneAt + RESULTS_MS)) return false;
    return this.afterGame(now);
  }

  private afterGame(now: number): boolean {
    if (this.stage === 'versus' && this.trialDue) {
      this.hooks.clearGame();
      this.stage = 'trial';
      if (this.hooks.startGame('trial')) return true;
    }
    this.nextRound(now);
    return true;
  }

  /** Dev bots: a captain who rolls, wanders and shops a little, at human-ish speed. Returns true if it moved. */
  bot(teamId: string, now: number): boolean {
    const t = this.teams.get(teamId);
    if (!t) return false;
    const rng = this.hooks.rng;
    if (this.phase === 'move' && !t.ready && !t.skip) {
      if (rng(8)) return false;
      if (!t.dice) this.input(teamId, { roll: true }, now);
      else if (t.path.length < t.stops) {
        const [at, from] = this.tip(t);
        const options = nextStops(at, from);
        this.input(teamId, { step: options[rng(options.length)].to }, now);
      } else this.input(teamId, { go: true }, now);
      return true;
    }
    if (this.phase === 'land' && t.landing?.shopping && !rng(12)) {
      const item = ITEM_IDS[rng(ITEM_IDS.length)];
      if (rng(2) && t.items.length < MAX_ITEMS && this.hooks.score(teamId) >= ITEMS[item].price) this.input(teamId, { buy: item }, now);
      else this.input(teamId, { done: true }, now);
      return true;
    }
    return false;
  }
}
