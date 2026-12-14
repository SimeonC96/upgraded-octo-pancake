import { useState } from 'preact/hooks';
import type { ScreenView } from '../../shared/protocol.ts';
import { useRoom } from '../net.ts';
import { BoardBig } from '../board/Board.tsx';
import { RoundBig } from '../round.tsx';
import { Loading, Members, Offline, QR, ReadyBadge, Scoreboard, TeamMark, joinLink } from '../ui.tsx';

/** The big shared screen: room QR and every team's QR in the lobby; then the board, or the mini game being played. */
export function Screen({ code }: { code: string }) {
  const [gone, setGone] = useState(false);
  const { view, status } = useRoom(
    () => ({ t: 'watch', code }),
    (m) => {
      if (m.t === 'error' && m.code === 'room') setGone(true);
    },
  );

  if (gone) return <Loading text={`Room ${code} not found`} />;
  if (!view || view.role !== 'screen') return <Loading />;
  return (
    <div class="screen">
      <Offline status={status} />
      {view.phase === 'lobby' ? (
        <ScreenLobby v={view} />
      ) : view.round ? (
        <RoundBig v={view} r={view.round} />
      ) : view.board ? (
        <BoardBig v={view} board={view.board} />
      ) : (
        <Scoreboard v={view} big />
      )}
    </div>
  );
}

function ScreenLobby({ v }: { v: ScreenView }) {
  return (
    <div class="screen-lobby">
      <div class="join-big">
        <h2>New team</h2>
        <QR url={joinLink(v)} size={320} />
        <div class="code huge">{v.code}</div>
        <div class="muted">{v.joinUrl.replace(/^https?:\/\//, '')}</div>
      </div>
      <div class="team-columns">
        {v.teams.map((t) => (
          <div key={t.id} class="team-col" style={{ '--c': t.color }}>
            <div class="row">
              <TeamMark team={t} size={48} />
              <h2 class="grow">{t.name}</h2>
              <ReadyBadge v={v} team={t} />
            </div>
            <QR url={joinLink(v, t.id)} size={180} />
            <div class="member-list">
              <Members v={v} team={t} size={36} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
