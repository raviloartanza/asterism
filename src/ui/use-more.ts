import { useLayoutEffect, useRef } from "react";

/**
 * Says on what holds a row on which side more of it follows, where it is longer than its room
 * and slides sideways, as on a narrow phone.
 */
export function useMore<T extends HTMLElement>() {
  const row = useRef<T>(null);
  useLayoutEffect(() => {
    const element = row.current!;
    const look = () => {
      const left = element.scrollLeft > 1;
      const right = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      element.parentElement!.dataset.more = [left && "left", right && "right"].filter(Boolean).join(" ");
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
