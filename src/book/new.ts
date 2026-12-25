import { NEW_BOOK_PAGES, SCHEMA_VERSION, type Book, type Model, type Paper, type TextBox } from "./types";

export const FIRST_PAPER: Record<Model, Paper> = {
  linen: { kind: "plain", tone: "white" },
  leather: { kind: "lined", tone: "white" },
  flannel: { kind: "dotted", tone: "white" },
  kraft: { kind: "kraft", tone: "kraft" },
  marbled: { kind: "plain", tone: "white" },
  ring: { kind: "squared", tone: "white" },
  patchwork: { kind: "gingham", tone: "sky" },
  board: { kind: "plain", tone: "white" },
};

/** What a text box is like until the font menu changes it (DESIGN.md, Typography). */
export const TEXT_DEFAULTS = {
  typeface: "caveat",
  size: 44,
  weight: 400,
  italic: false,
  underline: false,
  colour: "black",
  align: "left",
  lineSpacing: 1.25,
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

export function newBook({
  model,
  title,
  now,
  makeId,
}: {
  model: Model;
  title: string;
  now: number;
  makeId: () => string;
}): Book {
  const id = makeId();
  return {
    id,
    title,
    model,
    pages: Array.from({ length: NEW_BOOK_PAGES }, () => ({
      id: makeId(),
      bookId: id,
      paper: FIRST_PAPER[model],
      items: [],
    })),
    lastPage: 0,
    mostFilledPages: 0,
    createdAt: now,
    openedAt: now,
    backedUpAt: null,
    changedSinceBackup: [],
    isExample: false,
    schemaVersion: SCHEMA_VERSION,
  };
}
