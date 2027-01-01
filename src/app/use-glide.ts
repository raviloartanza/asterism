"use client";

/**
 * A panel moves the book aside or up (DESIGN.md, Layout). The pages at their new place are
 * painted first; then, in one task, the flat pages, the canvas, and the camera are given the
 * new layout and drawn back where they were, and they travel to it together.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { glide, openBookLayout, type Layout, type PanelKind, type Viewport } from "@/book/open-book";
import { durationOf } from "@/ui/dock";

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The layout in use. A window that changes gets its own at once; a panel's is travelled to. */
export function useGlidingLayout(viewport: Viewport | null, aside: PanelKind | null, at: number | null = null) {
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
  stage,
}: {
  layout: Layout | null;
  setLayout: (layout: Layout) => void;
  aside: PanelKind | null;
  /** Where on the page the selected item stood when the panel came (open-book.ts). */
  at?: number | null;
  /** Paints what will be shown in a layout, ahead of it. */
  prepare: (layout: Layout) => Promise<void>;
  /** What travels: the canvas and the flat pages, each as large as the view. */
  layers: readonly RefObject<HTMLElement | null>[];
  /** Marked `data-gliding` until the book has arrived: what stands by an item waits for it. */
  stage?: RefObject<HTMLElement | null>;
}) {
  const applied = useRef(aside);
  const wanted = useRef(aside);
  /** The movement under way: only its own end says the book has arrived. */
  const latestRun = useRef<Animation | null>(null);
  const latest = useRef({ setLayout, prepare, layers });
  useLayoutEffect(() => {
    latest.current = { setLayout, prepare, layers };
  });

  // Marked before the frame in which the panel is first taken into account: the room beside
  // an item changes then, and the book only once it is painted at its new place.
  useLayoutEffect(() => {
    wanted.current = aside;
    if (applied.current !== aside) stage?.current?.setAttribute("data-gliding", "");
    else if (!latestRun.current) stage?.current?.removeAttribute("data-gliding");
  }, [aside, stage]);

  useEffect(() => {
    if (!layout || applied.current === aside) return;
    let gone = false;
    const next = openBookLayout(layout.viewport, aside, at);
    void latest.current.prepare(next).then(() => {
      if (gone) return;
      applied.current = aside;
      flushSync(() => latest.current.setLayout(next));
      const marked = stage?.current;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        latestRun.current = null;
        marked?.removeAttribute("data-gliding");
        return;
      }
      const { x, y, scale } = glide(layout, next);
      const way = aside ? "open" : "close";
      const moving = latest.current.layers.map(({ current }) =>
        current?.animate?.(
          [
            { transformOrigin: "0 0", transform: `translate(${x}px, ${y}px) scale(${scale})` },
            { transformOrigin: "0 0", transform: "none" },
          ],
          {
            duration: durationOf(`--duration-panel-${way}`),
            easing: token(`--ease-panel-${way}`) || "ease-out",
          },
        ),
      );
      const run = moving.find(Boolean) ?? null;
      latestRun.current = run;
      if (!run) return marked?.removeAttribute("data-gliding");
      const arrived = () => {
        if (latestRun.current !== run) return;
        latestRun.current = null;
        // Not where the panel has been asked for anew meanwhile.
        if (applied.current === wanted.current) marked?.removeAttribute("data-gliding");
      };
      run.finished.then(arrived, arrived);
    });
    return () => {
      gone = true;
    };
  }, [aside, at, layout, stage]);
}
