/** `lobby` while teams form; `playing` once the host starts the game. */
export type Phase = 'lobby' | 'playing';

export interface TeamInfo {
  id: string;
  name: string;
  color: string;
  captainId: string | null;
  /** Versioned URL of the captain's team photo. */
  photo: string | null;
}

export interface PlayerInfo {
  id: string;
  name: string;
  teamId: string;
  online: boolean;
  /** Versioned URL of the player's own photo. */
  photo: string | null;
  /** Ready to start (lobby only). */
  ready: boolean;
}

export interface LogEvent {
  id: number;
  at: number;
  kind: 'team' | 'host' | 'game';
  text: string;
}

export interface CommonView {
  code: string;
  phase: Phase;
  /** Where phones reach the server, e.g. http://192.168.0.10:4323. */
  joinUrl: string;
  teams: TeamInfo[];
  players: PlayerInfo[];
}

export interface HostView extends CommonView {
  role: 'host';
  /** Everything players have done, for the host's log. */
  events: LogEvent[];
}

/** The main screen, and a phone that hasn't joined a team yet. */
export interface ScreenView extends CommonView {
  role: 'screen';
}

export interface PlayerView extends CommonView {
  role: 'player';
  me: string;
}

export type View = HostView | ScreenView | PlayerView;

export type ClientMsg =
  // connecting
  | { t: 'create' }
  | { t: 'host'; code: string; hostToken: string }
  | { t: 'watch'; code: string }
  | { t: 'resume'; code: string; token: string }
  /** From a team's QR. */
  | { t: 'join'; code: string; name: string; teamId: string }
  /** From the room QR: creates a team with this player as captain. */
  | { t: 'newTeam'; code: string; name: string; teamName: string }
  // host
  | { t: 'updateTeam'; id: string; name?: string; color?: string }
  | { t: 'removeTeam'; id: string }
  | { t: 'start' }
  | { t: 'end' }
  // players
  | { t: 'readyUp' }
  | { t: 'leaveTeam' }
  | { t: 'kick'; playerId: string }
  | { t: 'disband' };

export type ServerMsg =
  /** Sent on connect: the client build the server is serving, so stale pages reload. */
  | { t: 'build'; id: string }
  | { t: 'created'; code: string; hostToken: string }
  | { t: 'joined'; token: string }
  | { t: 'state'; now: number; view: View }
  /** `room`: the room is gone; `token`: this phone's player is gone. */
  | { t: 'error'; msg: string; code?: 'room' | 'token' };
