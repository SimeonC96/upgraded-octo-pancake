import { PALETTE } from '../shared/palette.ts';
import type { ClientMsg, CommonView, LogEvent, Phase, ServerMsg, View } from '../shared/protocol.ts';

const MAX_TEAMS = PALETTE.length;
const LOG_LEN = 200;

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
  photo: Uint8Array | null;
  photoVer: number;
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
}

export class Room {
  readonly code: string;
  readonly hostToken = crypto.randomUUID();
  readonly joinUrl: string;
  phase: Phase = 'lobby';
  teams = new Map<string, Team>();
  players = new Map<string, Player>();
  peers = new Set<Peer>();
  /** Everything that happens, for the host's log. Players never see this. */
  events: LogEvent[] = [];
  lastActive = Date.now();
  private eventSeq = 0;
  private dirty = false;

  constructor(code: string, joinUrl: string) {
    this.code = code;
    this.joinUrl = joinUrl;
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
    if (peer.role === 'host') return { ...common, role: 'host', events: this.events };
    if (peer.role === 'screen') return { ...common, role: 'screen' };
    return { ...common, role: 'player', me: peer.playerId! };
  }

  private common(): CommonView {
    const url = (kind: 'team' | 'player', id: string, ver: number) => `/photo/${this.code}/${kind}/${id}?v=${ver}`;
    return {
      code: this.code,
      phase: this.phase,
      joinUrl: this.joinUrl,
      teams: [...this.teams.values()].map((t) => ({
        id: t.id,
        name: t.name,
        color: t.color,
        captainId: t.captainId,
        photo: t.photo ? url('team', t.id, t.photoVer) : null,
      })),
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        teamId: p.teamId,
        online: p.online > 0,
        photo: p.photo ? url('player', p.id, p.photoVer) : null,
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
      case 'start':
        if (this.phase !== 'lobby') return 'Game already started';
        if (!this.teams.size) return 'No teams yet';
        if (!this.allTeamsReady()) return 'Not all teams are ready';
        this.phase = 'playing';
        this.log('game', 'Game started');
        return null;
      case 'end':
        if (this.phase !== 'playing') return 'Game not running';
        this.phase = 'lobby';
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
      default:
        return null;
    }
  }

  // ── teams ──────────────────────────────────────────────────

  /** Joins a team from its QR. Works mid-game too, so a dropped phone or late arrival can get back in. */
  join(name: string, teamId: string): Player | string {
    const clean = String(name ?? '').trim().slice(0, 16);
    if (!clean) return 'Enter your name';
    const team = this.teams.get(teamId);
    if (!team) return 'Team not found';
    const p: Player = { id: shortId(), token: crypto.randomUUID(), name: clean, teamId, online: 0, photo: null, photoVer: 0, ready: false };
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
    const team: Team = { id: shortId(), name: tname, color, captainId: null, photo: null, photoVer: 0 };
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
