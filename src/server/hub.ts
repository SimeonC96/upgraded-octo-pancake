import { Room, type Peer, type PhotoUrl } from './room.ts';
import type { ClientMsg } from '../shared/protocol.ts';

const ROOM_TTL_MS = 12 * 60 * 60_000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** One connection and the room it's bound to. */
export interface Client extends Peer {
  room: Room | null;
}

/** Every room, and the messages that pick one: creating, hosting, watching, joining. */
export class Hub {
  readonly rooms = new Map<string, Room>();
  private joinUrl: string;
  private dev: boolean;
  private photoUrl: PhotoUrl | undefined;

  /** The Node server feeds this WebSocket messages; /dev runs one inside the page (src/client/local.ts). */
  constructor(joinUrl: string, dev = false, photoUrl?: PhotoUrl) {
    this.joinUrl = joinUrl;
    this.dev = dev;
    this.photoUrl = photoUrl;
  }

  /** Bots only in rooms that ask for them (`/dev`, test scripts), never in a host's real game. */
  private createRoom(dev = false): Room {
    let code: string;
    do {
      code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    } while (this.rooms.has(code));
    const room = new Room(code, this.joinUrl, this.dev && dev, this.photoUrl);
    this.rooms.set(code, room);
    return room;
  }

  tick(now: number) {
    for (const room of this.rooms.values()) {
      try {
        room.tick(now);
      } catch (e) {
        console.error(`room ${room.code} tick failed`, e);
      }
    }
  }

  roomFor(code: unknown) {
    return this.rooms.get(String(code ?? '').toUpperCase());
  }

  /** Forgets rooms nobody has touched for half a day. */
  sweep(now: number) {
    for (const [code, room] of this.rooms) if (!room.peers.size && now - room.lastActive > ROOM_TTL_MS) this.rooms.delete(code);
  }

  disconnect(c: Client) {
    c.room?.detach(c);
  }

  private bind(c: Client, room: Room, role: Peer['role'], playerId: string | null = null) {
    c.room?.detach(c);
    c.room = room;
    c.role = role;
    c.playerId = playerId;
    room.attach(c);
  }

  handle(c: Client, m: ClientMsg) {
    const fail = (msg: string, code?: 'room' | 'token') => c.send({ t: 'error', msg, code });
    switch (m.t) {
      case 'create': {
        const room = this.createRoom(m.dev === true);
        c.send({ t: 'created', code: room.code, hostToken: room.hostToken });
        return this.bind(c, room, 'host');
      }
      case 'devStart': {
        if (!this.dev) return fail('Dev mode is off');
        const room = this.createRoom(true);
        const me = room.devSetup();
        c.send({ t: 'devStarted', code: room.code, hostToken: room.hostToken, token: me.token });
        return;
      }
      case 'host': {
        const room = this.roomFor(m.code);
        if (!room || room.hostToken !== m.hostToken) return fail('Room not found', 'room');
        return this.bind(c, room, 'host');
      }
      case 'watch': {
        const room = this.roomFor(m.code);
        if (!room) return fail('Room not found', 'room');
        return this.bind(c, room, 'screen');
      }
      case 'resume': {
        const room = this.roomFor(m.code);
        if (!room) return fail('Room not found', 'room');
        const p = room.playerByToken(String(m.token));
        if (!p) return fail('Player not found', 'token');
        return this.bind(c, room, 'player', p.id);
      }
      case 'join':
      case 'newTeam': {
        const room = this.roomFor(m.code);
        if (!room) return fail('Room not found', 'room');
        const p = m.t === 'join' ? room.join(m.name, m.teamId) : room.newTeam(m.name, m.teamName);
        if (typeof p === 'string') return fail(p);
        c.send({ t: 'joined', token: p.token });
        return this.bind(c, room, 'player', p.id);
      }
      default: {
        if (!c.room) return;
        try {
          const err = c.room.handle(c, m);
          if (err) fail(err);
        } catch (e) {
          console.error(`room ${c.room.code} command ${m.t} failed`, e);
          fail('Something went wrong');
        }
      }
    }
  }
}
