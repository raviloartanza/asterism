"use client";

/**
 * The book's way off the shelf and back (path.ts) beside the browser: taking a book is a step
 * of its own in the history, so that Back leads to the shelf from every point of the way.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { atShelf, step, type Move, type Step } from "./path";

export function usePath() {
  const [path, setPath] = useState<Step>(atShelf);
  const now = useRef<Step>(atShelf);

  const send = useCallback((move: Move) => {
    const was = now.current;
    const next = step(was, move);
    if (next === was) return;
    if (was.at === "shelf" && next.at === "pulling") {
      window.history.pushState({ ...window.history.state, asterism: "book" }, "");
    }
    now.current = next;
    setPath(next);
  }, []);

  // A reload with a book off the shelf lands at the shelf: the history goes back there with
  // it, so that Back does not have a step to take that shows nothing.
  useEffect(() => {
    if (window.history.state?.asterism !== "book") return;
    window.history.replaceState({ ...window.history.state, asterism: "shelf" }, "");
    window.history.back();
  }, []);

  useEffect(() => {
    const back = (event: PopStateEvent) => {
      if (event.state?.asterism !== "book") send({ type: "back" });
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [send]);

  /** The close control: the same road as the browser's Back. */
  const leave = useCallback(() => {
    if (window.history.state?.asterism === "book") window.history.back();
    else send({ type: "back" });
  }, [send]);

  /** The book in hand is no more: the shelf at once, the history as Back would leave it. */
  const gone = useCallback(() => {
    send({ type: "removed" });
    if (window.history.state?.asterism === "book") window.history.back();
  }, [send]);

  return { path, send, leave, gone };
}
