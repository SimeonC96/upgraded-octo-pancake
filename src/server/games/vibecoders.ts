import {
  BUST_AT, DRAW_MS, EVAL_MS, MIN_DRAW_GAP_MS, ROUNDS, SHOP, SHOP_LIMIT, SHOP_MS, SOCK_COST, START_BAG, TRACK,
  coinsAt, vpAt, type Color, type PlayerStatus, type Tok,
} from '../../shared/games/vibecoders.ts';
import type { Phase } from '../../shared/games/vibecoders.ts';
import type { Entrant, GameSetup, MiniGame } from './types.ts';

interface Placed {
  t: Tok;
  moved: number;
}

interface P {
  id: string;
  teamId: string;
  owned: Tok[];
  bag: Tok[];
  placed: Placed[];
  peek: Tok[] | null;
  status: PlayerStatus;
  undo: boolean;
  socks: number;
  coins: number;
  vp: number;
  sleigh: number;
  start: number;
  roundCoins: number;
  roundVp: number;
  took: 'coins' | 'vp' | null;
  bought: Color[];
  ready: boolean;
  lastDraw: number;
  lastAct: number;
}

const COLORS = ['o', 'g', 'b', 'r', 'y'] as const;
const hash = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

const pos = (p: P) => Math.min(TRACK, p.start + p.placed.reduce((s, x) => s + x.moved, 0));
const white = (p: P) => p.placed.reduce((s, x) => s + (x.t.c === 'w' ? x.t.v : 0), 0);

/** Prompt Cauldron: three rounds of drawing tokens from your own bag, shipping before the cauldron crashes, and shopping in between. */
export function vibecoders(setup: GameSetup): MiniGame<'vibecoders'> {
  const players = new Map<string, P>();
  let round = 1;
  let phase: Phase = 'draw';
  let endsAt = setup.startsAt + DRAW_MS;
  let banner = 'Dobby the Free-Tier Elf: Draw tokens, ship before 8 glitches!';

  const take = (arr: Tok[]) => arr.splice(setup.rng(arr.length), 1)[0]!;

  const get = (id: string, teamId: string): P => {
    let p = players.get(id);
    if (!p) {
      p = {
        id, teamId, owned: START_BAG.map((t) => ({ ...t })), bag: [], placed: [], peek: null, status: 'draw', undo: true,
        socks: 0, coins: 0, vp: 0, sleigh: 0, start: 0, roundCoins: 0, roundVp: 0, took: null, bought: [], ready: false,
        lastDraw: -Infinity, lastAct: -Infinity,
      };
      resetForRound(p, 0);
      players.set(id, p);
    }
    return p;
  };
  const resetForRound = (p: P, catchUp: number) => {
    p.bag = p.owned.map((t) => ({ ...t }));
    p.placed = [];
    p.peek = null;
    p.status = 'draw';
    p.start = p.sleigh + catchUp;
    p.took = null;
    p.bought = [];
    p.ready = false;
  };
  const sync = () => {
    for (const e of setup.players()) if (e.online && setup.teams.includes(e.teamId)) get(e.id, e.teamId);
  };
  sync();
  const all = () => [...players.values()];
  const inPhase = (ph: Phase) => phase === ph;

  const place = (p: P, t: Tok, chained: boolean) => {
    let moved = 0;
    if (t.c === 'w' || t.c === 'o' || t.c === 'g') moved = t.v;
    if (t.c === 'r') {
      const oranges = p.placed.filter((x) => x.t.c === 'o').length;
      moved = t.v + (oranges >= 3 ? 2 : oranges >= 1 ? 1 : 0);
    }
    if (t.c === 'y' && !chained) {
      for (let i = 0; i < t.v && p.placed.at(-1)?.t.c === 'w'; i++) p.bag.push(p.placed.pop()!.t);
    }
    p.placed.push({ t, moved });
    if (t.c === 'b' && !chained) {
      const n = Math.min(t.v, p.bag.length);
      const seen: Tok[] = [];
      for (let i = 0; i < n; i++) seen.push(take(p.bag));
      p.peek = seen.length ? seen : null;
    }
    if (white(p) >= BUST_AT) p.status = 'busted';
    else if (pos(p) >= TRACK) p.status = 'shipped';
  };

  const pending = () => all().filter((p) => p.status === 'draw');

  const endDraw = (now: number) => {
    let busts = 0;
    for (const p of all()) {
      if (p.peek) {
        p.bag.push(...p.peek);
        p.peek = null;
      }
      if (p.status === 'draw') p.status = 'shipped';
      const at = pos(p);
      p.roundCoins = coinsAt(at);
      p.roundVp = vpAt(at);
      if (p.status === 'shipped') {
        p.coins += p.roundCoins;
        p.vp += p.roundVp;
        p.socks += p.placed.slice(-2).filter((x) => x.t.c === 'g').length;
      } else busts++;
    }
    banner = busts
      ? `Dobby: ${busts} cauldron${busts > 1 ? 's' : ''} crashed! Busted players pick 💰 or ⭐.`
      : 'Dobby: Everyone shipped safely. Suspicious.';
    phase = 'eval';
    endsAt = now + EVAL_MS;
  };

  /** Called once per round: busted players who didn't choose take the points. */
  const resolveBusted = () => {
    for (const p of all()) {
      if (p.status !== 'busted') continue;
      p.took ??= 'vp';
      if (p.took === 'coins') p.coins += p.roundCoins;
      else p.vp += p.roundVp;
    }
  };

  const startRound = (now: number) => {
    round++;
    const lead = Math.max(0, ...all().map((p) => p.vp));
    for (const p of all()) resetForRound(p, Math.floor((lead - p.vp) / 3));
    phase = 'draw';
    endsAt = now + DRAW_MS;
    banner = `Dobby: Round ${round}! Candy Cane Bridges help the stragglers.`;
  };

  const rank = () => {
    const rows = setup.teams.map((teamId) => {
      const ps = all().filter((p) => p.teamId === teamId);
      const n = Math.max(1, ps.length);
      const score = ps.reduce((s, p) => s + p.vp + Math.floor(p.socks / 2), 0) / n;
      const tie = ps.reduce((s, p) => s + p.coins, 0) / n;
      return { teamId, key: Math.round(score * 1000) * 1e6 + Math.round(tie * 1000) };
    });
    const groups = new Map<number, string[]>();
    for (const r of rows) groups.set(r.key, [...(groups.get(r.key) ?? []), r.teamId]);
    return [...groups.entries()].sort(([a], [b]) => b - a).map(([, t]) => t);
  };

  const input = (e: Entrant, data: unknown, now: number): string | null => {
    if (phase === 'done' || now < setup.startsAt || !setup.teams.includes(e.teamId) || !data || typeof data !== 'object') return null;
    const d = data as Record<string, unknown>;
    const p = get(e.id, e.teamId);

    if (inPhase('draw')) {
      if (p.status !== 'draw') return null;
      if (p.peek) {
        if (isInt(d.pick) && d.pick >= 0 && d.pick < p.peek.length) {
          const chosen = p.peek.splice(d.pick, 1)[0]!;
          p.bag.push(...p.peek);
          p.peek = null;
          place(p, chosen, true);
        }
        return null;
      }
      if (d.draw === true) {
        if (now - p.lastDraw < MIN_DRAW_GAP_MS) return null;
        p.lastDraw = now;
        if (!p.bag.length) p.status = 'shipped';
        else place(p, take(p.bag), false);
        if ((p.status as PlayerStatus) === 'busted') banner = `Dobby: ${nameOf(e)} hallucinated into a crash!`;
      } else if (d.ship === true) p.status = 'shipped';
      else if (d.undo === true) {
        const last = p.placed.at(-1);
        if (p.undo && last?.t.c === 'w') {
          p.placed.pop();
          p.bag.push(last.t);
          p.undo = false;
        }
      }
      return null;
    }

    if (inPhase('eval')) {
      if (p.status === 'busted' && !p.took && (d.take === 'coins' || d.take === 'vp')) p.took = d.take;
      return null;
    }

    if (inPhase('shop')) {
      if (d.ready === true) p.ready = true;
      else if (d.sock === 'undo' || d.sock === 'sleigh') {
        if (p.socks < SOCK_COST || (d.sock === 'undo' && p.undo)) return null;
        p.socks -= SOCK_COST;
        if (d.sock === 'undo') p.undo = true;
        else p.sleigh++;
      } else if (d.buy && typeof d.buy === 'object') {
        const b = d.buy as { c?: unknown; v?: unknown };
        if (typeof b.c !== 'string' || !(COLORS as readonly string[]).includes(b.c)) return null;
        const c = b.c as Exclude<Color, 'w'>;
        const item = SHOP[c].find((x) => x.v === b.v);
        if (!item || p.bought.length >= SHOP_LIMIT || p.bought.includes(c) || p.coins < item.cost) return null;
        p.coins -= item.cost;
        p.owned.push({ c, v: item.v });
        p.bought.push(c);
        if (p.bought.length === SHOP_LIMIT || item.cost >= 10) banner = `Dobby: ${nameOf(e)} loads up the bag. Big combo!`;
      }
    }
    return null;
  };
  const nameOf = (e: Entrant) => e.name;

  return {
    input,

    tick(now) {
      if (phase === 'done' || now < setup.startsAt) return false;
      sync();
      if (inPhase('draw') && (now >= endsAt || pending().length === 0)) endDraw(now);
      else if (inPhase('eval') && (now >= endsAt || all().every((p) => p.status !== 'busted' || p.took))) {
        resolveBusted();
        if (round >= ROUNDS) {
          phase = 'done';
          banner = 'Dobby: The cauldron is cold. Behold the winning House!';
        } else {
          phase = 'shop';
          endsAt = now + SHOP_MS;
          banner = 'Dobby: The Festive Token Shop is open!';
        }
      } else if (inPhase('shop') && (now >= endsAt || all().every((p) => p.ready))) startRound(now);
      else return false;
      return true;
    },

    result: () => (phase === 'done' ? rank() : null),

    state: () => ({
      round,
      phase,
      endsAt,
      banner,
      players: all().map((p) => ({ id: p.id, teamId: p.teamId, pos: pos(p), white: white(p), status: p.status, vp: p.vp })),
    }),

    mine(e) {
      const p = players.get(e.id) ?? get(e.id, e.teamId);
      return {
        placed: p.placed.map((x) => x.t),
        bag: [...p.bag].sort((a, b) => a.c.localeCompare(b.c) || a.v - b.v),
        pos: pos(p),
        white: white(p),
        status: p.status,
        undo: p.undo,
        socks: p.socks,
        coins: p.coins,
        vp: p.vp,
        peek: p.peek ? [...p.peek] : null,
        roundCoins: p.roundCoins,
        roundVp: p.roundVp,
        took: p.took,
        bought: [...p.bought],
        ready: p.ready,
        boost: p.start,
      };
    },

    bot(e, now) {
      const p = get(e.id, e.teamId);
      // Houses differ: each team's bots share a risk appetite, individuals vary a little.
      const limit = 4 + (hash(e.teamId) % 4) + (hash(e.id) % 2);
      if (now - p.lastAct < 350 + setup.rng(500)) return null;
      p.lastAct = now;
      if (inPhase('draw')) {
        if (p.status !== 'draw') return null;
        if (p.peek) {
          const score = (t: Tok) => (t.c === 'w' ? -t.v : t.v + (t.c === 'r' ? 1 : 0));
          return { pick: p.peek.reduce((b, t, i) => (score(t) > score(p.peek![b]!) ? i : b), 0) };
        }
        const w = white(p);
        if (p.undo && p.placed.at(-1)?.t.c === 'w' && w >= 4) return { undo: true };
        return w >= limit ? { ship: true } : { draw: true };
      }
      if (inPhase('eval')) return p.status === 'busted' && !p.took ? { take: round < ROUNDS && setup.rng(2) ? 'coins' : 'vp' } : null;
      if (inPhase('shop')) {
        if (p.ready) return null;
        if (p.socks >= SOCK_COST) return { sock: p.undo ? 'sleigh' : 'undo' };
        if (p.bought.length < SHOP_LIMIT) {
          const options = COLORS.flatMap((c) => SHOP[c].map((x) => ({ c, v: x.v, cost: x.cost })))
            .filter((x) => x.cost <= p.coins && !p.bought.includes(x.c));
          if (options.length) {
            const o = options[setup.rng(options.length)]!;
            return { buy: { c: o.c, v: o.v } };
          }
        }
        return { ready: true };
      }
      return null;
    },
  };
}
