"use client";

/**
 * Something taken off the screen leaves as softly as it came: a picture of it, which is nothing
 * to anyone, stays where it stood and fades (DESIGN.md, Motion).
 */
import { useLayoutEffect, type RefObject } from "react";
import { durationOf } from "./dock";

export function useGhost(element: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const made = element.current!;
    return () => {
      // What goes with a panel that has left has been seen leaving already.
      if (made.closest("[data-leaving]")) return;
      // Measured while it is still in the page, and so is how far its rows had been slid.
      const { left, top, width, height } = made.getBoundingClientRect();
      const slid = [made, ...made.querySelectorAll<HTMLElement>("*")].map((one) => [one.scrollLeft, one.scrollTop]);
      queueMicrotask(() => {
        // Still there: it was not taken away.
        if (made.isConnected) return;
        const ghost = made.cloneNode(true) as HTMLElement;
        for (const one of [ghost, ...ghost.querySelectorAll("[role], [aria-live]")]) {
          one.removeAttribute("role");
          one.removeAttribute("aria-live");
        }
        ghost.setAttribute("data-ghost", "");
        ghost.setAttribute("aria-hidden", "true");
        ghost.inert = true;
        Object.assign(ghost.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
        document.body.append(ghost);
        for (const [i, one] of [ghost, ...ghost.querySelectorAll<HTMLElement>("*")].entries()) {
          const [x, y] = slid[i] ?? [0, 0];
          if (x) one.scrollLeft = x;
          if (y) one.scrollTop = y;
        }
        window.setTimeout(() => ghost.remove(), durationOf("--duration-panel-close") || 200);
      });
    };
  }, [element]);
}
