import { useState } from 'preact/hooks';
import { GAME_IDS, GAMES } from '../../shared/games/index.ts';
import { PALETTE } from '../../shared/palette.ts';
import type { HostView, LogEvent, TeamInfo } from '../../shared/protocol.ts';
import { ordinal } from '../../shared/scoring.ts';
import { isLocal, store, useRoom, type Send } from '../net.ts';
import { BoardBig } from '../board/Board.tsx';
import { RoundBig } from '../round.tsx';
import { Planner } from './Plan.tsx';
import { Play } from './Play.tsx';
import { Field, Loading, Members, Offline, QR, ReadyBadge, Scoreboard, TeamMark, Toast, allTeamsReady, cls, joinLink } from '../ui.tsx';

const KEY = 'party:host';

const EVENT_ICON: Record<LogEvent['kind'], string> = {
  team: '👋',
  host: '🛠️',
  game: '🏁',
};

export function Host() {
  const [planning, setPlanning] = useState(false);
  const { view, status, toast, send } = useRoom(
    () => {
      try {
        const { code, hostToken } = JSON.parse(store.get(KEY) ?? '');
        return { t: 'host', code, hostToken };
      } catch {
        return { t: 'create' };
      }
    },
    (m, send) => {
      if (m.t === 'created') store.set(KEY, JSON.stringify({ code: m.code, hostToken: m.hostToken }));
      else if (m.t === 'error' && m.code === 'room') {
        store.del(KEY);
        send({ t: 'create' });
      }
    },
  );

  if (!view || view.role !== 'host') return <Loading />;
  // Dev rooms: the tester's own phone sits beside the host page.
  const tester = view.dev ? store.get(`party:player:${view.code}`) : null;
  const page = (
    <div class={cls('page host', view.phase === 'playing' && 'wide')}>
      <Offline status={status} />
      <header class="bar">
        <span class="room">
          Room {view.code}
          {view.dev && <span class="dev-tag">DEV</span>}
        </span>
        <span class="row">
          <button class={cls('ghost small', planning && 'on')} onClick={() => setPlanning(!planning)}>
            ❓ {view.questions}
          </button>
          {view.dev && (
            <a class="button ghost small" href="/dev">
              New test
            </a>
          )}
          {/* An in-page /dev match has no server for another screen to reach. */}
          {!isLocal() && (
            <a class="button ghost small" href={`/screen?room=${view.code}`} target="_blank">
              Main screen ↗
            </a>
          )}
        </span>
      </header>
      {planning ? <Planner onDone={() => setPlanning(false)} /> : view.phase === 'lobby' ? <Lobby v={view} send={send} /> : <Running v={view} send={send} />}
      <Toast msg={toast} />
    </div>
  );
  if (!tester) return page;
  return (
    <div class="dev-layout">
      {page}
      <div class="dev-phone">
        <Play code={view.code} />
      </div>
    </div>
  );
}

/** Room QR: scanning it creates a new team. Team QRs live on captains' phones and the main screen. */
function NewTeamCard({ v }: { v: HostView }) {
  return (
    <section class="card join-card">
      <QR url={joinLink(v)} size={140} />
      <div>
        <h2>New team</h2>
        <div class="code">{v.code}</div>
        <div class="muted small">{v.joinUrl.replace(/^https?:\/\//, '')}</div>
      </div>
    </section>
  );
}

function TeamSub({ v, team }: { v: HostView; team: TeamInfo }) {
  return (
    <div class="team-sub">
      <span class="members small">
        <Members v={v} team={team} />
      </span>
      <ReadyBadge v={v} team={team} />
    </div>
  );
}

function Lobby({ v, send }: { v: HostView; send: Send }) {
  const used = new Set(v.teams.map((t) => t.color));
  const nextColor = (current: string) => {
    const i = PALETTE.findIndex(([, hex]) => hex === current);
    for (let k = 1; k < PALETTE.length; k++) {
      const hex = PALETTE[(i + k) % PALETTE.length][1];
      if (!used.has(hex)) return hex;
    }
    return current;
  };

  return (
    <>
      <NewTeamCard v={v} />
      <SettingsCard v={v} send={send} />
      <section class="card">
        <h2>Teams</h2>
        {v.teams.length === 0 && <div class="muted">No teams yet</div>}
        <div class="team-rows">
          {v.teams.map((t) => (
            <div class="team-row" key={t.id}>
              <button class="swatch" style={{ background: t.color }} aria-label="Colour" onClick={() => send({ t: 'updateTeam', id: t.id, color: nextColor(t.color) })}>
                {t.photo && <TeamMark team={t} size={34} />}
              </button>
              <Field class="grow" value={t.name} onCommit={(x) => send({ t: 'updateTeam', id: t.id, name: x })} />
              <button class="icon" aria-label="Remove team" onClick={() => confirm(`Remove ${t.name} and its players?`) && send({ t: 'removeTeam', id: t.id })}>
                ×
              </button>
              <TeamSub v={v} team={t} />
            </div>
          ))}
        </div>
      </section>
      <EventLog v={v} />
      <button class="primary big" disabled={!allTeamsReady(v)} onClick={() => send({ t: 'start' })}>
        Start game
      </button>
    </>
  );
}

/** Mini game points for 1st, 2nd and 3rd (they apply to rounds that finish afterwards), and board rounds before the start. */
function SettingsCard({ v, send }: { v: HostView; send: Send }) {
  const set = (i: number, x: string) => {
    const points = [...v.settings.points] as HostView['settings']['points'];
    points[i] = Number(x);
    send({ t: 'settings', settings: { points } });
  };
  return (
    <section class="card">
      <h2>Settings</h2>
      <div class="points">
        {v.settings.points.map((p, i) => (
          <label key={i}>
            {ordinal(i + 1)}
            <Field value={String(p)} inputMode="numeric" onCommit={(x) => set(i, x)} />
          </label>
        ))}
        {v.phase === 'lobby' && (
          <label>
            Rounds
            <Field value={String(v.settings.rounds)} inputMode="numeric" onCommit={(x) => send({ t: 'settings', settings: { rounds: Number(x) } })} />
          </label>
        )}
      </div>
    </section>
  );
}

function GamePicker({ v, send }: { v: HostView; send: Send }) {
  return (
    <section class="card">
      <h2>Next game</h2>
      <div class="game-picker">
        {GAME_IDS.map((id) => (
          <button key={id} class="game-btn" disabled={(GAMES[id].trivia?.minQuestions ?? 0) > v.questions} onClick={() => send({ t: 'play', game: id })}>
            <span class="row spread game-top">
              <span class="game-icon">{GAMES[id].icon}</span>
              <span class="game-kind">{GAMES[id].kind === 'trial' ? 'Trial' : 'Versus'}</span>
            </span>
            <b>{GAMES[id].name}</b>
            <span class="muted small">{GAMES[id].blurb}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Running({ v, send }: { v: HostView; send: Send }) {
  const running = v.round && !v.round.result;
  const board = v.board;
  // Dev: any mini game on demand while captains plan, or once the board is done.
  const picker = v.dev && !v.round && (!board || board.phase === 'move' || board.phase === 'over');
  return (
    <>
      {v.round ? <RoundBig v={v} r={v.round} /> : board ? <BoardBig v={v} board={board} /> : <Scoreboard v={v} big />}
      <div class="row">
        {running && (
          <button class="danger grow" onClick={() => confirm('Stop this round? Nobody scores.') && send({ t: 'stop' })}>
            Stop round
          </button>
        )}
        {board && board.phase !== 'over' && !running && (
          <button class="ghost grow" onClick={() => send({ t: 'skip' })}>
            Skip ⏭
          </button>
        )}
      </div>
      {picker && <GamePicker v={v} send={send} />}
      <SettingsCard v={v} send={send} />
      <EventLog v={v} />
      <button class="danger" onClick={() => confirm('End the game?') && send({ t: 'end' })}>
        End game
      </button>
    </>
  );
}

/** Everything players have done, newest first. Only the host sees this. */
function EventLog({ v }: { v: HostView }) {
  const time = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour12: false });
  return (
    <section class="card">
      <h2>Log</h2>
      <ol class="event-log plain">
        {[...v.events].reverse().map((e) => (
          <li key={e.id} class={`ev-${e.kind}`}>
            <span class="ev-time">{time(e.at)}</span>
            <span class="ev-icon">{EVENT_ICON[e.kind]}</span>
            <span class="ev-text">{e.text}</span>
          </li>
        ))}
        {!v.events.length && <li class="muted">Nothing yet</li>}
      </ol>
    </section>
  );
}
