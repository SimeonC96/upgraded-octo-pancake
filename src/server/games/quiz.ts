import { ANSWER_MS, FAST_POINTS, QUIZ_QUESTIONS, REVEAL_MS, SLOW_POINTS, type QuizTeam } from '../../shared/games/quiz.ts';
import type { Entrant, GameSetup, MiniGame } from './types.ts';

/**
 * Quiz: asks a few of the host's questions in turn. Each player answers once per question; a right
 * answer scores more the sooner it comes. Teams rank by points per player.
 */
export function quiz(setup: GameSetup): MiniGame<'quiz'> {
  const questions = setup.questions(QUIZ_QUESTIONS);
  const inRound = new Set(setup.teams);
  // Divide by the team's size at the start, so a big team doesn't win by numbers.
  const size = new Map(setup.teams.map((id) => [id, Math.max(1, setup.players().filter((p) => p.teamId === id && p.online).length)]));
  const total = new Map(setup.teams.map((id) => [id, 0]));
  let n = 0;
  let phase: 'ask' | 'reveal' | 'done' = questions.length ? 'ask' : 'done';
  let endsAt = setup.startsAt + ANSWER_MS;
  /** This question's answers: player → [pick, points]. */
  let picks = new Map<string, { pick: number; points: number; teamId: string }>();

  const voters = () => setup.players().filter((p) => p.online && inRound.has(p.teamId));

  function close(now: number) {
    for (const a of picks.values()) total.set(a.teamId, (total.get(a.teamId) ?? 0) + a.points);
    phase = 'reveal';
    endsAt = now + REVEAL_MS;
  }

  return {
    input(p: Entrant, data: unknown, now: number) {
      if (phase !== 'ask' || !inRound.has(p.teamId) || picks.has(p.id)) return null;
      const d = data as { q?: unknown; answer?: unknown } | null;
      // The question number stops a tap meant for the last question counting on this one.
      if (!d || d.q !== n || !Number.isInteger(d.answer)) return null;
      const answer = d.answer as number;
      const question = questions[n];
      if (answer < 0 || answer >= question.answers.length) return null;
      const left = Math.max(0, endsAt - now) / ANSWER_MS;
      const points = answer === question.correct ? Math.round(SLOW_POINTS + (FAST_POINTS - SLOW_POINTS) * left) : 0;
      picks.set(p.id, { pick: answer, points, teamId: p.teamId });
      if (voters().every((v) => picks.has(v.id))) close(now);
      return null;
    },

    tick(now: number) {
      if (phase === 'done' || now < endsAt) return false;
      if (phase === 'ask') close(now);
      else if (n + 1 < questions.length) {
        n++;
        picks = new Map();
        phase = 'ask';
        endsAt = now + ANSWER_MS;
      } else phase = 'done';
      return true;
    },

    result() {
      if (phase !== 'done') return null;
      const key = (id: string) => (total.get(id) ?? 0) / size.get(id)!;
      const groups = new Map<number, string[]>();
      for (const id of setup.teams) groups.set(key(id), [...(groups.get(key(id)) ?? []), id]);
      return [...groups.entries()].sort(([a], [b]) => b - a).map(([, ids]) => ids);
    },

    state() {
      const q = questions[n];
      const reveal = phase !== 'ask';
      const teams: QuizTeam[] = setup.teams.map((teamId) => {
        const mine = [...picks.values()].filter((a) => a.teamId === teamId);
        return {
          teamId,
          score: Math.round((total.get(teamId) ?? 0) / size.get(teamId)!),
          answered: mine.length,
          players: voters().filter((p) => p.teamId === teamId).length,
          right: reveal ? mine.filter((a) => a.points > 0).length : null,
        };
      });
      return { n, total: questions.length, text: q?.text ?? '', answers: q?.answers ?? [], phase, endsAt, correct: reveal && q ? q.correct : null, teams };
    },

    mine(p: Entrant) {
      const a = picks.get(p.id);
      return { pick: a?.pick ?? null, gained: phase === 'reveal' && a ? a.points : null };
    },

    bot(p: Entrant) {
      if (phase !== 'ask' || picks.has(p.id) || setup.rng(15)) return null;
      const q = questions[n];
      // Right about two times in three.
      const answer = setup.rng(3) ? q.correct : setup.rng(q.answers.length);
      return { q: n, answer };
    },
  };
}
