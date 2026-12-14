import { GAMES } from '../shared/games/index.ts';
import type { CommonView, PlayerView, RoundView } from '../shared/protocol.ts';
import { ordinal } from '../shared/scoring.ts';
import { CLIENT_GAMES } from './games/index.ts';
import type { ClientGame } from './games/types.ts';
import { useNow, type Send } from './net.ts';
import { Scoreboard, TeamMark, cls, secsLeft } from './ui.tsx';

/** The registry entry for a round's game; the round's state and mine match it by construction. */
const gameOf = (r: RoundView) => CLIENT_GAMES[r.game] as ClientGame<any>;

function Title({ r }: { r: RoundView }) {
  return (
    <div class="round-title">
      {GAMES[r.game].icon} {GAMES[r.game].name}
    </div>
  );
}

/** The round on a shared screen: countdown over the game, then the game, then the results. */
export function RoundBig({ v, r }: { v: CommonView; r: RoundView }) {
  const now = useNow(100);
  const G = gameOf(r);
  if (r.result) return <Results v={v} r={r} />;
  return (
    <div class="round-big">
      <Title r={r} />
      <div class="round-stage">
        <G.Big v={v} state={r.state} now={now} />
        {now < r.startsAt && <div class="countdown-big">{secsLeft(r.startsAt, now)}</div>}
      </div>
    </div>
  );
}

/** Places and points for the round just played, with the running totals. */
function Results({ v, r }: { v: CommonView; r: RoundView }) {
  return (
    <div class="round-big">
      <Title r={r} />
      <ol class="results plain">
        {r.result!.map((pl) => {
          const t = v.teams.find((x) => x.id === pl.teamId);
          if (!t) return null;
          return (
            <li key={pl.teamId} class={cls(pl.place <= 3 && `p${pl.place}`)} style={{ '--c': t.color }}>
              <span class="res-place">{ordinal(pl.place)}</span>
              <TeamMark team={t} size={48} />
              <span class="grow res-name">{t.name}</span>
              <span class="res-points">+{pl.points}</span>
              <span class="res-total">{t.score}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The round on a phone: countdown, then the game's controls, then how my team placed. */
export function RoundPad({ v, r, send }: { v: PlayerView; r: RoundView; send: Send }) {
  const now = useNow(100);
  const me = v.players.find((p) => p.id === v.me)!;
  if (r.result) {
    const mine = r.result.find((pl) => pl.teamId === me.teamId);
    return (
      <div class="pad">
        <Title r={r} />
        {mine && (
          <div class="my-place">
            <b>{ordinal(mine.place)}</b>
            <span>+{mine.points}</span>
          </div>
        )}
        <Scoreboard v={v} />
      </div>
    );
  }
  if (now < r.startsAt)
    return (
      <div class="pad">
        <Title r={r} />
        <div class="countdown-pad">{secsLeft(r.startsAt, now)}</div>
        <div class="muted center-text">{GAMES[r.game].blurb}</div>
      </div>
    );
  const G = gameOf(r);
  return <G.Pad v={v} state={r.state} mine={r.mine} move={(data: unknown) => send({ t: 'input', data })} now={now} />;
}
