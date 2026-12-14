import type { TapLane } from '../../shared/games/taprace.ts';
import { TeamMark, cls, secsLeft } from '../ui.tsx';
import type { BigProps, ClientGame, PadProps } from './types.ts';

const pct = (l: TapLane) => Math.min(100, (l.taps / l.target) * 100);

/** Finishers in the order they crossed the line. */
const finishOrder = (lanes: TapLane[]) =>
  lanes.filter((l) => l.finishedAt !== null).sort((a, b) => a.finishedAt! - b.finishedAt!).map((l) => l.teamId);

function Big({ v, state, now }: BigProps<'taprace'>) {
  const order = finishOrder(state.lanes);
  return (
    <div class="taprace">
      <div class="game-clock">{secsLeft(state.endsAt, now)}</div>
      {state.lanes.map((l) => {
        const team = v.teams.find((t) => t.id === l.teamId);
        if (!team) return null;
        const place = order.indexOf(l.teamId);
        return (
          <div key={l.teamId} class={cls('lane', l.finishedAt !== null && 'done')} style={{ '--c': team.color }}>
            <span class="lane-name">{team.name}</span>
            <div class="track">
              <div class="trail" style={{ width: `${pct(l)}%` }} />
              <span class="runner" style={{ left: `${pct(l)}%` }}>
                <TeamMark team={team} size={44} />
              </span>
              <span class="flag">{place >= 0 ? place + 1 : '🏁'}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Pad({ v, state, mine, move }: PadProps<'taprace'>) {
  const me = v.players.find((p) => p.id === v.me)!;
  const team = v.teams.find((t) => t.id === me.teamId)!;
  const lane = state.lanes.find((l) => l.teamId === team.id);
  if (!lane) return <div class="center muted">Not in this race</div>;
  const done = lane.finishedAt !== null;
  return (
    <div class="pad taprace-pad" style={{ '--c': team.color }}>
      <div class="meter">
        <div class="meter-fill" style={{ width: `${pct(lane)}%` }} />
      </div>
      <button
        class="tap-btn"
        disabled={done}
        // pointerdown, not click: fires on touch without waiting, so fast tapping counts every tap.
        onPointerDown={(e) => {
          e.preventDefault();
          move({ tap: true });
          navigator.vibrate?.(8);
        }}
      >
        {done ? '🏁' : 'TAP'}
      </button>
      <div class="muted center-text">{mine.taps}</div>
    </div>
  );
}

export const TapRace: ClientGame<'taprace'> = { Big, Pad };
