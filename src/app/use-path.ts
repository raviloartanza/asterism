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
      window.history.pushState({ ...window.history.state, foldlore: "book" }, "");
    }
    now.current = next;
    setPath(next);
  }, []);

  useEffect(() => {
    const back = (event: PopStateEvent) => {
      if (event.state?.foldlore !== "book") send({ type: "back" });
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [send]);

  /** The close control: the same road as the browser's Back. */
  const leave = useCallback(() => {
    if (window.history.state?.foldlore === "book") window.history.back();
    else send({ type: "back" });
  }, [send]);

  return { path, send, leave };
}
