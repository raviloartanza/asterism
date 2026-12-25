/**
 * Every change to a book is one of these. Applying one gives the changed book and the
 * command that takes the change back; a command that does not fit changes nothing.
 */
import type { Constellation } from "./constellation";
import { filledPages } from "./filled";
import { readConstellation, readItem, readPage, readPaper } from "./schema";
import { cleanTitle } from "./title";
import { MAX_PAGES, type Book, type Item, type Page, type Paper } from "./types";

export type Command =
  | { type: "set-title"; title: string }
  /** Puts the figure on a book that has none; null takes it off again, as the undo does. */
  | { type: "set-constellation"; constellation: Constellation | null }
  | { type: "add-item"; pageId: string; item: Item; index?: number }
  | { type: "change-item"; pageId: string; item: Item }
  | { type: "remove-item"; pageId: string; itemId: string }
  | { type: "set-paper"; pageId: string; paper: Paper }
  | { type: "add-page"; page: Page; index: number }
  | { type: "remove-page"; pageId: string }
  | { type: "move-page"; pageId: string; to: number };

export type Applied = { book: Book; undo: Command | null };

type Made = { pages?: Page[]; title?: string; constellation?: Constellation; undo: Command } | null;

export function applyCommand(book: Book, command: Command): Applied {
  const made = change(book, command);
  if (!made) return { book, undo: null };
  const { undo, ...changed } = made;
  const next = { ...book, ...changed };
  return {
    book: { ...next, mostFilledPages: Math.max(book.mostFilledPages, filledPages(next)) },
    undo,
  };
}

const inRange = (index: number, last: number) => Number.isInteger(index) && index >= 0 && index <= last;

function change(book: Book, command: Command): Made {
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
      if (!fits) return null;
      return {
        pages: withPage({ ...page, items: page.items.toSpliced(index, 0, command.item) }),
        undo: { type: "remove-item", pageId: page.id, itemId: command.item.id },
      };
    }

    case "change-item": {
      const index = page.items.findIndex((item) => item.id === command.item.id);
      if (index < 0 || !readItem(command.item).ok) return null;
      return {
        pages: withPage({ ...page, items: page.items.with(index, command.item) }),
        undo: { type: "change-item", pageId: page.id, item: page.items[index] },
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
