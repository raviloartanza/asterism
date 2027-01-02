"use client";

/**
 * A panel moves the book aside or up (DESIGN.md, Layout and Spacing). The pages at their new
 * place are painted first; then, in one task, the flat pages, the canvas, and the camera are
 * given the new layout and drawn back where they were, and they travel to it together. A panel
 * that comes or goes before they have arrived takes them from where they are seen.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { glide, NO_PANELS, openBookLayout, type Layout, type Panels, type Viewport } from "@/book/open-book";
import { durationOf } from "@/ui/dock";

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The layout in use. A window that changes gets its own at once; a panel's is travelled to. */
export function useGlidingLayout(viewport: Viewport | null, panels: Panels = NO_PANELS, at: number | null = null) {
  const [layout, setLayout] = useState<Layout | null>(null);
  if (viewport && layout?.viewport !== viewport) setLayout(openBookLayout(viewport, panels, at));
  return [layout, setLayout] as const;
}

/** How far a layer is seen off its place, and how large: none but while it travels. */
function seenOff(layer: HTMLElement) {
  const matrix = layer instanceof Element ? /^matrix\((.+)\)$/.exec(getComputedStyle(layer).transform)?.[1] : undefined;
  const [a = 1, , , d = 1, e = 0, f = 0] = matrix ? matrix.split(",").map(Number) : [];
  return { a, d, e, f };
}

export function useGlide({
  layout,
  setLayout,
  panels,
  at = null,
  prepare,
  layers,
  stage,
}: {
  layout: Layout | null;
  setLayout: (layout: Layout) => void;
  panels: Panels;
  /** Where on the page the selected item stood when the panel came (open-book.ts). */
  at?: number | null;
  /** Paints what will be shown in a layout, ahead of it. */
  prepare: (layout: Layout) => Promise<void>;
  /** What travels: the canvas and the flat pages, each as large as the view. */
  layers: readonly RefObject<HTMLElement | null>[];
  /** Marked `data-gliding` until the book has arrived: what stands by an item waits for it. */
  stage?: RefObject<HTMLElement | null>;
}) {
  const { left, right } = panels;
  const asked = `${Number(left)}${Number(right)}`;
  /** The panels the book lies for; none known until it lies at all. */
  const applied = useRef<string | null>(null);
  const wanted = useRef(asked);
  /** The movements under way: only their own end says the book has arrived. */
  const running = useRef<Animation[]>([]);
  const latest = useRef({ setLayout, prepare, layers });
  useLayoutEffect(() => {
    latest.current = { setLayout, prepare, layers };
  });

  // Marked before the frame in which the panel is first taken into account: the room beside
  // an item changes then, and the book only once it is painted at its new place.
  useLayoutEffect(() => {
    wanted.current = asked;
    if (applied.current !== null && applied.current !== asked) stage?.current?.setAttribute("data-gliding", "");
    else if (!running.current.length) stage?.current?.removeAttribute("data-gliding");
  }, [asked, stage]);

  useEffect(() => {
    if (!layout) return;
    applied.current ??= asked;
    if (applied.current === asked) return;
    let gone = false;
    const next = openBookLayout(layout.viewport, { left, right }, at);
    void latest.current.prepare(next).then(() => {
      if (gone) return;
      const opens = (left && applied.current![0] === "0") || (right && applied.current![1] === "0");
      const way = opens ? "open" : "close";
      applied.current = asked;
      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      const seen = latest.current.layers.map(({ current }) => (current ? seenOff(current) : null));
      running.current.forEach((run) => run.cancel?.());
      running.current = [];
      flushSync(() => latest.current.setLayout(next));
      const marked = stage?.current;
      if (calm) return marked?.removeAttribute("data-gliding");
      const { x, y, scale } = glide(layout, next);
      const moving = latest.current.layers.map(({ current }, index) => {
        const off = seen[index] ?? { a: 1, d: 1, e: 0, f: 0 };
        const from = `translate(${off.e + off.a * x}px, ${off.f + off.d * y}px) scale(${off.a * scale})`;
        return current?.animate?.(
          [
            { transformOrigin: "0 0", transform: from },
            { transformOrigin: "0 0", transform: "none" },
          ],
          { duration: durationOf(`--duration-panel-${way}`), easing: token(`--ease-panel-${way}`) || "ease-out" },
        );
      });
      running.current = moving.filter((run) => run !== undefined);
      const run = running.current[0];
      if (!run) return marked?.removeAttribute("data-gliding");
      const arrived = () => {
        if (running.current[0] !== run) return;
        running.current = [];
        // Not where the panel has been asked for anew meanwhile.
        if (applied.current === wanted.current) marked?.removeAttribute("data-gliding");
      };
      run.finished?.then(arrived, arrived);
    });
    return () => {
      gone = true;
    };
  }, [asked, left, right, at, layout, stage]);
}
