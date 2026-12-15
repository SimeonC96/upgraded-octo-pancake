import type { BoardMove, BoardView } from './board/rules.ts';
import type { GameId, GameViews } from './games/index.ts';
import type { Question } from './trivia.ts';
import type { PlacePoints, Placing } from './scoring.ts';

export type { GameId, PlacePoints, Placing };

/** `lobby` while teams form; `playing` once the host starts: the board, with mini games between moves. */
export type Phase = 'lobby' | 'playing';

export interface Settings {
  /** Points a mini game awards for 1st, 2nd and 3rd. */
  points: PlacePoints;
  /** Board rounds in a match. */
  rounds: number;
}

export interface TeamInfo {
  id: string;
  name: string;
  color: string;
  captainId: string | null;
  /** Points from every mini game this match. */
  score: number;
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

interface RoundBase {
  /** Counts rounds this match, so screens can tell a new round of the same game. */
  n: number;
  /** Controls open at this server time; before it, screens count down. */
  startsAt: number;
  /** Places and points once the game is over; null while it runs. */
  result: Placing[] | null;
}

/** The mini game being played, or just finished. */
export type RoundView = {
  [K in GameId]: RoundBase & { game: K; state: GameViews[K]['state']; mine: GameViews[K]['mine'] | null };
}[GameId];

export interface CommonView {
  code: string;
  phase: Phase;
  settings: Settings;
  round: RoundView | null;
  /** The board while playing. */
  board: BoardView | null;
  /** A /dev room: bot teams play every round alongside the tester. */
  dev: boolean;
  /** Where phones reach the server, e.g. http://192.168.0.10:4323. */
  joinUrl: string;
  teams: TeamInfo[];
  players: PlayerInfo[];
}

export interface HostView extends CommonView {
  role: 'host';
  /** How many questions the shared list has (trivia games need some). */
  questions: number;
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
  /** `dev` (test scripts, DEV=1 servers only): a room whose bots play rounds. */
  | { t: 'create'; dev?: boolean }
  /** DEV=1 only: a started match with the tester's team and two bot teams. */
  | { t: 'devStart' }
  | { t: 'host'; code: string; hostToken: string }
  | { t: 'watch'; code: string }
  | { t: 'resume'; code: string; token: string }
  /** From a team's QR. */
  | { t: 'join'; code: string; name: string; teamId: string }
  /** From the room QR: creates a team with this player as captain. */
  | { t: 'newTeam'; code: string; name: string; teamName: string }
  // planning: the question list everybody shares, edited from the host page or /plan
  /** Sends the list now and after every change. */
  | { t: 'plan' }
  /** Replaces the whole list. */
  | { t: 'setQuestions'; questions: Question[] }
  // host
  | { t: 'updateTeam'; id: string; name?: string; color?: string }
  | { t: 'removeTeam'; id: string }
  | { t: 'settings'; settings: Partial<Settings> }
  | { t: 'start' }
  | { t: 'end' }
  /** Starts a round of this mini game. */
  | { t: 'play'; game: GameId }
  /** Abandons the running round; nobody scores. */
  | { t: 'stop' }
  /** Ends the board's current phase now. */
  | { t: 'skip' }
  // players
  | { t: 'readyUp' }
  | { t: 'leaveTeam' }
  | { t: 'kick'; playerId: string }
  | { t: 'disband' }
  /** A move in the running mini game; its shape belongs to the game. */
  | { t: 'input'; data: unknown }
  /** A captain's move on the board. */
  | { t: 'board'; move: BoardMove };

export type ServerMsg =
  /** Sent on connect: the client build the server is serving, so stale pages reload. */
  | { t: 'build'; id: string }
  | { t: 'created'; code: string; hostToken: string }
  | { t: 'devStarted'; code: string; hostToken: string; token: string }
  | { t: 'joined'; token: string }
  | { t: 'state'; now: number; view: View }
  /** To planners: the shared question list. */
  | { t: 'questions'; questions: Question[] }
  /** `room`: the room is gone; `token`: this phone's player is gone. */
  | { t: 'error'; msg: string; code?: 'room' | 'token' };
