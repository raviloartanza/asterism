"use client";

/**
 * One page, small, as drawPage draws it. It is painted when the browser has a moment, those
 * in sight first, and let go of when the overview closes: sixty pages hold neither the main
 * thread of a phone nor its memory.
 */
import { useEffect, useRef, useState } from "react";
import type { Page } from "@/book/types";
import { drawPage, loadPage } from "@/page/draw-page";
import { whenIdle } from "@/page/when-idle";

/** The most pixels across one is painted at. */
const WIDEST = 216;

type Job = () => Promise<void>;

/** Paints one thumbnail at a time, each in its own task, so that the visitor is answered between two. */
export function createPainter() {
  const waiting = new Map<Element, Job>();
  const inSight = new Set<Element>();
  let cancel: (() => void) | null = null;
  let stopped = false;
  const observer =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          for (const { target, isIntersecting } of entries) inSight[isIntersecting ? "add" : "delete"](target);
        })
      : null;

  const next = () => {
    if (cancel || stopped || waiting.size === 0) return;
    cancel = whenIdle(() => {
      const element = [...waiting.keys()].find((one) => inSight.has(one)) ?? waiting.keys().next().value!;
      const job = waiting.get(element)!;
      waiting.delete(element);
      void job().finally(() => {
        cancel = null;
        next();
      });
      // A book of sixty pages is not left waiting for a browser with much else to do.
    }, 40);
  };

  return {
    /** Whether one still waits or is being painted. */
    ask(element: Element, job: Job) {
      stopped = false;
      observer?.observe(element);
      waiting.set(element, job);
      next();
      return () => {
        waiting.delete(element);
        inSight.delete(element);
        observer?.unobserve(element);
      };
    },
    stop() {
      stopped = true;
      cancel?.();
      cancel = null;
      waiting.clear();
      observer?.disconnect();
    },
  };
}

export type Painter = ReturnType<typeof createPainter>;

export function PageThumbnail({ page, painter }: { page: Page; painter: Painter }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const made = canvas.current!;
    let gone = false;
    const done = painter.ask(made, async () => {
      await loadPage(page);
      if (gone) return;
      const width = Math.min(WIDEST, Math.ceil((made.clientWidth || WIDEST / 2) * (window.devicePixelRatio || 1)));
      made.width = Math.ceil(width / 3) * 3;
      made.height = (made.width / 3) * 4;
      const context = made.getContext("2d");
      if (context) drawPage(context, page, made);
      setDrawn(true);
    });
    return () => {
      gone = true;
      done();
    };
  }, [page, painter]);

  // Its pixels are given back at once, not when the browser next gets round to it.
  useEffect(() => {
    const made = canvas.current!;
    return () => {
      made.width = made.height = 0;
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      width={3}
      height={4}
      aria-hidden="true"
      data-drawn={drawn || undefined}
      className="thumbnail-page"
    />
  );
}
