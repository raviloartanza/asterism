/**
 * The steps of a book's way from the shelf into the visitor's hands and back
 * (DESIGN.md, Motion). A book is named by its key: a model's for a blank one, its own id for
 * one of the visitor's.
 */
export type Step =
  | { at: "shelf"; leaning: string | null }
  | { at: "pulling" | "held" | "opening" | "open" | "closing" | "returning"; book: string };

export type Move =
  /** A pointer or the focus is on a book, or on none. */
  | { type: "lean"; key: string | null }
  /** A click, a tap, or a key on a spine. */
  | { type: "press"; key: string; touch: boolean }
  /** The movement under way came to its end. */
  | { type: "arrived" }
  /** "Open", or a second click on the book in hand. */
  | { type: "open" }
  /** Back, the close control, or the way back to the shelf. */
  | { type: "back" }
  /** The cover may not swing: another tab has the book. */
  | { type: "kept" }
  /** The book is gone from under the hand: removed, or one that cannot be read. */
  | { type: "removed" };

export const atShelf: Step = { at: "shelf", leaning: null };

/** Where a move leads; the step itself where the move does not fit. */
export function step(was: Step, move: Move): Step {
  if (was.at === "shelf") {
    if (move.type === "lean") return move.key === was.leaning ? was : { at: "shelf", leaning: move.key };
    if (move.type !== "press") return was;
    // A finger cannot hover: its first tap shows which book it is on.
    if (move.touch && was.leaning !== move.key) return { at: "shelf", leaning: move.key };
    return { at: "pulling", book: move.key };
  }
  const { at, book } = was;
  switch (move.type) {
    case "kept":
      return at === "opening" ? { at: "held", book } : was;
    case "removed":
      return atShelf;
    case "arrived":
      if (at === "pulling") return { at: "held", book };
      if (at === "opening") return { at: "open", book };
      if (at === "closing") return { at: "returning", book };
      return at === "returning" ? atShelf : was;
    case "open":
      return at === "held" ? { at: "opening", book } : was;
    case "back":
      if (at === "pulling" || at === "held") return { at: "returning", book };
      return at === "opening" || at === "open" ? { at: "closing", book } : was;
    default:
      return was;
  }
}

/** Where the focus goes when `gone` leaves a row: to the book that takes its place, else the one before. */
export const neighbourOf = (row: readonly string[], gone: string): string | null => {
  const at = row.indexOf(gone);
  return at < 0 ? null : (row[at + 1] ?? row[at - 1] ?? null);
};
