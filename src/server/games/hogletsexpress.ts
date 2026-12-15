import {
  HYPER_FROM, ICE_SLIDE, MAX_QUESTIONS, MODS, MOD_IDS, MYSTERY_SPACES, QUESTION_MS, REVEAL_MS, SCRAMBLE_MS, TRACK_LENGTH,
  type IcePatch, type ModId, type TrainTeam,
} from '../../shared/games/hogletsexpress.ts';
import type { Question as Listed } from '../../shared/trivia.ts';
import type { Entrant, GameSetup, MiniGame } from './types.ts';

interface Question {
  text: string;
  options: string[];
  answer: number;
}

/** The Hoglets Express: a driver per team answers trivia; right answers move the sleigh, modifiers sabotage. */
export function hogletsExpress(setup: GameSetup): MiniGame<'hogletsexpress'> {
  const shuffle = <T,>(xs: T[]): T[] => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = setup.rng(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // From the shared question list, like every trivia game.
  const deck: Listed[] = setup.questions(MAX_QUESTIONS);
  const total = deck.length;
  const ask = (t: Listed): Question => {
    const order = shuffle(t.answers.map((_, i) => i));
    return { text: t.text, options: order.map((i) => t.answers[i]), answer: order.indexOf(t.correct) };
  };

  const teams: TrainTeam[] = setup.teams.map((teamId) => ({
    teamId, pos: 0, driver: null, answered: false, held: MOD_IDS[setup.rng(MOD_IDS.length)], boosted: false,
    scrambledUntil: 0, gain: null, correct: null, finished: false,
  }));
  const team = (id: string) => teams.find((t) => t.teamId === id);
  const patches: IcePatch[] = [];
  const choice = new Map<string, { idx: number; at: number }>();
  const usedMod = new Set<string>();
  const turns = new Map<string, number>();

  let q = 0;
  let question: Question = { text: '', options: [], answer: 0 };
  let phase: 'question' | 'reveal' = 'question';
  let deadline = setup.startsAt + QUESTION_MS;
  let hyper = false;
  let news = 'All aboard!';
  let finishSeq = 0;
  const finishedAt = new Map<string, number>();
  let over = false;

  const pickDrivers = () => {
    for (const t of teams) {
      const all = setup.players().filter((p) => p.teamId === t.teamId).sort((a, b) => (a.id < b.id ? -1 : 1));
      const pool = all.some((p) => p.online) ? all.filter((p) => p.online) : all;
      const n = turns.get(t.teamId) ?? 0;
      turns.set(t.teamId, n + 1);
      t.driver = pool.length ? pool[n % pool.length].id : null;
      t.answered = false;
      t.gain = null;
      t.correct = null;
    }
  };
  const begin = (now: number) => {
    question = ask(deck[q]);
    phase = 'question';
    deadline = now + QUESTION_MS;
    hyper = teams.some((t) => t.pos >= HYPER_FROM);
    choice.clear();
    usedMod.clear();
    pickDrivers();
    if (hyper && q > 0) news = '⚡ Hyper-Prompt: +4 right, −2 wrong';
  };
  // With no questions there's no race: it ends at once, everyone tied.
  if (total) begin(setup.startsAt);
  else over = true;
  news = 'All aboard!';

  /** Moves a sleigh forward, paying mystery gifts and tripping ice patches on the way. */
  const advance = (t: TrainTeam, by: number) => {
    const from = t.pos;
    t.pos = Math.min(TRACK_LENGTH, from + by);
    for (const m of MYSTERY_SPACES) {
      if (m > from && m <= t.pos && !t.held) t.held = MOD_IDS[setup.rng(MOD_IDS.length)];
    }
    const hit = patches.findIndex((p) => p.by !== t.teamId && p.at > from && p.at <= t.pos);
    if (hit >= 0) {
      news = '🧊 A sleigh spun out on an ice patch!';
      patches.splice(hit, 1);
      t.pos = Math.max(0, t.pos - ICE_SLIDE);
    }
    if (t.pos >= TRACK_LENGTH && !t.finished) {
      t.finished = true;
      finishedAt.set(t.teamId, finishSeq++);
    }
  };
  const retreat = (t: TrainTeam, by: number) => {
    t.pos = Math.max(0, t.pos - by);
  };

  const resolve = (now: number) => {
    const rows = teams.map((t) => ({ t, c: choice.get(t.teamId) }));
    const right = rows.filter((r) => r.c && r.c.idx === question.answer).sort((a, b) => a.c!.at - b.c!.at);
    const wrong = rows.filter((r) => !right.includes(r));
    right.forEach(({ t }, i) => {
      let d = hyper ? 4 : i === 0 ? 3 : 2;
      if (t.boosted) d *= 2;
      t.boosted = false;
      t.correct = true;
      t.gain = d;
      advance(t, d);
    });
    for (const { t } of wrong) {
      t.correct = false;
      let d = hyper ? -2 : 0;
      if (t.boosted) d -= 2;
      t.boosted = false;
      t.gain = d;
      retreat(t, -d);
    }
    for (const t of teams) t.gain = t.gain === null ? 0 : t.gain;
    if (right.length) news = `${right.length} of ${teams.length} got it`;
    else news = 'Nobody got it!';
    phase = 'reveal';
    deadline = now + REVEAL_MS;
  };

  return {
    input(p: Entrant, data: unknown, now: number) {
      if (over || phase !== 'question' || now < setup.startsAt || now > deadline || !data || typeof data !== 'object') return null;
      const t = team(p.teamId);
      if (!t || t.driver !== p.id || t.answered) return null;
      const d = data as { answer?: unknown; use?: unknown; target?: unknown };

      if (d.use === true) {
        if (!t.held || usedMod.has(t.teamId)) return null;
        const mod: ModId = t.held;
        let target: TrainTeam | undefined;
        if (MODS[mod].aimed) {
          target = typeof d.target === 'string' ? team(d.target) : undefined;
          if (!target || target === t || target.finished) return 'Pick a rival';
        }
        t.held = null;
        usedMod.add(t.teamId);
        if (mod === 'rudolph') { t.boosted = true; news = '🦌 Rudolph is overclocked!'; }
        else if (mod === 'nitro') { advance(t, 2); news = '🍬 Candy-Cane Nitro!'; }
        else if (mod === 'ice') { patches.push({ at: t.pos, by: t.teamId }); news = '🧊 Ice patch laid'; }
        else if (mod === 'dobby') { retreat(target!, 2); news = '🧦 Dobby knocked a sleigh back 2'; }
        else { target!.scrambledUntil = Math.min(deadline, now + SCRAMBLE_MS); news = '🧱 Brick wall: answers glitching'; }
        return null;
      }

      if (typeof d.answer !== 'number' || !Number.isInteger(d.answer) || d.answer < 0 || d.answer >= question.options.length) return null;
      if (now < t.scrambledUntil) return null;
      t.answered = true;
      choice.set(t.teamId, { idx: d.answer, at: now });
      return null;
    },

    tick(now: number) {
      if (over) return false;
      if (phase === 'question') {
        const waiting = teams.some((t) => t.driver !== null && !t.answered);
        if (now < deadline && waiting) return false;
        resolve(now);
        return true;
      }
      if (now < deadline) return false;
      if (teams.some((t) => t.finished) || q + 1 >= total) {
        over = true;
        return true;
      }
      q++;
      begin(now);
      return true;
    },

    result() {
      if (!over) return null;
      const groups = new Map<number, string[]>();
      for (const t of teams) {
        const key = t.finished ? -1e6 + finishedAt.get(t.teamId)! : -t.pos;
        groups.set(key, [...(groups.get(key) ?? []), t.teamId]);
      }
      return [...groups.entries()].sort(([a], [b]) => a - b).map(([, ids]) => ids);
    },

    state: () => ({
      phase, q: q + 1, total, text: question.text, options: question.options,
      answer: phase === 'reveal' ? question.answer : null,
      deadline, hyper, teams: teams.map((t) => ({ ...t })), patches: patches.map((x) => ({ ...x })), news,
    }),

    mine: (p: Entrant) => {
      const t = team(p.teamId);
      return { driver: !!t && t.driver === p.id, choice: choice.get(p.teamId)?.idx ?? null };
    },

    bot(p: Entrant) {
      const t = team(p.teamId);
      if (over || phase !== 'question' || !t || t.driver !== p.id || t.answered) return null;
      if (t.held && !usedMod.has(t.teamId) && setup.rng(30) === 0) {
        const rivals = teams.filter((x) => x !== t && !x.finished);
        return { use: true, target: rivals.length ? rivals[setup.rng(rivals.length)].teamId : undefined };
      }
      if (setup.rng(25) !== 0) return null;
      return { answer: setup.rng(10) < 6 ? question.answer : setup.rng(question.options.length) };
    },
  };
}
