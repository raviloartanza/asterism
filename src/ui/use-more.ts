import { useLayoutEffect, useRef } from "react";

/**
 * Says on which side more follows of what is longer than its room: on what holds a row that
 * slides sideways, as on a narrow phone, and on an upright one itself, as the rail in a low window.
 */
export function useMore<T extends HTMLElement>(upright = false) {
  const row = useRef<T>(null);
  useLayoutEffect(() => {
    const element = row.current!;
    const look = () => {
      const [at, room, all] = upright
        ? [element.scrollTop, element.clientHeight, element.scrollHeight]
        : [element.scrollLeft, element.clientWidth, element.scrollWidth];
      const [back, on] = upright ? ["up", "down"] : ["left", "right"];
      const told = upright ? element : element.parentElement!;
      told.dataset.more = [at > 1 && back, at + room < all - 1 && on].filter(Boolean).join(" ");
    };
    look();
    element.addEventListener("scroll", look, { passive: true });
    const sizes = window.ResizeObserver ? new ResizeObserver(look) : null;
    sizes?.observe(element);
    return () => {
      element.removeEventListener("scroll", look);
      sizes?.disconnect();
    };
  });
  return row;
}
