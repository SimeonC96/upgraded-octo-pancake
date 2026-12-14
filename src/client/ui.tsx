import { useMemo, useState } from 'preact/hooks';
import QRCode from 'qrcode';
import type { CommonView, PlayerInfo, TeamInfo } from '../shared/protocol.ts';
import type { Status } from './net.ts';

export const cls = (...xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join(' ');

/** Team photo if the captain set one, otherwise a disc in the team colour. */
export function TeamMark({ team, size = 24 }: { team: TeamInfo; size?: number }) {
  const s = `${size}px`;
  return team.photo ? (
    <img class="team-photo" src={team.photo} alt="" style={{ width: s, height: s, '--c': team.color }} />
  ) : (
    <span class="dot" style={{ background: team.color, width: s, height: s }} />
  );
}

/** The room QR (creates a team), or with `teamId` that team's QR (joins it). */
export const joinLink = (v: CommonView, teamId?: string) => `${v.joinUrl}/play?room=${v.code}${teamId ? `&team=${teamId}` : ''}`;

/** Player's own photo if set, otherwise their initial on the team colour. */
export function PlayerMark({ p, color, size = 28 }: { p: PlayerInfo; color: string; size?: number }) {
  const s = `${size}px`;
  return p.photo ? (
    <img class="player-photo" src={p.photo} alt="" style={{ width: s, height: s, '--c': color }} />
  ) : (
    <span class="player-initial" style={{ width: s, height: s, background: color, fontSize: `${Math.round(size * 0.45)}px` }}>
      {p.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Members with their photos, captain starred. */
export function Members({ v, team, size = 22 }: { v: CommonView; team: TeamInfo; size?: number }) {
  return (
    <>
      {v.players
        .filter((p) => p.teamId === team.id)
        .map((p) => (
          <span key={p.id} class={cls('member', !p.online && 'offline')}>
            <PlayerMark p={p} color={team.color} size={size} />
            {p.id === team.captainId && <span class="captain">★</span>}
            {p.name}
            {v.phase === 'lobby' && p.ready && <span class="tick">✓</span>}
          </span>
        ))}
    </>
  );
}

/** A team is ready once it has members and all of them have readied up. */
export function teamReady(v: CommonView, teamId: string) {
  const members = v.players.filter((p) => p.teamId === teamId);
  return members.length > 0 && members.every((p) => p.ready);
}

export const allTeamsReady = (v: CommonView) => v.teams.length > 0 && v.teams.every((t) => teamReady(v, t.id));

/** Lobby only: "Ready" once the whole team is, otherwise how many have readied up. */
export function ReadyBadge({ v, team }: { v: CommonView; team: TeamInfo }) {
  if (v.phase !== 'lobby') return null;
  const members = v.players.filter((p) => p.teamId === team.id);
  if (teamReady(v, team.id)) return <span class="badge ready">Ready</span>;
  return (
    <span class="badge">
      {members.filter((p) => p.ready).length}/{members.length}
    </span>
  );
}

export function QR({ url, size = 160 }: { url: string; size?: number }) {
  const { n, d } = useMemo(() => {
    const { modules } = QRCode.create(url, { errorCorrectionLevel: 'L' }); // screens aren't damaged; fewer modules scan from further away
    let path = '';
    for (let y = 0; y < modules.size; y++)
      for (let x = 0; x < modules.size; x++) if (modules.data[y * modules.size + x]) path += `M${x + 1} ${y + 1}h1v1h-1z`;
    return { n: modules.size + 2, d: path };
  }, [url]);
  return (
    <svg class="qr" width={size} height={size} viewBox={`0 0 ${n} ${n}`} shape-rendering="crispEdges">
      <rect width={n} height={n} fill="#f4f0ff" />
      <path d={d} fill="#160f2b" />
    </svg>
  );
}

/** Input that edits a local draft and commits on blur or Enter, so server pushes never clobber typing. */
export function Field({
  value,
  onCommit,
  class: klass,
  inputMode,
}: {
  value: string;
  onCommit: (v: string) => void;
  class?: string;
  inputMode?: 'numeric' | 'text';
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <span class={cls('field', klass)}>
      <input
        value={draft ?? value}
        inputMode={inputMode}
        onInput={(e) => setDraft(e.currentTarget.value)}
        onBlur={() => {
          if (draft !== null && draft !== value) onCommit(draft);
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </span>
  );
}

export function Toast({ msg }: { msg: string | null }) {
  return msg ? <div class="toast">{msg}</div> : null;
}

export function Offline({ status }: { status: Status }) {
  return status === 'open' ? null : <div class="offline-bar">Reconnecting…</div>;
}

export function Loading({ text = 'Connecting…' }: { text?: string }) {
  return <div class="center muted">{text}</div>;
}

/** Whole seconds from `now` until a server time, never below 0. */
export const secsLeft = (at: number, now: number) => Math.max(0, Math.ceil((at - now) / 1000));

/** Teams by points, most first. */
export const byScore = (teams: TeamInfo[]) => [...teams].sort((a, b) => b.score - a.score);

export function Scoreboard({ v, big }: { v: CommonView; big?: boolean }) {
  const teams = byScore(v.teams);
  return (
    <ol class={cls('scoreboard plain', big && 'big')}>
      {teams.map((t) => (
        <li key={t.id} style={{ '--c': t.color }}>
          <span class="sb-rank">{teams.filter((o) => o.score > t.score).length + 1}</span>
          <TeamMark team={t} size={big ? 44 : 28} />
          <span class="grow sb-name">{t.name}</span>
          <span class="sb-score">{t.score}</span>
        </li>
      ))}
    </ol>
  );
}
