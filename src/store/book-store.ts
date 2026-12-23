/** The open book: every change goes through here, is recorded for undo, and is told on. */
import type { Command } from "@/book/commands";
import { newHistory, perform, redo, undo, type Edited } from "@/book/history";
import type { Book } from "@/book/types";

export type BookStore = ReturnType<typeof createBookStore>;

export function createBookStore() {
  let state: Edited | null = null;
  const listeners = new Set<() => void>();

  const become = (next: Edited | null) => {
    if (next === state) return false;
    state = next;
    listeners.forEach((listener) => listener());
    return true;
  };

  return {
    book: (): Book | null => state?.book ?? null,
    open: (book: Book) => void become({ book, history: newHistory() }),
    close: () => void become(null),
    /** False when the command does not fit and nothing changed. */
    apply: (command: Command) => state !== null && become(perform(state, command)),
    undo: () => void (state && become(undo(state))),
    redo: () => void (state && become(redo(state))),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
