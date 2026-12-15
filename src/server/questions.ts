import { STARTER_QUESTIONS, type Question } from '../shared/trivia.ts';

/**
 * The one question list for everybody: every host plans it, every room's trivia games draw from it.
 * The Node server saves it to a file; /dev keeps it in the browser. Both pass `save` in.
 */
export class QuestionBank {
  list: Question[];
  private save: (list: Question[]) => void;
  private listeners = new Set<() => void>();

  constructor(initial: Question[] | null = null, save: (list: Question[]) => void = () => {}) {
    this.list = initial ?? STARTER_QUESTIONS;
    this.save = save;
  }

  set(list: Question[]) {
    this.list = list;
    this.save(list);
    for (const f of this.listeners) f();
  }

  /** Runs `f` after every change. Returns a function that stops it. */
  watch(f: () => void) {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  }
}
