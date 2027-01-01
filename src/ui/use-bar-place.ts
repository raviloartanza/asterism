import { useLayoutEffect, useRef } from "react";

export type Stand = (size: { width: number; height: number }) => { x: number; y: number };

/**
 * Puts the bar it gives a ref for where `stand` says for its size; or, on a phone, at its one
 * place above what is at the foot of the window: the dock, or the keyboard.
 */
export function useBarPlace(stand: Stand | null) {
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = bar.current!;
    if (stand) {
      const { x, y } = stand({ width: element.offsetWidth, height: element.offsetHeight });
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
      element.style.bottom = "";
      return;
    }
    const view = window.visualViewport;
    const place = () => {
      const keyboard = view ? window.innerHeight - view.height - view.offsetTop : 0;
      const dock = document.querySelector(".dock")?.getBoundingClientRect().top ?? window.innerHeight;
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
