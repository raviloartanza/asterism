import { useLayoutEffect, useRef } from "react";
import { ghostOf, useGhost } from "./use-ghost";

/** Where the bar goes, and the point of it that stands toward its item: what it grows out of. */
export type Stand = (size: { width: number; height: number }) => { x: number; y: number; origin?: string };

/**
 * Puts the bar it gives a ref for where `stand` says for its size; or, on a phone, at its one
 * place above what is at the foot of the window: the dock, or the keyboard. One that takes the
 * dock's place (`over`) stands at the foot itself. A bar taken away goes softly, and so does
 * one that moves to another place as the room changes (`layout`).
 */
export function useBarPlace(stand: Stand | null, layout = "", over = false) {
  const bar = useRef<HTMLDivElement>(null);
  const laid = useRef(layout);
  useGhost(bar);
  useLayoutEffect(() => {
    const element = bar.current!;
    if (laid.current !== layout) {
      laid.current = layout;
      // Before it is moved: it is seen to go from where it was.
      ghostOf(element)?.();
    }
    if (stand) {
      const { x, y, origin } = stand({ width: element.offsetWidth, height: element.offsetHeight });
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
      element.style.bottom = "";
      element.style.transformOrigin = origin ?? "";
      return;
    }
    // Docked, it grows out of the foot of the window.
    element.style.transformOrigin = "50% 100%";
    const view = window.visualViewport;
    const place = () => {
      const keyboard = view ? window.innerHeight - view.height - view.offsetTop : 0;
      const dock = (!over && document.querySelector(".dock")?.getBoundingClientRect().top) || window.innerHeight;
      element.style.left = element.style.top = "";
      element.style.bottom = `${(keyboard > 80 ? keyboard : window.innerHeight - dock) + 8}px`;
    };
    place();
    view?.addEventListener("resize", place);
    view?.addEventListener("scroll", place);
    return () => {
      view?.removeEventListener("resize", place);
      view?.removeEventListener("scroll", place);
    };
  });
  return bar;
}
