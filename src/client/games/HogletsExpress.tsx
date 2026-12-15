import { MODS, TRACK_LENGTH, MYSTERY_SPACES, type TrainTeam } from '../../shared/games/hogletsexpress.ts';
import { TeamMark, cls, secsLeft } from '../ui.tsx';
import type { BigProps, ClientGame, PadProps } from './types.ts';

const pct = (pos: number) => (pos / TRACK_LENGTH) * 100;

function Big({ v, state, now }: BigProps<'hogletsexpress'>) {
  return (
    <div class={cls('hoglets', state.hyper && 'hyper')}>
      <div class="row spread hog-top">
        <span class="muted">
          {state.q}/{state.total}
          {state.hyper && ' ⚡ ×2 stakes'}
        </span>
        <div class="game-clock">{state.phase === 'question' ? secsLeft(state.deadline, now) : '✓'}</div>
        <span class="muted hog-news">{state.news}</span>
      </div>
      <div class="hog-q">{state.text}</div>
      <div class="hog-opts">
        {state.options.map((o, i) => (
          <span key={i} class={cls('hog-opt', state.answer === i && 'right')}>
            {'ABCD'[i]} · {o}
          </span>
        ))}
      </div>
      {state.teams.map((t) => {
        const team = v.teams.find((x) => x.id === t.teamId);
        if (!team) return null;
        return (
          <div key={t.teamId} class="lane" style={{ '--c': team.color }}>
            <span class="lane-name">{team.name}</span>
            <div class="track">
              {MYSTERY_SPACES.map((m) => (
                <span key={m} class="hog-gift" style={{ left: `${pct(m)}%` }}>🎁</span>
              ))}
              {state.patches.filter((p) => p.by === t.teamId).map((p) => (
                <span key={p.at} class="hog-gift" style={{ left: `${pct(p.at)}%` }}>🧊</span>
              ))}
              <div class="trail" style={{ width: `${pct(t.pos)}%` }} />
              <span class="runner" style={{ left: `${pct(t.pos)}%` }}>
                <TeamMark team={team} size={44} />
              </span>
              <span class="flag">{t.finished ? '🏁' : t.held ? MODS[t.held].icon : '🏁'}</span>
            </div>
            <span class="hog-status muted">
              {state.phase === 'reveal' && t.gain !== null ? (t.gain > 0 ? `+${t.gain}` : t.gain < 0 ? `${t.gain}` : '–') : t.answered ? '✓' : '…'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const GLITCH = ['▒▓░', '#@!%', '░▒?!', '%&$#'];

function Pad({ v, state, mine, move, now }: PadProps<'hogletsexpress'>) {
  const me = v.players.find((p) => p.id === v.me)!;
  const team = v.teams.find((t) => t.id === me.teamId)!;
  const t: TrainTeam | undefined = state.teams.find((x) => x.teamId === team.id);
  if (!t) return <div class="center muted">Not on this train</div>;
  const rivals = state.teams.filter((x) => x.teamId !== t.teamId && !x.finished);
  const glitch = now < t.scrambledUntil;
  const open = mine.driver && state.phase === 'question' && !t.answered;
  const held = t.held;
  return (
    <div class="pad hog-pad" style={{ '--c': team.color }}>
      <div class="row spread">
        <span class="muted">
          {t.pos}/{TRACK_LENGTH}
          {state.hyper && ' ⚡'}
        </span>
        <b>{secsLeft(state.deadline, now)}</b>
      </div>
      <div class="hog-q">{state.text}</div>
      {!mine.driver ? (
        <div class="center muted hog-wait">{t.driver ? `${v.players.find((p) => p.id === t.driver)?.name ?? 'A teammate'} is driving` : 'No driver'}</div>
      ) : (
        <div class="hog-answers">
          {state.options.map((o, i) => (
            <button
              key={i}
              class={cls('hog-ans', mine.choice === i && 'picked', state.answer === i && 'right')}
              disabled={!open || glitch}
              onPointerDown={() => {
                move({ answer: i });
                navigator.vibrate?.(8);
              }}
            >
              {glitch ? GLITCH[(i + Math.floor(now / 200)) % 4] : o}
            </button>
          ))}
        </div>
      )}
      {mine.driver && held && open && (
        <div class="hog-mods">
          <b>
            {MODS[held].icon} {MODS[held].name}
          </b>
          {MODS[held].aimed ? (
            <div class="row">
              {rivals.map((r) => {
                const rt = v.teams.find((x) => x.id === r.teamId)!;
                return (
                  <button key={r.teamId} class="hog-target" style={{ '--c': rt.color }} onPointerDown={() => move({ use: true, target: r.teamId })}>
                    {rt.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <button class="hog-target" onPointerDown={() => move({ use: true })}>
              Use
            </button>
          )}
        </div>
      )}
      {!mine.driver && held && <div class="muted center-text">{MODS[held].icon} {MODS[held].name}</div>}
    </div>
  );
}

export const HogletsExpress: ClientGame<'hogletsexpress'> = { Big, Pad };
