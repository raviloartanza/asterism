import { NEW_BOOK_PAGES, PAPER_INK, SCHEMA_VERSION, type Book, type Page, type Paper, type TextBox } from "./types";

const FIRST_PAPER: Paper = { kind: "plain", tone: "white" };

/** What a text box is like until the font menu changes it (DESIGN.md, Typography). */
export const TEXT_DEFAULTS = {
  typeface: "caveat",
  size: 44,
  weight: 400,
  italic: false,
  underline: false,
  colour: PAPER_INK,
  finish: "ink",
  align: "left",
  letterSpacing: 0,
  lineSpacing: 1.25,
  follows: false,
} as const;

export function textHeight(box: Pick<TextBox, "lines" | "size" | "lineSpacing">): number {
  return Math.max(1, box.lines.length) * box.size * box.lineSpacing;
}

export function newTextBox(
  given: Pick<TextBox, "id" | "x" | "y" | "width" | "text" | "lines"> & Partial<TextBox>,
): TextBox {
  const box: TextBox = { kind: "text", tilt: 0, height: 0, ...TEXT_DEFAULTS, ...given };
  return { ...box, height: textHeight(box) };
}

/** A blank page to stand at `index`: it takes the paper of the page before it (PRD FR-16). */
export function newPage(book: Book, index: number, id: string): Page {
  const paper = (book.pages[index - 1] ?? book.pages[index])?.paper ?? FIRST_PAPER;
  return { id, bookId: book.id, paper, items: [] };
}

export function newBook({ title, now, makeId }: { title: string; now: number; makeId: () => string }): Book {
  const id = makeId();
  return {
    id,
    title,
    pages: Array.from({ length: NEW_BOOK_PAGES }, () => ({ id: makeId(), bookId: id, paper: FIRST_PAPER, items: [] })),
    cutouts: [],
    lastPage: 0,
    createdAt: now,
    openedAt: now,
    backedUpAt: null,
    changedSinceBackup: [],
    schemaVersion: SCHEMA_VERSION,
  };
}
