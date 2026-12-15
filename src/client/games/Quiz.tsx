import { ANSWER_MS } from '../../shared/games/quiz.ts';
import { TeamMark, cls, secsLeft } from '../ui.tsx';
import type { BigProps, ClientGame, PadProps } from './types.ts';

/** Each answer slot has a colour and a shape, so the TV and the phones can be matched at a glance. */
const SHAPES = ['▲', '◆', '●', '■'];

function Big({ v, state, now }: BigProps<'quiz'>) {
  const reveal = state.correct !== null;
  return (
    <div class="quiz">
      <div class="row spread quiz-top">
        <span class="muted">
          {state.n + 1}/{state.total}
        </span>
        {!reveal && <span class="game-clock">{secsLeft(state.endsAt, now)}</span>}
      </div>
      {!reveal && (
        <div class="quiz-timer">
          <div style={{ width: `${Math.max(0, Math.min(100, ((state.endsAt - now) / ANSWER_MS) * 100))}%` }} />
        </div>
      )}
      <div class="quiz-q">{state.text}</div>
      <div class="quiz-answers">
        {state.answers.map((a, i) => (
          <div key={i} class={cls('quiz-answer', `a${i}`, reveal && (i === state.correct ? 'right' : 'wrong'))}>
            <span class="shape">{SHAPES[i]}</span>
            {a}
          </div>
        ))}
      </div>
      <div class="quiz-teams">
        {state.teams.map((t) => {
          const team = v.teams.find((x) => x.id === t.teamId);
          if (!team) return null;
          return (
            <div key={t.teamId} class="quiz-team" style={{ '--c': team.color }}>
              <TeamMark team={team} size={32} />
              <span class="grow quiz-team-name">{team.name}</span>
              <span class="muted">{reveal ? `✓${t.right}` : `${t.answered}/${t.players}`}</span>
              <b>{t.score}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Pad({ state, mine, move }: PadProps<'quiz'>) {
  if (state.correct !== null)
    return (
      <div class="pad quiz-pad">
        <div class={cls('quiz-verdict', mine.gained ? 'right' : 'wrong')}>
          <span>{mine.gained ? '✓' : '✗'}</span>
          <b>+{mine.gained ?? 0}</b>
        </div>
      </div>
    );
  return (
    <div class="pad quiz-pad">
      <div class="quiz-pad-q">{state.text}</div>
      <div class={cls('quiz-buttons', state.answers.length <= 2 && 'two')}>
        {state.answers.map((a, i) => (
          <button
            key={`${state.n}-${i}`}
            class={cls('quiz-btn', `a${i}`, mine.pick === i && 'picked')}
            disabled={mine.pick !== null}
            onPointerDown={(e) => {
              e.preventDefault();
              if (mine.pick !== null) return;
              move({ q: state.n, answer: i });
              navigator.vibrate?.(8);
            }}
          >
            <span class="shape">{SHAPES[i]}</span>
            <span>{a}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export const Quiz: ClientGame<'quiz'> = { Big, Pad };
