import { useState } from 'preact/hooks';
import { ANSWER_MAX, MAX_ANSWERS, MIN_ANSWERS, QUESTION_MAX, type Question } from '../../shared/trivia.ts';
import { useRoom } from '../net.ts';
import { Loading, Offline, Toast, cls } from '../ui.tsx';

interface Draft {
  id: string | null;
  text: string;
  answers: string[];
  correct: number;
}

const blank = (): Draft => ({ id: null, text: '', answers: Array(MAX_ANSWERS).fill(''), correct: 0 });

/** The draft as a question, or null while it's incomplete. Empty answer boxes are left out. */
function toQuestion(d: Draft): Question | null {
  const kept = d.answers.map((a, i) => [a.trim(), i] as const).filter(([a]) => a);
  const correct = kept.findIndex(([, i]) => i === d.correct);
  if (!d.text.trim() || kept.length < MIN_ANSWERS || correct < 0) return null;
  return { id: d.id ?? crypto.randomUUID().slice(0, 8), text: d.text.trim(), answers: kept.map(([a]) => a), correct };
}

/**
 * Planning mode: the question list everybody shares. Every trivia game in every room draws from it,
 * so changes here apply to the next trivia round anywhere.
 */
export function Planner({ onDone }: { onDone?: () => void }) {
  const [list, setList] = useState<Question[] | null>(null);
  const [draft, setDraft] = useState<Draft>(blank);
  const { status, toast, send } = useRoom(
    () => ({ t: 'plan' }),
    (m) => {
      if (m.t === 'questions') setList(m.questions);
    },
  );
  if (!list) return <Loading />;

  const save = (next: Question[]) => {
    setList(next);
    send({ t: 'setQuestions', questions: next });
  };
  const ready = toQuestion(draft);
  const commit = () => {
    if (!ready) return;
    save(draft.id ? list.map((q) => (q.id === draft.id ? ready : q)) : [...list, ready]);
    setDraft(blank());
  };
  const setAnswer = (i: number, a: string) => setDraft({ ...draft, answers: draft.answers.map((x, k) => (k === i ? a : x)) });

  return (
    <>
      <Offline status={status} />
      <section class="card stack">
        <div class="row spread">
          <h2>{draft.id ? 'Edit question' : 'New question'}</h2>
          {onDone && (
            <button class="ghost small" onClick={onDone}>
              Done
            </button>
          )}
        </div>
        <input value={draft.text} maxLength={QUESTION_MAX} placeholder="Question" onInput={(e) => setDraft({ ...draft, text: e.currentTarget.value })} />
        {draft.answers.map((a, i) => (
          <div class="answer-row" key={i}>
            <button class={cls('mark', draft.correct === i && 'on')} aria-label="Right answer" onClick={() => setDraft({ ...draft, correct: i })}>
              ✓
            </button>
            <input value={a} maxLength={ANSWER_MAX} placeholder={`Answer ${i + 1}`} onInput={(e) => setAnswer(i, e.currentTarget.value)} />
          </div>
        ))}
        <div class="row">
          {draft.id && (
            <button class="ghost grow" onClick={() => setDraft(blank())}>
              Cancel
            </button>
          )}
          <button class="primary grow" disabled={!ready} onClick={commit}>
            {draft.id ? 'Save' : 'Add'}
          </button>
        </div>
      </section>
      <section class="card">
        <h2>Questions · {list.length}</h2>
        <ol class="plain team-rows">
          {list.map((q) => (
            <li key={q.id} class={cls('row', draft.id === q.id && 'editing')}>
              <div class="grow plan-q">
                <b>{q.text}</b>
                <div class="plan-answers">
                  {q.answers.map((a, i) => (
                    <span key={i} class={cls(i === q.correct && 'right')}>
                      {a}
                    </span>
                  ))}
                </div>
              </div>
              <button
                class="icon"
                aria-label="Edit"
                onClick={() => setDraft({ id: q.id, text: q.text, answers: [...q.answers, ...Array(MAX_ANSWERS - q.answers.length).fill('')], correct: q.correct })}
              >
                ✎
              </button>
              <button class="icon" aria-label="Delete" onClick={() => confirm(`Delete "${q.text}"?`) && save(list.filter((x) => x.id !== q.id))}>
                ×
              </button>
            </li>
          ))}
          {!list.length && <li class="muted">No questions yet</li>}
        </ol>
      </section>
      <Toast msg={toast} />
    </>
  );
}

/** /plan: the question list on its own, without hosting a room. */
export function Plan() {
  return (
    <div class="page">
      <header class="bar">
        <a class="room" href="/">
          Party
        </a>
      </header>
      <Planner />
    </div>
  );
}
