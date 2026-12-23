/** Undo and redo of every change since the book was opened (PRD FR-20). */
import { applyCommand, type Command } from "./commands";
import type { Book } from "./types";

export type History = {
  /** The commands that take back what was done, the latest last. */
  undo: Command[];
  redo: Command[];
};

export type Edited = { book: Book; history: History };

export const newHistory = (): History => ({ undo: [], redo: [] });

export function perform(state: Edited, command: Command): Edited {
  const { book, undo } = applyCommand(state.book, command);
  if (!undo) return state;
  return { book, history: { undo: [...state.history.undo, undo], redo: [] } };
}

export function undo(state: Edited): Edited {
  const command = state.history.undo.at(-1);
  if (!command) return state;
  const applied = applyCommand(state.book, command);
  if (!applied.undo) return state;
  return {
    book: applied.book,
    history: { undo: state.history.undo.slice(0, -1), redo: [...state.history.redo, applied.undo] },
  };
}

export function redo(state: Edited): Edited {
  const command = state.history.redo.at(-1);
  if (!command) return state;
  const applied = applyCommand(state.book, command);
  if (!applied.undo) return state;
  return {
    book: applied.book,
    history: { undo: [...state.history.undo, applied.undo], redo: state.history.redo.slice(0, -1) },
  };
}
