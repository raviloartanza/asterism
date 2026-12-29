"use client";

/**
 * What the tools of the open book do (PRD FR-16, FR-17, FR-20): which one is in use, which
 * page it acts on, and the changes it makes, each a command of the book store.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { pagesTouched } from "@/book/commands";
import { newPage } from "@/book/new";
import { MAX_PAGES, type Book, type Page, type Paper } from "@/book/types";
import { nextPlace, type Editing } from "@/page/use-editing";
import type { BookStore } from "@/store/book-store";

export type Panel = "properties" | "pages" | null;

/** Makes a change the view has taken in when this returns, so that it can go to a page of it. */
function taken<T>(change: () => T): T {
  let made!: T;
  flushSync(() => {
    made = change();
  });
  return made;
}

/** A field that has its own way of taking back what was typed. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA)$/.test(target.tagName));

export function useTools({
  store,
  book,
  editing,
  inView,
  show,
  live,
}: {
  store: BookStore;
  book: Book;
  editing: Editing;
  /** The indices of the pages in view. */
  inView: number[];
  /** Brings a page into view. */
  show: (index: number) => void;
  live: boolean;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  /** The page last written on, chosen, or picked in a panel. */
  const [used, setUsed] = useState<string | null>(null);
  /** A page just taken out, to be put back from the notice. */
  const [removed, setRemoved] = useState<{ page: Page; index: number } | null>(null);
  const selected = editing.selection?.pageId ?? null;
  const [lastSelected, setLastSelected] = useState(selected);
  if (selected !== lastSelected) {
    setLastSelected(selected);
    if (selected) setUsed(selected);
  }

  /** The page a tool acts on: the one last used, while it is in view, else the first in view. */
  const current = inView.find((index) => book.pages[index].id === used) ?? inView[0];

  const latest = useRef({ editing, inView, show, current });
  useLayoutEffect(() => {
    latest.current = { editing, inView, show, current };
  });

  /** Takes the latest change back, or does it again, and goes where it can be seen. */
  const travel = useCallback(
    (back: boolean) => {
      flushSync(() => latest.current.editing.finish());
      const before = store.book()!;
      const command = taken(() => (back ? store.undo() : store.redo()));
      if (!command) return;
      const touched = pagesTouched(command, before, store.book()!);
      if (touched.length && !touched.some((index) => latest.current.inView.includes(index))) latest.current.show(touched[0]);
    },
    [store],
  );

  useEffect(() => {
    if (!live) return;
    const key = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || typing(event.target)) return;
      const letter = event.key.toLowerCase();
      if (letter !== "z" && !(letter === "y" && event.ctrlKey)) return;
      event.preventDefault();
      travel(letter === "z" && !event.shiftKey);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [live, travel]);

  const pageNow = () => store.book()!.pages[latest.current.current];

  return {
    panel,
    setPanel,
    current,
    choose: (index: number) => setUsed(book.pages[index].id),
    travel,

    /** Starts a text box on the page the tools act on, with the keyboard in it. */
    write() {
      flushSync(() => latest.current.editing.finish());
      const page = pageNow();
      flushSync(() => latest.current.editing.write(page.id, nextPlace(page), true));
    },

    setPaper(paper: Paper) {
      store.apply({ type: "set-paper", pageId: pageNow().id, paper });
    },

    /** The paper of the page the panel acts on, for every page: one step to take back. */
    paperAll() {
      const { paper } = pageNow();
      store.apply({ type: "set-papers", papers: store.book()!.pages.map((page) => ({ pageId: page.id, paper })) });
    },

    /** Adds a page after the one the tools act on, and goes to it. */
    add() {
      const made = store.book()!;
      const at = latest.current.current + 1;
      const page = newPage(made, at, crypto.randomUUID());
      if (!taken(() => store.apply({ type: "add-page", page, index: at }))) return;
      setRemoved(null);
      setUsed(page.id);
      show(at);
    },

    move(pageId: string, to: number) {
      store.apply({ type: "move-page", pageId, to });
      setRemoved(null);
    },

    remove(pageId: string) {
      latest.current.editing.finish();
      const pages = store.book()!.pages;
      const index = pages.findIndex((page) => page.id === pageId);
      if (index >= 0 && store.apply({ type: "remove-page", pageId })) setRemoved({ page: pages[index], index });
    },

    /** The number the page just taken out had, or null. */
    removedNumber: removed && removed.index + 1,
    putBack() {
      if (removed) store.apply({ type: "add-page", ...removed });
      setRemoved(null);
    },
    dismissRemoval: () => setRemoved(null),

    go(index: number) {
      setPanel(null);
      setRemoved(null);
      setUsed(store.book()!.pages[index].id);
      show(index);
    },

    /** Carries the text that did not fit to the top of the next page, adding one at the end. */
    carryOn() {
      const { selection } = latest.current.editing;
      if (!selection) return;
      const made = store.book()!;
      const at = made.pages.findIndex((page) => page.id === selection.pageId) + 1;
      if (at === made.pages.length) {
        if (made.pages.length >= MAX_PAGES) return;
        taken(() => store.apply({ type: "add-page", page: newPage(made, at, crypto.randomUUID()), index: at }));
      }
      // In the press itself, so that a phone keeps its keyboard up.
      flushSync(() => {
        latest.current.editing.carryOn(store.book()!.pages[at].id);
        if (!latest.current.inView.includes(at)) latest.current.show(at);
      });
    },
  };
}
