"use client";

/**
 * The way from the closed book to the open one and back, beside the browser: the open book is
 * a step of its own in the history, without an address, so that Back closes it (PRD FR-04).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Constellation } from "@/book/constellation";
import type { Session, VisitorBook } from "@/store/visitor-book";
import type { BookHandle, BookView } from "./book-view";

/** A figure just finished on the cover, to be kept as the book is opened by it. */
export type Made = {
  constellation: Constellation;
  /** Ends with the wave of light: the open book is built after it, so that nothing halts it. */
  gilded: Promise<void>;
  /** The wave is the 3D book's to run, as the start of the opening. */
  byScene: boolean;
  /** The book could not be taken: the figure was not kept. */
  lost: () => void;
};

/** The keys that cut a wait short, as a click or a tap does (DESIGN.md, Motion). */
const CUTS = new Set(["Enter", " ", "Escape"]);

/** The closed book holds still for `ms`: while the great wave goes out over the sky. */
export const holdStill = (ms: number) =>
  new Promise<void>((resolve) => {
    const over = () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", over, true);
      window.removeEventListener("keydown", pressed, true);
      resolve();
    };
    const pressed = (event: KeyboardEvent) => {
      if (CUTS.has(event.key) && !event.repeat) over();
    };
    const timer = setTimeout(over, ms);
    window.addEventListener("pointerdown", over, true);
    window.addEventListener("keydown", pressed, true);
  });

/** "opening" and "closing" are the two ways between the two views: a movement, or a cross-fade. */
export type At = "closed" | "opening" | "open" | "closing";

export function useBookPath(visitor: VisitorBook) {
  const [at, setAt] = useState<At>("closed");
  /** The book taken to be changed, and what shows it, fetched when first asked for. */
  const [opened, setOpened] = useState<{
    session: Session;
    View: typeof BookView;
    /** The figure the opening is to gild. */
    gilding: Constellation | null;
  } | null>(null);
  /** The open book could not be fetched. */
  const [stalled, setStalled] = useState(false);
  const now = useRef<At>("closed");
  /** One attempt at opening; a way back leaves it behind. */
  const attempt = useRef(0);
  const openBook = useRef<BookHandle>(null);

  const go = useCallback((next: At) => {
    now.current = next;
    setAt(next);
  }, []);

  const open = useCallback(async (made?: Made) => {
    if (now.current !== "closed") return;
    const own = ++attempt.current;
    go("opening");
    setStalled(false);
    window.history.pushState({ ...window.history.state, asterism: "book" }, "");
    const [session, view] = await Promise.all([
      made ? visitor.join(made.constellation) : visitor.hold(),
      import("./book-view").catch(() => null),
      made?.gilded,
    ]);
    if (made && typeof session === "string") made.lost();
    if (own !== attempt.current) return;
    if (typeof session === "string" || !view) {
      go("closed");
      if (typeof session !== "string") void visitor.settle();
      setStalled(!view);
      if (window.history.state?.asterism === "book") window.history.back();
      return;
    }
    session.opened();
    setOpened({ session, View: view.BookView, gilding: made?.byScene ? made.constellation : null });
  }, [visitor, go]);

  const leave = useCallback(() => {
    if (now.current === "open") {
      openBook.current?.settle();
      void visitor.settle();
      go("closing");
    } else if (now.current === "opening") {
      if (openBook.current?.underway()) {
        // The movement turns round where it is.
        void visitor.settle();
        go("closing");
        openBook.current.turn("close");
        return;
      }
      attempt.current++;
      setOpened(null);
      go("closed");
      void visitor.settle();
    }
  }, [visitor, go]);

  // A reload with the book open lands on the closed book: the history goes back there with it,
  // so that Back does not have a step to take that shows nothing.
  useEffect(() => {
    if (window.history.state?.asterism !== "book") return;
    window.history.replaceState({ ...window.history.state, asterism: "closed" }, "");
    window.history.back();
  }, []);

  useEffect(() => {
    const moved = (event: PopStateEvent) => {
      if (event.state?.asterism !== "book") return leave();
      // Forward again while it is closing: the movement turns back to the open book.
      if (now.current === "closing" && openBook.current?.underway()) {
        go("opening");
        openBook.current.turn("open");
      }
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, [leave, go]);

  /** The close button: the same road as the browser's Back. */
  const close = useCallback(() => {
    if (window.history.state?.asterism === "book") window.history.back();
    else leave();
  }, [leave]);

  /** The open book has something to show. */
  const ready = useCallback(() => {
    if (now.current === "opening") go("open");
  }, [go]);

  /** The open book has gone. */
  const gone = useCallback(() => {
    if (now.current !== "closing") return;
    setOpened(null);
    go("closed");
  }, [go]);

  const unstall = useCallback(() => setStalled(false), []);

  return { at, opened, stalled, unstall, openBook, open, close, ready, gone };
}
