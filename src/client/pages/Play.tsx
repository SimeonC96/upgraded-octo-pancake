import { useRef, useState } from 'preact/hooks';
import type { PlayerView, TeamInfo, View } from '../../shared/protocol.ts';
import { store, uploadPhoto, useRoom, type Send } from '../net.ts';
import { BoardPad } from '../board/Board.tsx';
import { RoundPad } from '../round.tsx';
import { Loading, Offline, PlayerMark, QR, Scoreboard, TeamMark, Toast, allTeamsReady, cls, joinLink, teamReady } from '../ui.tsx';

type OnPhoto = (kind: 'team' | 'player', file: File) => void;

export function Play({ code, team }: { code: string; team?: string }) {
  const key = `party:player:${code}`;
  const [gone, setGone] = useState(false);
  const [teamParam, setTeamParam] = useState(team);
  const wasPlayer = useRef(false);
  const { view, status, toast, send, notify } = useRoom(
    () => {
      const token = store.get(key);
      return token ? { t: 'resume', code, token } : { t: 'watch', code };
    },
    (m, send) => {
      if (m.t === 'joined') store.set(key, m.token);
      else if (m.t === 'state') {
        // Left, removed or disbanded: forget this player and the team link that brought them here.
        if (m.view.role === 'player') wasPlayer.current = true;
        else if (wasPlayer.current) {
          wasPlayer.current = false;
          store.del(key);
          setTeamParam(undefined);
          history.replaceState(null, '', `/play?room=${code}`);
        }
      } else if (m.t === 'error' && m.code === 'token') {
        store.del(key);
        send({ t: 'watch', code });
      } else if (m.t === 'error' && m.code === 'room') setGone(true);
    },
  );

  if (gone) return <Loading text={`Room ${code} not found`} />;
  if (!view) return <Loading />;
  return (
    <div class="page play">
      <Offline status={status} />
      {view.role === 'player' ? (
        <Player
          v={view}
          send={send}
          onPhoto={(kind, file) => uploadPhoto(code, store.get(key) ?? '', kind, file).catch((e: Error) => notify(e.message))}
        />
      ) : (
        <JoinForm v={view} code={code} team={teamParam} send={send} />
      )}
      <Toast msg={toast} />
    </div>
  );
}

/** Room QR: create a team and captain it. Team QR: join that team. */
function JoinForm({ v, code, team, send }: { v: View; code: string; team?: string; send: Send }) {
  const [name, setName] = useState('');
  const [teamName, setTeamName] = useState('');
  const target = v.teams.find((t) => t.id === team);

  const nameField = (
    <label class="form-label">
      Your name
      <input value={name} maxLength={16} onInput={(e) => setName(e.currentTarget.value)} />
    </label>
  );

  if (target)
    return (
      <form
        class="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          send({ t: 'join', code, name, teamId: target.id });
        }}
      >
        <div class="join-team" style={{ '--c': target.color }}>
          <TeamMark team={target} size={56} />
          <span>{target.name}</span>
        </div>
        {nameField}
        <button class="primary" disabled={!name.trim()}>
          Join
        </button>
      </form>
    );

  if (v.phase !== 'lobby') return <Loading text="Scan your team's QR" />;

  return (
    <form
      class="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        send({ t: 'newTeam', code, name, teamName });
      }}
    >
      <h2>New team</h2>
      {nameField}
      <label class="form-label">
        Team name
        <input value={teamName} maxLength={20} onInput={(e) => setTeamName(e.currentTarget.value)} />
      </label>
      <button class="primary" disabled={!name.trim() || !teamName.trim()}>
        Create team
      </button>
    </form>
  );
}

function Player({ v, send, onPhoto }: { v: PlayerView; send: Send; onPhoto: OnPhoto }) {
  const me = v.players.find((p) => p.id === v.me)!;
  const team = v.teams.find((t) => t.id === me.teamId)!;
  const captain = team.captainId === me.id;
  return (
    <>
      <header class="team-bar" style={{ '--c': team.color }}>
        {captain ? (
          <PhotoPicker size={36} has={!!team.photo} onPick={(f) => onPhoto('team', f)}>
            <TeamMark team={team} size={36} />
          </PhotoPicker>
        ) : (
          <TeamMark team={team} size={36} />
        )}
        <span class="name grow">
          {captain && <span class="captain">★</span>}
          {team.name}
        </span>
        <span class="muted small">{v.code}</span>
      </header>
      {v.phase === 'lobby' ? (
        <>
          <LobbyReady v={v} team={team} send={send} />
          <TeamCard v={v} team={team} send={send} onPhoto={onPhoto} />
        </>
      ) : v.round ? (
        <RoundPad v={v} r={v.round} send={send} />
      ) : v.board ? (
        <BoardPad v={v} board={v.board} send={send} />
      ) : (
        <Scoreboard v={v} />
      )}
    </>
  );
}

function LobbyReady({ v, team, send }: { v: PlayerView; team: TeamInfo; send: Send }) {
  const me = v.players.find((p) => p.id === v.me)!;
  const status = allTeamsReady(v) ? 'Waiting for host' : teamReady(v, team.id) ? 'Waiting for other teams' : null;
  return (
    <div class="stack">
      <button class={cls('primary big', me.ready && 'on')} onClick={() => send({ t: 'readyUp' })}>
        {me.ready ? 'Ready ✓' : 'Ready'}
      </button>
      {status && <div class="muted center-text">{status}</div>}
    </div>
  );
}

/** Lobby only: team members with photos (tap your own to change it); the captain also sees the team's join QR. */
function TeamCard({ v, team, send, onPhoto }: { v: PlayerView; team: TeamInfo; send: Send; onPhoto: OnPhoto }) {
  const captain = team.captainId === v.me;
  return (
    <section class="card">
      <h2>Team</h2>
      {captain && (
        <div class="team-qr">
          <QR url={joinLink(v, team.id)} size={240} />
        </div>
      )}
      <ul class="plain members-list">
        {v.players
          .filter((p) => p.teamId === team.id)
          .map((p) => (
            <li key={p.id} class={p.online ? '' : 'offline'}>
              {p.id === v.me ? (
                <PhotoPicker size={36} has={!!p.photo} color={team.color} onPick={(f) => onPhoto('player', f)}>
                  <PlayerMark p={p} color={team.color} size={36} />
                </PhotoPicker>
              ) : (
                <PlayerMark p={p} color={team.color} size={36} />
              )}
              <span class="grow">
                {p.id === team.captainId && <span class="captain">★</span>}
                {p.name}
                {p.ready && <span class="tick">✓</span>}
              </span>
              {captain && p.id !== v.me && (
                <button class="icon" aria-label={`Remove ${p.name}`} onClick={() => confirm(`Remove ${p.name}?`) && send({ t: 'kick', playerId: p.id })}>
                  ×
                </button>
              )}
            </li>
          ))}
      </ul>
      <div class="row">
        <button class="ghost grow" onClick={() => confirm(`Leave ${team.name}?`) && send({ t: 'leaveTeam' })}>
          Leave team
        </button>
        {captain && (
          <button class="danger grow" onClick={() => confirm(`Disband ${team.name}?`) && send({ t: 'disband' })}>
            Disband team
          </button>
        )}
      </div>
    </section>
  );
}

/** Tappable avatar that opens the camera or photo library. */
function PhotoPicker({ size, has, color, onPick, children }: { size: number; has: boolean; color?: string; onPick: (f: File) => void; children?: any }) {
  return (
    <label class={cls('photo-btn', !has && 'empty')} style={{ width: `${size}px`, height: `${size}px`, ...(color && { '--c': color }) }} aria-label="Photo">
      {has ? children : <CameraIcon size={Math.round(size * 0.5)} />}
      <input
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (file) onPick(file);
        }}
      />
    </label>
  );
}

function CameraIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" stroke-linejoin="round" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}
