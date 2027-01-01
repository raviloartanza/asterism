"use client";

/**
 * One page, small, as drawPage draws it. It is drawn when it comes near sight, one at a time in
 * idle moments, so that sixty pages hold no phone up, and it is kept while the book is open: a
 * page that has not changed is never drawn twice.
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import type { Page } from "@/book/types";
import { drawPage, loadPage } from "@/page/draw-page";
import { whenIdle } from "@/page/when-idle";

/** The most pixels across one is drawn at: about twice its size on the plate. */
const WIDEST = 216;
/** How far past the list's edge a page counts as near: it is drawn before it comes into sight. */
const AHEAD = "240px";
/** How long a page that is near may wait for an idle moment, and one that is not. */
const [SOON, SOMETIME] = [120, 3000];

type Drawn = { page: Page | null; canvas: HTMLCanvasElement };
export type Thumbnails = Map<string, Drawn>;

/** The drawn pages of each book that is open, by the book's store. */
const kept = new WeakMap<object, Thumbnails>();
export function thumbnailsOf(book: object): Thumbnails {
  let of = kept.get(book);
  if (!of) kept.set(book, (of = new Map()));
  return of;
}

function drawnFor(thumbnails: Thumbnails, id: string): Drawn {
  let drawn = thumbnails.get(id);
  if (!drawn) {
    const canvas = document.createElement("canvas");
    canvas.width = 3;
    canvas.height = 4;
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "thumbnail-page";
    thumbnails.set(id, (drawn = { page: null, canvas }));
  }
  return drawn;
}

type Job = () => Promise<void>;

/**
 * Draws one thumbnail at a time, each in its own idle moment, so that the visitor is answered
 * between two: those in or near sight of the list first, then the rest of the book, so that a
 * list that is scrolled later has nothing left to draw.
 */
export function createPainter() {
  const waiting = new Map<Element, Job>();
  const near = new Set<Element>();
  /** The idle moment that is asked for, and whether it was asked for a page that is near. */
  let asked: { cancel: () => void; soon: boolean } | null = null;
  let drawing = false;
  let observer: IntersectionObserver | null = null;
  let stopped = false;
  /** Without the means to tell what is in sight, every page is near. */
  const blind = typeof IntersectionObserver !== "function";

  const next = () => {
    if (drawing || stopped || waiting.size === 0) return;
    const close = [...waiting.keys()].find((one) => blind || near.has(one));
    if (asked) {
      if (asked.soon || !close) return;
      asked.cancel();
    }
    const found = close ?? waiting.keys().next().value!;
    const cancel = whenIdle(
      () => {
        asked = null;
        const job = waiting.get(found);
        if (!job) return next();
        waiting.delete(found);
        drawing = true;
        void job().finally(() => {
          drawing = false;
          next();
        });
      },
      close ? SOON : SOMETIME,
    );
    asked = { cancel, soon: !!close };
  };
  const quit = () => {
    asked?.cancel();
    asked = null;
  };

  return {
    /** The list that scrolls, by which "near" is judged. */
    watch(list: Element) {
      stopped = false;
      if (!blind) {
        observer = new IntersectionObserver(
          (entries) => {
            for (const { target, isIntersecting } of entries) near[isIntersecting ? "add" : "delete"](target);
            next();
          },
          { root: list, rootMargin: AHEAD },
        );
        for (const element of waiting.keys()) observer.observe(element);
      }
      next();
      return () => {
        stopped = true;
        observer?.disconnect();
        observer = null;
        near.clear();
        quit();
      };
    },
    ask(element: Element, job: Job) {
      waiting.set(element, job);
      observer?.observe(element);
      next();
      return () => {
        waiting.delete(element);
        near.delete(element);
        observer?.unobserve(element);
      };
    },
  };
}

export type Painter = ReturnType<typeof createPainter>;

export function PageThumbnail({ page, painter, thumbnails }: { page: Page; painter: Painter; thumbnails: Thumbnails }) {
  const holder = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const { canvas } = drawnFor(thumbnails, page.id);
    holder.current!.append(canvas);
    return () => canvas.remove();
  }, [page.id, thumbnails]);

  useEffect(() => {
    const drawn = drawnFor(thumbnails, page.id);
    if (drawn.page === page) return;
    const element = holder.current!;
    let gone = false;
    const done = painter.ask(element, async () => {
      const across = (element.clientWidth || WIDEST / 2) * (window.devicePixelRatio || 1);
      const width = Math.ceil(Math.min(WIDEST, across) / 3) * 3;
      const size = { width, height: (width / 3) * 4 };
      const photos = await loadPage(page, size);
      if (gone) return photos.release();
      const { canvas } = drawn;
      Object.assign(canvas, size);
      const context = canvas.getContext("2d");
      if (context) drawPage(context, page, size, photos);
      photos.release();
      drawn.page = photos.missing ? null : page;
      canvas.dataset.drawn = "";
    });
    return () => {
      gone = true;
      done();
    };
  }, [page, painter, thumbnails]);

  return <span ref={holder} className="thumbnail-holder" />;
}
