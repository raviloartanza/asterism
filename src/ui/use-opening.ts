"use client";

/**
 * What opens in place under its button, as a menu does: it comes out of the button (`.opens`,
 * panels.css) and goes back into it before it is taken away. Asked for again while it goes, it
 * stays.
 */
import { useRef, useState } from "react";
import { durationOf } from "./duration";

export function useOpening<T>() {
  const [open, setOpen] = useState<T | null>(null);
  const held = useRef<HTMLDivElement>(null);
  const going = useRef<Animation | null>(null);
  const set = (next: T | null) => {
    going.current?.cancel();
    const stayed = going.current !== null;
    going.current = null;
    if (next !== null || stayed) return setOpen(next ?? open);
    const out = held.current?.animate?.([{ opacity: 1 }, { opacity: 0, scale: 0.96 }], {
      duration: durationOf("--duration-pop-out"),
      fill: "forwards",
    });
    if (!out) return setOpen(null);
    going.current = out;
    void out.finished.then(
      () => {
        if (going.current !== out) return;
        going.current = null;
        setOpen(null);
      },
      // Cancelled: asked for again.
      () => {},
    );
  };
  return [open, set, held] as const;
}
