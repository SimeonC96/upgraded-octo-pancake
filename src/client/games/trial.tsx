import { GAMES, type GameId } from '../../shared/games/index.ts';
import { formatScore, type TrialMine, type TrialState } from '../../shared/trial.ts';
import { PlayerMark, TeamMark, cls, secsLeft } from '../ui.tsx';
import type { BigProps, ClientGame, PadProps } from './types.ts';

/** What a trial game draws itself: just the runner's phone during a run. */
export interface RunPadProps<RunView> {
  view: RunView;
  /** Sends a move in this run. */
  move: (m: unknown) => void;
  now: number;
}

/**
 * The shared screens and phones for a trial game: a live leaderboard on the big screen; on phones,
 * Start, then the game's own `RunPad`, then the result.
 */
export function trialClient<K extends GameId, RunView>(game: K, RunPad: (p: RunPadProps<RunView>) => preact.JSX.Element): ClientGame<K> {
  const meta = GAMES[game];
  if (meta.kind !== 'trial') throw new Error(`${game} is not a trial game`);
  const { format, better } = meta;
  const fmt = (n: number | null) => formatScore(format, n);
  /** Ranks scores best first, nobody-yet last. */
  const order = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : better === 'lower' ? a - b : b - a);

  function Big({ v, state, now }: BigProps<K>) {
    const s = state as TrialState;
    const teams = [...s.teams].sort((a, b) => order(a.score, b.score));
    return (
      <div class="trial">
        <div class="game-clock">{secsLeft(s.endsAt, now)}</div>
        {teams.map((ts, i) => {
          const team = v.teams.find((t) => t.id === ts.teamId);
          if (!team) return null;
          const players = s.players.filter((p) => p.teamId === team.id).sort((a, b) => order(a.best, b.best));
          return (
            <div key={team.id} class="trial-team" style={{ '--c': team.color }}>
              <span class="trial-rank">{ts.score === null ? '' : i + 1}</span>
              <TeamMark team={team} size={44} />
              <span class="trial-name">{team.name}</span>
              <span class="trial-score">{fmt(ts.score)}</span>
              <div class="trial-players">
                {players.map((tp) => {
                  const p = v.players.find((x) => x.id === tp.id);
                  if (!p) return null;
                  const live = tp.runningSince !== null;
                  return (
                    <span key={p.id} class={cls('trial-player', live && 'live')}>
                      <PlayerMark p={p} color={team.color} size={28} />
                      {p.name}
                      <b>{live && format === 'time' ? fmt(now - tp.runningSince!) : live ? '…' : fmt(tp.best)}</b>
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  function Pad({ v, state, mine, move, now }: PadProps<K>) {
    const m = mine as TrialMine<RunView>;
    const s = state as TrialState;
    if (m.phase === 'running' && m.run) return <RunPad view={m.run} move={(x) => move({ move: x })} now={now} />;
    const me = v.players.find((p) => p.id === v.me)!;
    const teams = [...s.teams].sort((a, b) => order(a.score, b.score));
    const rank = teams.findIndex((t) => t.teamId === me.teamId) + 1;
    return (
      <div class="pad trial-pad">
        {m.best !== null && (
          <div class="trial-best">
            <span class="muted">Best</span>
            <b>{fmt(m.best)}</b>
            <span class="muted">Team {rank}/{teams.length}</span>
          </div>
        )}
        {m.phase === 'ready' && (
          <button class="start-btn" onClick={() => move({ start: true })}>
            {m.best === null ? 'Start' : 'Again'}
          </button>
        )}
        <div class="muted center-text">
          {m.phase === 'ready' && m.triesLeft > 1 && `${m.triesLeft} tries · `}
          {secsLeft(s.endsAt, now)}s
        </div>
      </div>
    );
  }

  return { Big, Pad };
}
