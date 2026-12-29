"use client";

/**
 * A panel moves the book aside or up (DESIGN.md, Layout). The pages at their new place are
 * painted first; then, in one task, the flat pages, the canvas, and the camera are given the
 * new layout and drawn back where they were, and they travel to it together.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { glide, openBookLayout, type Layout, type Viewport } from "@/book/open-book";
import { durationOf } from "@/ui/dock";

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The layout in use. A window that changes gets its own at once; a panel's is travelled to. */
export function useGlidingLayout(viewport: Viewport | null, aside: boolean, at: number | null = null) {
  const [layout, setLayout] = useState<Layout | null>(null);
  if (viewport && layout?.viewport !== viewport) setLayout(openBookLayout(viewport, aside, at));
  return [layout, setLayout] as const;
}

export function useGlide({
  layout,
  setLayout,
  aside,
  at = null,
  prepare,
  layers,
}: {
  layout: Layout | null;
  setLayout: (layout: Layout) => void;
  aside: boolean;
  /** Where on the page the selected item stood when the panel came (open-book.ts). */
  at?: number | null;
  /** Paints what will be shown in a layout, ahead of it. */
  prepare: (layout: Layout) => Promise<void>;
  /** What travels: the canvas and the flat pages, each as large as the view. */
  layers: readonly RefObject<HTMLElement | null>[];
}) {
  const applied = useRef(aside);
  const latest = useRef({ setLayout, prepare, layers });
  useLayoutEffect(() => {
    latest.current = { setLayout, prepare, layers };
  });

  useEffect(() => {
    if (!layout || applied.current === aside) return;
    let gone = false;
    const next = openBookLayout(layout.viewport, aside, at);
    void latest.current.prepare(next).then(() => {
      if (gone) return;
      applied.current = aside;
      flushSync(() => latest.current.setLayout(next));
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const { x, y, scale } = glide(layout, next);
      const way = aside ? "open" : "close";
      for (const { current } of latest.current.layers)
        current?.animate?.(
          [
            { transformOrigin: "0 0", transform: `translate(${x}px, ${y}px) scale(${scale})` },
            { transformOrigin: "0 0", transform: "none" },
          ],
          {
            duration: durationOf(`--duration-panel-${way}`),
            easing: token(`--ease-panel-${way}`) || "ease-out",
          },
        );
    });
    return () => {
      gone = true;
    };
  }, [aside, at, layout]);
}
