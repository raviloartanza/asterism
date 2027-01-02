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
import type { Editing } from "@/page/use-editing";
import type { BookStore } from "@/store/book-store";
import { markUsed, wasUsed } from "@/ui/tool-used";
import type { Draw } from "./use-draw";

export type Panel = "properties" | "pages" | "photos" | "stickers" | null;
/** The page overview, the photos, and the stickers are catalogues (DESIGN.md, Layout). */
export const kindOf = (panel: Panel) => (panel === null ? null : panel === "properties" ? "properties" : "catalogue");
/** A tool that waits for the page: Write for one text box, Draw until "Done". */
export type Tool = "write" | "draw" | null;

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
  jump,
  live,
  tool,
  setTool,
  draw,
}: {
  store: BookStore;
  book: Book;
  editing: Editing;
  /** The indices of the pages in view. */
  inView: number[];
  /** Brings a page into view at once, and by turning to it. */
  show: (index: number) => void;
  jump: (index: number) => void;
  live: boolean;
  /** The tool in use, held by the view: the turning of the pages is told of it too. */
  tool: Tool;
  setTool: (tool: Tool) => void;
  /** What the drawing tools do. */
  draw: Draw;
}) {
  const [panel, openPanel] = useState<Panel>(null);
  /** Taken by the keyboard, which the line above the dock then speaks to. */
  const [keyed, setKeyed] = useState(false);
  const [used, setWritten] = useState(() => wasUsed("write"));
  /** Whether Draw was used before: its line is then not said again. */
  const [drew, setDrew] = useState(() => wasUsed("draw"));
  if (tool === "draw" && !drew && draw.made()) setDrew(true);
  useEffect(() => {
    if (drew) markUsed("draw");
  }, [drew]);
  /** A box that has just been begun: it ends the tool's one use. */
  const began = editing.selection?.fresh ? editing.selection.itemId : null;
  const [seenBegun, setSeenBegun] = useState(began);
  if (began !== seenBegun) {
    setSeenBegun(began);
    if (began && tool) {
      setTool(null);
      setWritten(true);
    }
  }
  useEffect(() => {
    if (used) markUsed("write");
  }, [used]);
  /** "Done": Draw is put away, and what it made is selected. */
  const { made: drawingMade, end: endDrawing } = draw;
  const doneDrawing = useCallback(() => {
    const made = drawingMade();
    flushSync(() => {
      setTool(null);
      // *Line*, opened for the tool, goes with it.
      openPanel(null);
    });
    endDrawing();
    // Its focus selects it; where its page is not in view, the keyboard goes back to Draw.
    const item = made && document.querySelector<HTMLElement>(`[data-item="${made.itemId}"]`);
    (item ?? document.querySelector<HTMLElement>('[data-tool="draw"]'))?.focus({ preventScroll: true });
  }, [drawingMade, endDrawing, setTool]);
  useEffect(() => {
    if (!tool) return;
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (tool === "draw") return doneDrawing();
      setTool(null);
      // From the page the keyboard was sent to, back to the piece it came from.
      if (document.activeElement?.closest("[data-page]")) document.querySelector<HTMLElement>('[data-tool="write"]')?.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [tool, setTool, doneDrawing]);
  /** The page last written on, chosen, or picked in a panel. */
  const [last, setLast] = useState<string | null>(null);
  /** A page just taken out, to be put back from the notice. */
  const [removed, setRemoved] = useState<{ page: Page; index: number } | null>(null);
  /** What the notice says is over with the panel it stood in. */
  const setPanel = useCallback((next: Panel) => {
    openPanel(next);
    if (next !== "pages") setRemoved(null);
  }, []);
  const selected = editing.selection?.pageId ?? null;
  const [lastSelected, setLastSelected] = useState(selected);
  if (selected !== lastSelected) {
    setLastSelected(selected);
    if (selected) setLast(selected);
  }

  /** The page a tool acts on: the one last used, while it is in view, else the first in view. */
  const current = inView.find((index) => book.pages[index].id === last) ?? inView[0];

  const latest = useRef({ editing, inView, show, jump, current });
  useLayoutEffect(() => {
    latest.current = { editing, inView, show, jump, current };
  });

  /** Takes the latest change back, or does it again, and goes where it can be seen. */
  const travel = useCallback(
    (back: boolean) => {
      // What is being written is put into the book first; what is chosen stays chosen.
      flushSync(() => latest.current.editing.finish(true));
      const before = store.book()!;
      const command = taken(() => (back ? store.undo() : store.redo()));
      if (!command) return;
      const touched = pagesTouched(command, before, store.book()!);
      const away = touched.length > 0 && !touched.some((index) => latest.current.inView.includes(index));
      const chosen = latest.current.editing.current();
      const left =
        chosen && store.book()!.pages.find((page) => page.id === chosen.pageId)?.items.some((item) => item.id === chosen.itemId);
      // Unless it was taken away, or the book turns to where the change is.
      if (chosen && (away || !left)) latest.current.editing.finish();
      if (away) latest.current.show(touched[0]);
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
    choose: (index: number) => setLast(book.pages[index].id),
    travel,

    tool,
    /** What the tool in use waits for, until it was used once; else nothing. */
    waiting:
      tool === "write" && !used
        ? keyed
          ? ("keys" as const)
          : ("pointer" as const)
        : tool === "draw" && !drew
          ? ("draw" as const)
          : null,
    putDown: () => setTool(null),

    /**
     * Takes Write up, or puts it away. By the keyboard it hands the keyboard to the page,
     * where Enter writes.
     */
    write(byKeys: boolean) {
      if (tool === "write") return setTool(null);
      flushSync(() => latest.current.editing.finish());
      setKeyed(byKeys);
      flushSync(() => setTool("write"));
      if (byKeys) document.querySelector<HTMLElement>(`[data-page="${pageNow().id}"]`)?.focus();
    },

    /**
     * Takes Draw up, for a drawing of its own or for one there is, and hands the keyboard to
     * the tool in use.
     */
    takeDraw(into?: { pageId: string; itemId: string }) {
      flushSync(() => latest.current.editing.finish());
      draw.begin();
      if (into) draw.resume(into.pageId, into.itemId);
      flushSync(() => {
        setPanel(null);
        setTool("draw");
      });
      document.querySelector<HTMLElement>(`[data-piece="tool-${draw.settings.tool}"]`)?.focus({ preventScroll: true });
    },
    doneDrawing,

    setPaper(paper: Paper) {
      store.apply({ type: "set-paper", pageId: pageNow().id, paper });
    },

    /** The paper of the page the panel acts on, for every page: one step to take back. */
    paperAll() {
      const { paper } = pageNow();
      store.apply({ type: "set-papers", papers: store.book()!.pages.map((page) => ({ pageId: page.id, paper })) });
    },

    /** Adds a page after one, with its paper, and turns to it. */
    add(after: number) {
      const made = store.book()!;
      const page = newPage(made, after + 1, crypto.randomUUID());
      if (!taken(() => store.apply({ type: "add-page", page, index: after + 1 }))) return null;
      setRemoved(null);
      setLast(page.id);
      latest.current.jump(after + 1);
      return page.id;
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

    /** A page is pressed in the overview: the book turns to it, and the overview stays. */
    go(index: number) {
      latest.current.editing.finish();
      setLast(store.book()!.pages[index].id);
      latest.current.jump(index);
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
