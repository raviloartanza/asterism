/**
 * Every change to a book is one of these. Applying one gives the changed book and the
 * command that takes the change back; a command that does not fit changes nothing.
 */
import type { Constellation } from "./constellation";
import { readConstellation, readCutout, readItem, readPage, readPaper } from "./schema";
import { cleanTitle } from "./title";
import { MAX_CUTOUTS, MAX_PAGES, PAGE_INK_POINTS, PAGE_ITEMS, PAGE_POINTS, placesOf, type Book, type Cutout, type Item, type Page, type Paper } from "./types";

export type Command =
  | { type: "set-title"; title: string }
  /** Puts the figure on a book that has none; null takes it off again, as the undo does. */
  | { type: "set-constellation"; constellation: Constellation | null }
  | { type: "add-item"; pageId: string; item: Item; index?: number }
  | { type: "change-item"; pageId: string; item: Item }
  | { type: "remove-item"; pageId: string; itemId: string }
  /** An item to another place in the drawing order: brought forward or sent back. */
  | { type: "order-item"; pageId: string; itemId: string; to: number }
  | { type: "set-paper"; pageId: string; paper: Paper }
  /** The paper of several pages at once, "Use for all pages": one step for undo. */
  | { type: "set-papers"; papers: { pageId: string; paper: Paper }[] }
  | { type: "add-page"; page: Page; index: number }
  /** Several changes made as one and taken back as one: all of them, or none. */
  | { type: "batch"; commands: Command[] }
  | { type: "remove-page"; pageId: string }
  | { type: "move-page"; pageId: string; to: number }
  /** A cut-out made, renamed, or put in or out of "My stickers". */
  | { type: "set-cutout"; cutout: Cutout; index?: number }
  | { type: "remove-cutout"; id: string };

export type Applied = { book: Book; undo: Command | null };

type Made = { pages?: Page[]; cutouts?: Cutout[]; title?: string; constellation?: Constellation; undo: Command } | null;

export function applyCommand(book: Book, command: Command): Applied {
  if (command.type === "batch") return applyAll(book, command.commands);
  const made = change(book, command);
  if (!made) return { book, undo: null };
  const { undo, ...changed } = made;
  return { book: { ...book, ...changed }, undo };
}

function applyAll(book: Book, commands: Command[]): Applied {
  let next = book;
  const undone: Command[] = [];
  for (const command of commands) {
    const { book: changed, undo } = applyCommand(next, command);
    if (!undo) return { book, undo: null };
    next = changed;
    undone.unshift(undo);
  }
  return undone.length ? { book: next, undo: { type: "batch", commands: undone } } : { book, undo: null };
}

/**
 * The pages a change is seen on, by where they are once it is made; for a page that is gone,
 * the place it had. An undo goes to one of them when none of them is in view.
 */
export function pagesTouched(command: Command, before: Book, after: Book): number[] {
  if (command.type === "batch") return [...new Set(command.commands.flatMap((one) => pagesTouched(one, before, after)))];
  if (["set-title", "set-constellation", "set-cutout", "remove-cutout"].includes(command.type)) return [];
  const paged = command as Extract<Command, { type: "set-papers" | "add-page" | "add-item" }>;
  const ids =
    paged.type === "set-papers"
      ? paged.papers.map(({ pageId }) => pageId)
      : [paged.type === "add-page" ? paged.page.id : paged.pageId];
  return ids.flatMap((id) => {
    const now = after.pages.findIndex((page) => page.id === id);
    if (now >= 0) return [now];
    const was = before.pages.findIndex((page) => page.id === id);
    return was < 0 ? [] : [Math.min(was, after.pages.length - 1)];
  });
}

/** The places drawn on a page: all of them, and those of ink. */
function placesOn(items: Item[]) {
  let all = 0;
  let ink = 0;
  for (const item of items) {
    if (item.kind !== "drawing") continue;
    all += placesOf(item.strokes);
    ink += placesOf(item.strokes.filter((stroke) => stroke.tool !== "eraser"));
  }
  return { all, ink };
}

/** Whether a page with these items is still one the schema reads back. */
function holds(before: Item[], after: Item[]) {
  if (after.length > PAGE_ITEMS) return false;
  // Only a change that adds drawing is counted: every other leaves the page as it was.
  if (after.every((item) => item.kind !== "drawing" || before.includes(item))) return true;
  const [was, now] = [placesOn(before), placesOn(after)];
  return now.all <= PAGE_POINTS && (now.ink <= was.ink || now.ink <= PAGE_INK_POINTS);
}

const inRange = (index: number, last: number) => Number.isInteger(index) && index >= 0 && index <= last;

function change(book: Book, command: Exclude<Command, { type: "batch" }>): Made {
  const { pages } = book;

  if (command.type === "set-title") {
    // Only a title as it is kept: tidied, and no longer than the field allows.
    if (command.title === book.title || command.title !== cleanTitle(command.title)) return null;
    return { title: command.title, undo: { type: "set-title", title: book.title } };
  }

  if (command.type === "set-constellation") {
    const figure = command.constellation;
    // The figure stays on the cover for good: only the undo of its joining takes it off.
    if (figure ? book.constellation || !readConstellation(figure).ok : !book.constellation) return null;
    return {
      constellation: figure ?? undefined,
      undo: { type: "set-constellation", constellation: book.constellation ?? null },
    };
  }

  if (command.type === "add-page") {
    const { page, index } = command;
    const fits =
      pages.length < MAX_PAGES &&
      inRange(index, pages.length) &&
      page.bookId === book.id &&
      !pages.some((other) => other.id === page.id) &&
      readPage(page).ok;
    if (!fits) return null;
    return { pages: pages.toSpliced(index, 0, page), undo: { type: "remove-page", pageId: page.id } };
  }

  if (command.type === "set-papers") {
    if (!command.papers.every(({ paper }) => readPaper(paper).ok)) return null;
    const wanted = new Map(command.papers.map(({ pageId, paper }) => [pageId, paper]));
    const before: { pageId: string; paper: Paper }[] = [];
    const next = pages.map((page) => {
      const paper = wanted.get(page.id);
      if (!paper || (paper.kind === page.paper.kind && paper.tone === page.paper.tone)) return page;
      before.push({ pageId: page.id, paper: page.paper });
      return { ...page, paper };
    });
    return before.length ? { pages: next, undo: { type: "set-papers", papers: before } } : null;
  }

  if (command.type === "set-cutout" || command.type === "remove-cutout") return changeCutouts(book.cutouts, command);

  const at = pages.findIndex((page) => page.id === command.pageId);
  if (at < 0) return null;
  const page = pages[at];
  const withPage = (changed: Page) => pages.with(at, changed);

  switch (command.type) {
    case "remove-page":
      if (pages.length === 1) return null;
      return { pages: pages.toSpliced(at, 1), undo: { type: "add-page", page, index: at } };

    case "move-page":
      if (command.to === at || !inRange(command.to, pages.length - 1)) return null;
      return {
        pages: pages.toSpliced(at, 1).toSpliced(command.to, 0, page),
        undo: { type: "move-page", pageId: page.id, to: at },
      };

    case "set-paper":
      if (!readPaper(command.paper).ok) return null;
      return {
        pages: withPage({ ...page, paper: command.paper }),
        undo: { type: "set-paper", pageId: page.id, paper: page.paper },
      };

    case "add-item": {
      const index = command.index ?? page.items.length;
      const fits =
        inRange(index, page.items.length) &&
        !page.items.some((item) => item.id === command.item.id) &&
        readItem(command.item).ok;
      const items = page.items.toSpliced(index, 0, command.item);
      if (!fits || !holds(page.items, items)) return null;
      return {
        pages: withPage({ ...page, items }),
        undo: { type: "remove-item", pageId: page.id, itemId: command.item.id },
      };
    }

    case "change-item": {
      const index = page.items.findIndex((item) => item.id === command.item.id);
      if (index < 0 || !readItem(command.item).ok) return null;
      const items = page.items.with(index, command.item);
      if (!holds(page.items, items)) return null;
      return {
        pages: withPage({ ...page, items }),
        undo: { type: "change-item", pageId: page.id, item: page.items[index] },
      };
    }

    case "order-item": {
      const index = page.items.findIndex((item) => item.id === command.itemId);
      if (index < 0 || command.to === index || !inRange(command.to, page.items.length - 1)) return null;
      return {
        pages: withPage({ ...page, items: page.items.toSpliced(index, 1).toSpliced(command.to, 0, page.items[index]) }),
        undo: { type: "order-item", pageId: page.id, itemId: command.itemId, to: index },
      };
    }

    case "remove-item": {
      const index = page.items.findIndex((item) => item.id === command.itemId);
      if (index < 0) return null;
      return {
        pages: withPage({ ...page, items: page.items.toSpliced(index, 1) }),
        undo: { type: "add-item", pageId: page.id, item: page.items[index], index },
      };
    }
  }
}

function changeCutouts(cutouts: Cutout[], command: Extract<Command, { type: "set-cutout" | "remove-cutout" }>): Made {
  if (command.type === "remove-cutout") {
    const index = cutouts.findIndex((cutout) => cutout.id === command.id);
    if (index < 0) return null;
    return { cutouts: cutouts.toSpliced(index, 1), undo: { type: "set-cutout", cutout: cutouts[index], index } };
  }
  const { cutout } = command;
  if (!readCutout(cutout).ok) return null;
  const at = cutouts.findIndex((other) => other.id === cutout.id);
  if (at >= 0) {
    const was = cutouts[at];
    return JSON.stringify(was) === JSON.stringify(cutout) ? null : { cutouts: cutouts.with(at, cutout), undo: { type: "set-cutout", cutout: was } };
  }
  const index = command.index ?? cutouts.length;
  if (cutouts.length >= MAX_CUTOUTS || !inRange(index, cutouts.length)) return null;
  return { cutouts: cutouts.toSpliced(index, 0, cutout), undo: { type: "remove-cutout", id: cutout.id } };
}
