import { DEFAULT_ROUNDS } from '../shared/board/rules.ts';
import { GAMES, GAME_IDS, isGameId, type GameId } from '../shared/games/index.ts';
import { PALETTE } from '../shared/palette.ts';
import type { ClientMsg, CommonView, LogEvent, Phase, RoundView, ServerMsg, Settings, View } from '../shared/protocol.ts';
import { DEFAULT_POINTS, MAX_PLACE_POINTS, ordinal, score, type Placing } from '../shared/scoring.ts';
import { STARTER_QUESTIONS, type Question } from '../shared/trivia.ts';
import { Board } from './board.ts';
import { FACTORIES } from './games/index.ts';
import type { Entrant, MiniGame } from './games/types.ts';

/** A stored photo's URL; changes with `ver`, so a new photo gets a new URL. */
export type PhotoUrl = (code: string, kind: 'team' | 'player', id: string, ver: number, jpeg: Uint8Array) => string;

const MAX_TEAMS = PALETTE.length;
const LOG_LEN = 200;
/** Countdown between the host picking a game and controls opening. */
const COUNTDOWN_MS = 3_000;
const MAX_ROUNDS = 30;
/** A dev-picked round's results stay up this long, then the board comes back. */
const EXTRA_RESULTS_MS = 7_000;

/** Uniform integer in [0, n), from the Web Crypto API. */
const word = new Uint32Array(1);
function randomInt(n: number): number {
  const limit = Math.floor(0x1_0000_0000 / n) * n;
  for (;;) {
    crypto.getRandomValues(word);
    if (word[0] < limit) return word[0] % n;
  }
}

const shortId = () => crypto.randomUUID().slice(0, 8);

/** One connection to the room: the host page, a main screen, or a phone. */
export interface Peer {
  role: 'host' | 'player' | 'screen';
  playerId: string | null;
  send(msg: ServerMsg): void;
}

interface Team {
  id: string;
  name: string;
  color: string;
  captainId: string | null;
  score: number;
  photo: Uint8Array | null;
  photoVer: number;
}

interface Round {
  game: GameId;
  n: number;
  startsAt: number;
  /** Teams taking part. */
  teams: string[];
  play: MiniGame;
  result: Placing[] | null;
  /** When it was scored. */
  doneAt: number | null;
  /** Started by the board (not picked in dev). */
  board: boolean;
}

interface Player {
  id: string;
  /** Secret kept on the phone, so it can reconnect as this player. */
  token: string;
  name: string;
  teamId: string;
  /** Open connections; a player with none shows as offline. */
  online: number;
  photo: Uint8Array | null;
  photoVer: number;
  ready: boolean;
  /** Dev rooms: played by the server through each game's `bot()`. */
  bot: boolean;
}

/**
 * Guards scoring against a game bug: drops unknown or repeated teams and empty groups, and puts any
 * team the game left out last, tied. `scripts/check-games.ts` fails a game that needs this.
 */
function normalise(result: string[][], teams: string[]): string[][] {
  const seen = new Set<string>();
  const groups = result
    .map((g) => (Array.isArray(g) ? g : []).filter((id) => teams.includes(id) && !seen.has(id) && seen.add(id)))
    .filter((g) => g.length);
  const missing = teams.filter((id) => !seen.has(id));
  return missing.length ? [...groups, missing] : groups;
}

export class Room {
  readonly code: string;
  readonly hostToken = crypto.randomUUID();
  readonly joinUrl: string;
  /** A /dev room: bots allowed. */
  readonly dev: boolean;
  phase: Phase = 'lobby';
  settings: Settings = { points: [...DEFAULT_POINTS], rounds: DEFAULT_ROUNDS };
  /** The mini game being played or just finished; null between rounds. */
  round: Round | null = null;
  private rounds = 0;
  board: Board | null = null;
  /** The last game of each kind the board played, so it doesn't repeat. */
  private lastGame: Partial<Record<'versus' | 'trial', GameId>> = {};
  private lastTick = 0;
  teams = new Map<string, Team>();
  players = new Map<string, Player>();
  peers = new Set<Peer>();
  /** Everything that happens, for the host's log. Players never see this. */
  events: LogEvent[] = [];
  lastActive = Date.now();
  private eventSeq = 0;
  private dirty = false;

  /** Where views point for a stored photo: the server's /photo route, or an object URL when the room runs in a page. */
  private photoUrl: PhotoUrl;
  /** The shared question list (the hub's), read fresh each time a trivia game starts. */
  private questionList: () => Question[];
  /** Questions already asked this match, so trivia games don't repeat them while others are left. */
  private asked = new Set<string>();

  constructor(code: string, joinUrl: string, dev = false, photoUrl?: PhotoUrl, questions: () => Question[] = () => STARTER_QUESTIONS) {
    this.code = code;
    this.joinUrl = joinUrl;
    this.dev = dev;
    this.photoUrl = photoUrl ?? ((code, kind, id, ver) => `/photo/${code}/${kind}/${id}?v=${ver}`);
    this.questionList = questions;
  }

  /** Sends everyone a fresh view, e.g. after the shared question list changed. */
  refresh() {
    this.changed();
  }

  // ── peers & views ──────────────────────────────────────────

  attach(peer: Peer) {
    this.peers.add(peer);
    const p = peer.playerId ? this.players.get(peer.playerId) : undefined;
    if (p) p.online++;
    this.lastActive = Date.now();
    this.changed();
  }

  detach(peer: Peer) {
    if (!this.peers.delete(peer)) return;
    const p = peer.playerId ? this.players.get(peer.playerId) : undefined;
    if (p) p.online = Math.max(0, p.online - 1);
    this.lastActive = Date.now();
    this.changed();
  }

  playerByToken(token: string) {
    for (const p of this.players.values()) if (p.token === token) return p;
    return undefined;
  }

  /** Sends everyone the new state once the current command has finished changing things. */
  private changed() {
    if (this.dirty) return;
    this.dirty = true;
    queueMicrotask(() => {
      this.dirty = false;
      const now = Date.now();
      const common = this.common();
      for (const peer of this.peers) peer.send({ t: 'state', now, view: this.view(peer, common) });
    });
  }

  private view(peer: Peer, common: CommonView): View {
    if (peer.role === 'host') return { ...common, role: 'host', events: this.events, questions: this.questionList().length };
    if (peer.role === 'screen') return { ...common, role: 'screen' };
    const p = this.players.get(peer.playerId!)!;
    const round = common.round && this.round ? { ...common.round, mine: this.round.play.mine(this.entrant(p)) } : common.round;
    return { ...common, round: round as RoundView | null, role: 'player', me: p.id };
  }

  private roundView(): RoundView | null {
    const r = this.round;
    if (!r) return null;
    return { game: r.game, n: r.n, startsAt: r.startsAt, result: r.result, state: r.play.state(), mine: null } as RoundView;
  }

  private common(): CommonView {
    return {
      code: this.code,
      phase: this.phase,
      settings: this.settings,
      round: this.roundView(),
      board: this.board?.view() ?? null,
      dev: this.dev,
      joinUrl: this.joinUrl,
      teams: [...this.teams.values()].map((t) => ({
        id: t.id,
        name: t.name,
        color: t.color,
        captainId: t.captainId,
        score: t.score,
        photo: t.photo ? this.photoUrl(this.code, 'team', t.id, t.photoVer, t.photo) : null,
      })),
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        teamId: p.teamId,
        online: p.online > 0 || p.bot,
        photo: p.photo ? this.photoUrl(this.code, 'player', p.id, p.photoVer, p.photo) : null,
        ready: p.ready,
      })),
    };
  }

  private log(kind: LogEvent['kind'], text: string) {
    this.events = [...this.events, { id: ++this.eventSeq, at: Date.now(), kind, text }].slice(-LOG_LEN);
  }

  // ── commands ───────────────────────────────────────────────

  /** Applies a host or player command. Returns an error message, or null. */
  handle(peer: Peer, m: ClientMsg): string | null {
    this.lastActive = Date.now();
    const err = peer.role === 'host' ? this.hostCmd(m) : peer.role === 'player' ? this.playerCmd(peer.playerId!, m) : null;
    this.changed();
    return err;
  }

  private hostCmd(m: ClientMsg): string | null {
    switch (m.t) {
      case 'updateTeam': {
        if (this.phase !== 'lobby') return 'Game already started';
        const t = this.teams.get(m.id);
        if (!t) return 'No such team';
        if (m.name !== undefined) {
          const name = String(m.name).trim().slice(0, 20);
          if (!name) return 'Team needs a name';
          if (this.nameTaken(name, t)) return 'Team name taken';
          t.name = name;
        }
        if (m.color !== undefined) {
          if (!PALETTE.some(([, hex]) => hex === m.color)) return 'Unknown colour';
          if ([...this.teams.values()].some((o) => o !== t && o.color === m.color)) return 'Colour taken';
          t.color = m.color;
        }
        return null;
      }
      case 'removeTeam': {
        if (this.phase !== 'lobby') return 'Game already started';
        const t = this.teams.get(m.id);
        if (!t) return 'No such team';
        this.log('host', `Host removed ${t.name}`);
        this.disband(t.id);
        return null;
      }
      case 'settings': {
        const points = m.settings?.points ?? this.settings.points;
        const ok = Array.isArray(points) && points.length === 3 && points.every((x) => Number.isInteger(x) && x >= 0 && x <= MAX_PLACE_POINTS);
        if (!ok) return `Points must be 0–${MAX_PLACE_POINTS}`;
        const rounds = m.settings?.rounds ?? this.settings.rounds;
        if (!Number.isInteger(rounds) || rounds < 1 || rounds > MAX_ROUNDS) return `Rounds must be 1–${MAX_ROUNDS}`;
        if (rounds !== this.settings.rounds && this.phase !== 'lobby') return 'Game already started';
        this.settings = { points: [points[0], points[1], points[2]], rounds };
        return null;
      }
      case 'start':
        if (this.phase !== 'lobby') return 'Game already started';
        if (!this.teams.size) return 'No teams yet';
        if (!this.allTeamsReady()) return 'Not all teams are ready';
        this.phase = 'playing';
        this.round = null;
        this.rounds = 0;
        for (const t of this.teams.values()) t.score = 0;
        this.lastGame = {};
        this.asked.clear();
        this.board = this.newBoard();
        this.log('game', 'Game started');
        return null;
      case 'play':
        // Dev only: any mini game on demand, while captains plan a move or once the board is over.
        if (this.phase !== 'playing') return 'Game not running';
        if (!this.dev) return 'Dev rooms only';
        if (this.round && (!this.round.result || this.round.board)) return 'Round still running';
        if (this.board && !['move', 'over'].includes(this.board.phase)) return 'Wait for the move phase';
        if (!isGameId(m.game)) return 'Unknown game';
        if (!this.canPlay(m.game)) return 'Add questions first';
        return this.startRound(m.game, false);
      case 'skip':
        if (!this.board || this.board.phase === 'over') return 'Nothing to skip';
        if (this.round && !this.round.board) {
          if (!this.round.result) return 'Round still running';
          this.round = null; // a dev round's results: skip those too
        }
        this.board.skip(Date.now());
        return null;
      case 'stop':
        if (!this.round || this.round.result) return 'No round running';
        this.log('game', `${GAMES[this.round.game].name} stopped`);
        this.round = null;
        return null;
      case 'end':
        if (this.phase !== 'playing') return 'Game not running';
        this.phase = 'lobby';
        this.round = null;
        this.board = null;
        for (const p of this.players.values()) p.ready = false;
        // Teams whose players all left mid-game go now, as they would have in the lobby.
        for (const t of [...this.teams.values()]) if (!t.captainId) this.teams.delete(t.id);
        this.log('game', 'Back to the lobby');
        return null;
      default:
        return null;
    }
  }

  private playerCmd(pid: string, m: ClientMsg): string | null {
    const p = this.players.get(pid);
    if (!p) return 'Unknown player';
    const team = this.teams.get(p.teamId)!;
    const captain = team.captainId === p.id;
    switch (m.t) {
      case 'readyUp':
        if (this.phase !== 'lobby') return 'Game already started';
        p.ready = !p.ready;
        this.log('team', `${p.name} is ${p.ready ? 'ready' : 'not ready'}`);
        return null;
      case 'leaveTeam':
        if (this.phase !== 'lobby') return 'Game already started';
        this.removePlayer(p);
        return null;
      case 'kick': {
        if (!captain) return 'Only the captain can remove players';
        if (this.phase !== 'lobby') return 'Game already started';
        const target = this.players.get(m.playerId);
        if (!target || target.teamId !== team.id || target === p) return 'Not on your team';
        this.removePlayer(target);
        return null;
      }
      case 'disband':
        if (!captain) return 'Only the captain can disband';
        if (this.phase !== 'lobby') return 'Game already started';
        this.log('team', `${p.name} disbanded ${team.name}`);
        this.disband(team.id);
        return null;
      case 'board':
        if (!this.board || (this.round && !this.round.result)) return null;
        if (!captain) return 'Only the captain can do that';
        return this.board.input(team.id, m.move, Date.now());
      case 'input': {
        const r = this.round;
        const now = Date.now();
        if (!r || r.result || now < r.startsAt) return null; // late or early taps are just dropped
        const err = r.play.input(this.entrant(p), m.data, now);
        this.settle();
        return err;
      }
      default:
        return null;
    }
  }

  // ── rounds ─────────────────────────────────────────────────

  private entrant(p: Player): Entrant {
    return { id: p.id, name: p.name, teamId: p.teamId, online: p.online > 0 || p.bot };
  }

  /** Starts a round of this game for every team with players. */
  private startRound(game: GameId, board: boolean): string | null {
    const playing = [...this.teams.values()].filter((t) => [...this.players.values()].some((p) => p.teamId === t.id));
    if (!playing.length) return 'No players';
    const order = playing.map((t) => t.id);
    for (let i = order.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    const ids = new Set(order);
    const startsAt = Date.now() + COUNTDOWN_MS;
    const play = FACTORIES[game]({
      teams: order,
      players: () => [...this.players.values()].filter((p) => ids.has(p.teamId)).map((p) => this.entrant(p)),
      startsAt,
      rng: randomInt,
      questions: (n) => this.drawQuestions(n),
    }) as MiniGame;
    this.round = { game, n: ++this.rounds, startsAt, teams: order, play, result: null, doneAt: null, board };
    this.log('game', `${GAMES[game].name} started`);
    return null;
  }

  /** Trivia games need enough questions in the shared list. */
  private canPlay(game: GameId) {
    const trivia = GAMES[game].trivia;
    return !trivia || this.questionList().length >= trivia.minQuestions;
  }

  /** Up to `n` questions from the shared list in random order, ones not asked this match first. */
  private drawQuestions(n: number): Question[] {
    const shuffle = (xs: Question[]) => {
      for (let i = xs.length - 1; i > 0; i--) {
        const j = randomInt(i + 1);
        [xs[i], xs[j]] = [xs[j], xs[i]];
      }
      return xs;
    };
    const list = this.questionList();
    const picked = [...shuffle(list.filter((q) => !this.asked.has(q.id))), ...shuffle(list.filter((q) => this.asked.has(q.id)))].slice(0, n);
    for (const q of picked) this.asked.add(q.id);
    return picked.map((q) => ({ ...q, answers: [...q.answers] }));
  }

  private newBoard(): Board {
    const teamIds = [...this.teams.keys()];
    return new Board(
      teamIds,
      this.settings.rounds,
      {
        rng: randomInt,
        points: (id, delta) => {
          const t = this.teams.get(id);
          if (t) t.score = Math.max(0, t.score + delta);
        },
        score: (id) => this.teams.get(id)?.score ?? 0,
        teamName: (id) => this.teams.get(id)?.name ?? 'A team',
        log: (text) => this.log('game', text),
        startGame: (kind) => {
          const pool = GAME_IDS.filter((g) => GAMES[g].kind === kind && this.canPlay(g));
          const fresh = pool.filter((g) => g !== this.lastGame[kind]);
          const choice = (fresh.length ? fresh : pool)[randomInt((fresh.length ? fresh : pool).length || 1)];
          if (!choice) return false;
          this.lastGame[kind] = choice;
          return this.startRound(choice, true) === null;
        },
        gameStatus: () => (this.round?.board ? { doneAt: this.round.doneAt } : null),
        clearGame: () => {
          if (this.round?.board) this.round = null;
        },
      },
      Date.now(),
    );
  }

  /** Runs the board's and the round's timers; called every 100ms. */
  tick(now: number) {
    const dt = this.lastTick ? now - this.lastTick : 0;
    this.lastTick = now;
    let changed = false;
    const r = this.round;
    if (r && !r.board) {
      // A dev-picked round holds the board, then clears itself once its results have been up a while.
      this.board?.shift(dt);
      if (r.doneAt !== null && now >= r.doneAt + EXTRA_RESULTS_MS) {
        this.round = null;
        changed = true;
      }
    } else if (this.board) {
      if (this.dev) for (const t of this.teams.values()) if (t.captainId && this.players.get(t.captainId)?.bot) changed = this.board.bot(t.id, now) || changed;
      changed = this.board.tick(now) || changed;
    }
    const live = this.round;
    if (live && !live.result && now >= live.startsAt) {
      changed = live.play.tick(now) || changed;
      if (this.dev) changed = this.runBots(live.play, now) || changed;
      this.settle();
    }
    if (changed) this.changed();
  }

  /** Dev rooms: every bot makes whatever move its game's `bot()` suggests. */
  private runBots(play: MiniGame, now: number): boolean {
    let moved = false;
    for (const p of this.players.values()) {
      if (!p.bot) continue;
      const e = this.entrant(p);
      const move = play.bot(e, now);
      if (move === null || move === undefined) continue;
      play.input(e, move, now);
      moved = true;
    }
    return moved;
  }

  /** A started match for one tester: their team plus two bot teams, every round open to play. */
  devSetup(): Player {
    const me = this.newTeam('You', 'Testers') as Player;
    for (const [name, size] of [['Bots', 2], ['Droids', 1]] as const) {
      const first = this.newTeam(`${name} 1`, name) as Player;
      const team = first.teamId;
      first.bot = true;
      for (let i = 2; i <= size; i++) (this.join(`${name} ${i}`, team) as Player).bot = true;
    }
    for (const p of this.players.values()) p.ready = true;
    this.handle({ role: 'host', playerId: null, send: () => {} }, { t: 'start' });
    return me;
  }

  /** Scores the round once its game reports a result. */
  private settle() {
    const r = this.round;
    const result = r && !r.result ? r.play.result() : null;
    if (!r || !result) return;
    r.result = score(normalise(result, r.teams), this.settings.points);
    r.doneAt = Date.now();
    for (const pl of r.result) {
      const t = this.teams.get(pl.teamId);
      if (t) t.score += pl.points;
    }
    const top = r.result.filter((pl) => pl.points > 0).map((pl) => `${ordinal(pl.place)} ${this.teams.get(pl.teamId)?.name} +${pl.points}`);
    this.log('game', `${GAMES[r.game].name}: ${top.join(', ') || 'no points'}`);
    this.changed();
  }

  // ── teams ──────────────────────────────────────────────────

  /** Joins a team from its QR. Works mid-game too, so a dropped phone or late arrival can get back in. */
  join(name: string, teamId: string): Player | string {
    const clean = String(name ?? '').trim().slice(0, 16);
    if (!clean) return 'Enter your name';
    const team = this.teams.get(teamId);
    if (!team) return 'Team not found';
    const p: Player = { id: shortId(), token: crypto.randomUUID(), name: clean, teamId, online: 0, photo: null, photoVer: 0, ready: false, bot: false };
    this.players.set(p.id, p);
    this.log('team', `${clean} joined ${team.name}`);
    this.fixCaptains();
    this.changed();
    return p;
  }

  /** Creates a team from the room QR; its founder joins it first and so becomes captain. */
  newTeam(name: string, teamName: string): Player | string {
    if (this.phase !== 'lobby') return 'Game already started';
    if (!String(name ?? '').trim()) return 'Enter your name';
    const tname = String(teamName ?? '').trim().slice(0, 20);
    if (!tname) return 'Enter a team name';
    if (this.nameTaken(tname)) return 'Team name taken';
    if (this.teams.size >= MAX_TEAMS) return `Max ${MAX_TEAMS} teams`;
    const used = new Set([...this.teams.values()].map((t) => t.color));
    const [, color] = PALETTE.find(([, hex]) => !used.has(hex))!;
    const team: Team = { id: shortId(), name: tname, color, captainId: null, score: 0, photo: null, photoVer: 0 };
    this.teams.set(team.id, team);
    this.log('team', `${tname} created`);
    return this.join(name, team.id);
  }

  private nameTaken(name: string, except?: Team) {
    return [...this.teams.values()].some((t) => t !== except && t.name.toLowerCase() === name.toLowerCase());
  }

  /**
   * Takes a player out of the room: their phone drops back to the join screen and captaincy passes on.
   * A team left empty in the lobby is deleted.
   */
  private removePlayer(p: Player) {
    this.log('team', `${p.name} left ${this.teams.get(p.teamId)?.name ?? 'their team'}`);
    this.players.delete(p.id);
    for (const peer of this.peers) {
      if (peer.playerId === p.id) {
        peer.role = 'screen';
        peer.playerId = null;
      }
    }
    this.fixCaptains();
    if (this.phase === 'lobby' && !this.teams.get(p.teamId)?.captainId) this.teams.delete(p.teamId);
  }

  private disband(teamId: string) {
    for (const p of [...this.players.values()]) if (p.teamId === teamId) this.removePlayer(p);
    this.teams.delete(teamId);
  }

  /** Gives every team with members a captain who is on it, preferring whoever joined first. */
  private fixCaptains() {
    for (const t of this.teams.values()) {
      if (t.captainId && this.players.get(t.captainId)?.teamId === t.id) continue;
      t.captainId = [...this.players.values()].find((p) => p.teamId === t.id)?.id ?? null;
    }
  }

  /** Every team has members and all of them have readied up. */
  private allTeamsReady() {
    const members = [...this.players.values()];
    return [...this.teams.values()].every((t) => {
      const mine = members.filter((p) => p.teamId === t.id);
      return mine.length > 0 && mine.every((p) => p.ready);
    });
  }

  // ── photos ─────────────────────────────────────────────────

  /** Stores a photo uploaded from a phone: the player's own, or their team's if they are captain. */
  setPhoto(token: string, kind: 'team' | 'player', jpeg: Uint8Array): string | null {
    const p = this.playerByToken(token);
    if (!p) return 'Unknown player';
    if (jpeg.length < 3 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) return 'Not a JPEG';
    const owner = kind === 'team' ? this.teams.get(p.teamId)! : p;
    if (kind === 'team' && (owner as Team).captainId !== p.id) return 'Only the captain can set the team photo';
    owner.photo = jpeg;
    owner.photoVer++;
    this.lastActive = Date.now();
    this.changed();
    return null;
  }

  photo(kind: 'team' | 'player', id: string): Uint8Array | null {
    return (kind === 'team' ? this.teams.get(id) : this.players.get(id))?.photo ?? null;
  }
}
