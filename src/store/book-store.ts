/** The open book: every change goes through here, is recorded for undo, and is told on. */
import type { Command } from "@/book/commands";
import { newHistory, perform, redo, undo, type Edited } from "@/book/history";
import type { Book } from "@/book/types";

export type BookStore = ReturnType<typeof createBookStore>;

export function createBookStore() {
  let state: Edited | null = null;
  const listeners = new Set<() => void>();
  /** The hold whose step was the latest change (a button kept down), if it was one. */
  let held: object | null = null;

  const become = (next: Edited | null) => {
    if (next === state) return false;
    state = next;
    listeners.forEach((listener) => listener());
    return true;
  };

  const step = (take: (from: Edited) => Edited, command: Command | undefined) => {
    held = null;
    return state && command && become(take(state)) ? command : null;
  };

  return {
    book: (): Book | null => state?.book ?? null,
    open: (book: Book) => {
      held = null;
      become({ book, history: newHistory() });
    },
    close: () => void become(null),
    /**
     * False when the command does not fit and nothing changed. Changes given the same `hold`,
     * one after another, are one step to take back.
     */
    apply(command: Command, hold?: object) {
      if (state === null) return false;
      const next = perform(state, command, hold !== undefined && hold === held);
      if (next === state) return false;
      held = hold ?? null;
      return become(next);
    },
    /** Takes the latest change back; gives the command that did it, or null where there was none. */
    undo: (): Command | null => step(undo, state?.history.undo.at(-1)),
    redo: (): Command | null => step(redo, state?.history.redo.at(-1)),
    canUndo: () => Boolean(state?.history.undo.length),
    canRedo: () => Boolean(state?.history.redo.length),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
