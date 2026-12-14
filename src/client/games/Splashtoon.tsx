import { SPLASH_COLS } from '../../shared/games/splashtoon.ts';
import { TeamMark, secsLeft } from '../ui.tsx';
import type { BigProps, ClientGame, PadProps } from './types.ts';

function Big({ v, state, now }: BigProps<'splashtoon'>) {
  const color = (i: number) => v.teams.find((t) => t.id === state.teams[i])?.color;
  return (
    <div class="splashtoon">
      <div class="game-clock">{secsLeft(state.endsAt, now)}</div>
      <div class="splash-main">
        <div class="splash-grid">
          {state.cells.map((c, i) => (
            <i key={i} style={{ background: c >= 0 ? color(c) : undefined }} />
          ))}
        </div>
        <div class="splash-board">
          {state.teams.map((id, i) => {
            const team = v.teams.find((t) => t.id === id);
            if (!team) return null;
            return (
              <div key={id} class="splash-row" style={{ '--c': team.color }}>
                <TeamMark team={team} size={44} />
                <span class="lane-name">{team.name}</span>
                <b>{state.cells.filter((c) => c === i).length}</b>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}


function Pad({ v, state, mine, move }: PadProps<'splashtoon'>) {
  const me = v.players.find((p) => p.id === v.me)!;
  const mineIdx = state.teams.indexOf(me.teamId);
  const color = (i: number) => v.teams.find((t) => t.id === state.teams[i])?.color;
  return (
    <div class="pad splash-pad" style={{ '--c': color(mineIdx) }}>
      <div class="splash-grid" style={{ gridTemplateColumns: `repeat(${SPLASH_COLS}, 1fr)` }}>
        {state.cells.map((c, i) => (
          <i
            key={i}
            style={{ background: c >= 0 ? color(c) : undefined }}
            onPointerDown={(e) => {
              e.preventDefault();
              move({ cell: i });
              navigator.vibrate?.(8);
            }}
          />
        ))}
      </div>
      <div class="muted center-text">💦 {mine.splashes}</div>
    </div>
  );
}

export const Splashtoon: ClientGame<'splashtoon'> = { Big, Pad };
