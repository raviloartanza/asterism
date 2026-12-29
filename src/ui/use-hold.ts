"use client";

/**
 * A button that steps by presses and, held down, steps again and again (DESIGN.md, Place).
 * Everything one hold does is told with the same `hold`, so that the book store takes it
 * back as one step.
 */
import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";

/** How long a press lasts before it repeats, and how often it then steps, in milliseconds. */
const WAIT = 400;
const EVERY = 80;

/** One step of a hold: `fine` where Alt asks for the small one, `held` for each after the first. */
export type Held = (hold: object, fine: boolean, held: boolean) => void;

export function useHold(step: Held) {
  const latest = useRef(step);
  useLayoutEffect(() => {
    latest.current = step;
  });
  const timer = useRef(0);
  /** The hold of a key that is down. */
  const key = useRef<object | null>(null);
  const stop = useRef(() => window.clearTimeout(timer.current));
  useEffect(() => stop.current, []);
  const pressed = (event: KeyboardEvent) => event.key === "Enter" || event.key === " ";

  return {
    onPointerDown(event: PointerEvent) {
      // What is being written keeps the keyboard.
      event.preventDefault();
      if (event.button !== 0) return;
      stop.current();
      const hold = {};
      const fine = event.altKey;
      latest.current(hold, fine, false);
      const again = (after: number) => {
        timer.current = window.setTimeout(() => {
          latest.current(hold, fine, true);
          again(EVERY);
        }, after);
      };
      again(WAIT);
      // A button that has stepped to its end is disabled, and hears no more of its pointer.
      for (const end of ["pointerup", "pointercancel"]) window.addEventListener(end, stop.current, { once: true });
    },
    onPointerUp: () => stop.current(),
    onPointerLeave: () => stop.current(),
    onPointerCancel: () => stop.current(),
    onKeyDown(event: KeyboardEvent) {
      if (!pressed(event)) return;
      // Stepped here, so that a key held down is one hold, and the click it makes is not.
      event.preventDefault();
      // A key that was down before this button had the keyboard is another button's hold.
      if (event.repeat && !key.current) return;
      if (!event.repeat) key.current = {};
      latest.current(key.current!, event.altKey, event.repeat);
    },
    onKeyUp(event: KeyboardEvent) {
      if (!pressed(event)) return;
      event.preventDefault();
      key.current = null;
    },
    onBlur: () => void (key.current = null),
    /** A press with no pointer and no key, as a screen reader makes it; a pointer's is done. */
    onClick(event: MouseEvent) {
      if (event.detail === 0) latest.current({}, event.altKey, false);
    },
  };
}
