"use client";

/**
 * Turning pages: with the sheet in the scene, or, under reduced motion and without graphics,
 * by giving one pair of flat pages way to the next. It also keeps the scene showing what is
 * on view, and draws the neighbouring pages while idle so that a turn starts at once.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { DESCRIPTIONS } from "@/book/models";
import {
  cornerOf,
  openBookLayout,
  restingSides,
  sheetSides,
  viewOf,
  type Held,
  type Layout,
  type Side,
  type Sides,
} from "@/book/open-book";
import type { Book } from "@/book/types";
import { leafPictures } from "@/page/leaf-pictures";
import { createPictures, type Pictures } from "@/page/pictures";
import type { Scene, SheetSpec, TurnHandle, View } from "@/scene";

type Point = { x: number; y: number };

type Job = {
  direction: 1 | -1;
  held: Held;
  handle: TurnHandle | null;
  /** Where the pointer last was, and how it moved when let go before the sheet was there. */
  point: Point | null;
  released: number | null;
};

/** A flick this fast, in CSS pixels a millisecond, turns a flat page. */
const FLICK = 0.3;

/** How far through the book a view is, 0 to 1: the page block follows it. */
const readAt = (first: number, book: Book, layout: Layout) =>
  first / Math.max(1, book.pages.length - layout.shown);

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

async function paint(picture: Pictures, book: Book, layout: Layout, side: Side) {
  return picture(book.pages[side.index], side.face, side.spine, layout.page, layout.fold);
}

async function pair(picture: Pictures, book: Book, layout: Layout, [left, right]: Sides) {
  return {
    left: left && (await paint(picture, book, layout, left)),
    right: right && (await paint(picture, book, layout, right)),
  };
}

/** How the book lies at `first`, with the pages that would lift as its cover swings. */
async function lying(picture: Pictures, book: Book, layout: Layout, first: number): Promise<View> {
  const pages = await pair(picture, book, layout, restingSides(first, layout.shown, book.pages.length));
  // With less motion asked for, the cover does not swing.
  const leaves = reducedMotion() ? null : await leafPictures(picture, book.pages, layout, first, pages);
  return { layout, pages, read: readAt(first, book, layout), leaves };
}

async function sheetOf(
  picture: Pictures,
  book: Book,
  layout: Layout,
  from: number,
  sides: NonNullable<ReturnType<typeof sheetSides>>,
): Promise<Omit<SheetSpec, "direction" | "held">> {
  return {
    front: await paint(picture, book, layout, sides.front),
    back: await paint(picture, book, layout, sides.back),
    before: await pair(picture, book, layout, sides.before),
    under: await pair(picture, book, layout, sides.under),
    after: await pair(picture, book, layout, sides.after),
    read: { before: readAt(from, book, layout), after: readAt(sides.to, book, layout) },
  };
}

/**
 * Paints the pages an opening cover will show, those under it and those it lifts among them,
 * and sends them to the graphics card. Done while the book is held, so that the tap on Open
 * does not wait for them; the painter it answers with is the one to open the book with.
 */
export function paintAhead(scene: Scene, book: Book): Pictures {
  const picture = createPictures(12);
  const window_ = { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 };
  const layout = openBookLayout(window_, DESCRIPTIONS[book.model]);
  void lying(picture, book, layout, viewOf(book.lastPage, layout.shown, book.pages.length).first)
    .then((view) => scene.prepare(shownBy(view)))
    // A picture that cannot be made now is asked for again on the tap.
    .catch(() => {});
  return picture;
}

const shownBy = ({ pages, leaves }: View) =>
  [pages.left, pages.right, ...Object.values(leaves ?? {})].filter((made) => made !== null);

const whenIdle = (run: () => void) => {
  if (window.requestIdleCallback) {
    const request = window.requestIdleCallback(run, { timeout: 600 });
    return () => window.cancelIdleCallback(request);
  }
  const timer = window.setTimeout(run, 60);
  return () => window.clearTimeout(timer);
};

export function useTurning({
  scene,
  book,
  layout,
  finishWriting,
  start,
  live,
  onReady,
  picture: given,
}: {
  scene: Scene | null;
  book: Book;
  layout: Layout | null;
  finishWriting: () => void;
  /** The page the book was left at. */
  start: number;
  /** Whether the book lies open. Until it does, what it will show is only told, not shown. */
  live: boolean;
  /** How the book will lie: null without a scene, which has nothing to draw it with. */
  onReady?: (view: View | null) => void;
  /** The painter that has the pages already (`paintAhead`); else one of its own. */
  picture?: Pictures;
}) {
  const [index, setIndex] = useState(start);
  /** The way the sheet in the air is going; the flat pages are out of sight meanwhile. */
  const [turning, setTurning] = useState<1 | -1 | null>(null);
  /** The view a cross-fade is leaving. */
  const [leaving, setLeaving] = useState<number | null>(null);
  /** True once the 3D book has been drawn, and the flat one can go. */
  const [drawn, setDrawn] = useState(false);
  const [picture] = useState(() => given ?? createPictures(12));

  const job = useRef<Job | null>(null);
  const latest = useRef({ scene, book, layout, index, finishWriting, onReady });
  useLayoutEffect(() => {
    latest.current = { scene, book, layout, index, finishWriting, onReady };
  });

  const count = book.pages.length;
  const first = layout ? viewOf(index, layout.shown, count).first : 0;

  const go = (to: number) => {
    latest.current.index = to;
    setIndex(to);
  };

  /** The flat way: the view that was fades off the one that is. */
  const swap = useCallback((from: number, to: number) => {
    job.current = null;
    setLeaving(from);
    go(to);
  }, []);

  useEffect(() => {
    if (leaving === null) return;
    const timer = window.setTimeout(() => setLeaving(null), 200);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const finish = useCallback(() => job.current?.handle?.finish(), []);

  /** Starts a turn; false when there is no page that way. */
  const begin = useCallback(
    (direction: 1 | -1, held: Held, by: "play" | "drag") => {
      // A sheet whose scene was lost will never land: it is forgotten.
      if (job.current && !latest.current.scene) job.current = null;
      if (job.current) {
        if (!job.current.handle) return false;
        job.current.handle.finish();
      }
      // What is being written goes into the book first, so that the sheet shows it.
      flushSync(() => latest.current.finishWriting());
      const { layout, index } = latest.current;
      if (!layout) return false;
      const made = latest.current.book;
      const from = viewOf(index, layout.shown, made.pages.length).first;
      const sides = sheetSides(from, direction, layout.shown, made.pages.length);
      if (!sides) return false;

      const current: Job = { direction, held, handle: null, point: null, released: null };
      job.current = current;
      const flat = !latest.current.scene || reducedMotion();
      if (flat) {
        if (by === "play") swap(from, sides.to);
        return true;
      }

      // The book may have changed a moment ago: ask the store's newest, not the last render's.
      const scene = latest.current.scene!;
      sheetOf(picture, latest.current.book, layout, from, sides).then(
        (sheet) => {
          if (job.current !== current) return;
          if (latest.current.scene !== scene) return swap(from, sides.to);
          const handle = scene.turn({ ...sheet, direction, held }, (turned) => {
            job.current = null;
            flushSync(() => {
              setTurning(null);
              if (turned) go(sides.to);
            });
          });
          current.handle = handle;
          // In the same task as the sheet's first frame: the eye gets both at once.
          flushSync(() => setTurning(direction));
          if (current.point) handle.drag(current.point.x, current.point.y);
          if (current.released !== null) handle.release(current.released);
          else if (by === "play") handle.play();
        },
        // A picture that cannot be made must not leave the book stuck.
        () => swap(from, sides.to),
      );
      return true;
    },
    [picture, swap],
  );

  /** The held corner goes to `point`, in CSS pixels of the view. */
  const drag = useCallback((point: Point) => {
    const current = job.current;
    if (!current) return;
    current.point = point;
    current.handle?.drag(point.x, point.y);
  }, []);

  /** Let go, moving at `velocity` CSS pixels each millisecond, rightward positive. */
  const release = useCallback(
    (velocity: number) => {
      const current = job.current;
      if (!current) return;
      if (current.handle) return current.handle.release(velocity);
      const { scene, layout, index, book } = latest.current;
      if (scene && !reducedMotion()) {
        current.released = velocity;
        return;
      }
      // Flat pages: past the spine, or flicked, and the page is turned; else it stays.
      job.current = null;
      if (!layout || !current.point) return;
      const corner = cornerOf(layout, current.direction, current.held);
      const travel = (corner.x - current.point.x) * current.direction;
      const flick = -velocity * current.direction;
      if (flick > FLICK || (travel > layout.right.width + layout.gutter && flick > -FLICK)) {
        const from = viewOf(index, layout.shown, book.pages.length).first;
        const sides = sheetSides(from, current.direction, layout.shown, book.pages.length);
        if (sides) swap(from, sides.to);
      }
    },
    [swap],
  );

  // The scene shows what is on view; then, while nothing happens, the pages either side of
  // it are drawn and handed to the graphics card.
  useEffect(() => {
    if (!layout || turning) return;
    if (!scene) {
      if (!live) latest.current.onReady?.(null);
      return;
    }
    let gone = false;
    let cancel = () => {};
    void (async () => {
      if (!live) {
        const view = await lying(picture, book, layout, first);
        return gone ? undefined : latest.current.onReady?.(view);
      }
      const resting = await pair(picture, book, layout, restingSides(first, layout.shown, book.pages.length));
      // A turn that has started owns the scene.
      if (gone || job.current) return;
      scene.show({ layout, pages: resting, read: readAt(first, book, layout) });
      setDrawn(true);
      cancel = whenIdle(() => {
        void (async () => {
          const pictures = [resting.left, resting.right];
          for (const direction of [1, -1] as const) {
            const sides = sheetSides(first, direction, layout.shown, book.pages.length);
            if (!sides) continue;
            const sheet = await sheetOf(picture, book, layout, first, sides);
            pictures.push(sheet.front, sheet.back, sheet.under.left, sheet.under.right);
          }
          // And the leaves that will lift when the book is closed, so that closing does not wait.
          if (!gone && !job.current) pictures.push(...Object.values((await leafPictures(picture, book.pages, layout, first, resting)) ?? {}));
          if (!gone && !job.current) scene.prepare(pictures.filter((made) => made !== null));
        })();
      });
    })();
    return () => {
      gone = true;
      cancel();
    };
  }, [scene, layout, book, first, turning, live, picture]);

  /** The book as it lies now, for it to be closed from. */
  const resting = useCallback(async (): Promise<{ view: View | null; page: number }> => {
    const { layout, book, index } = latest.current;
    if (!layout) return { view: null, page: index };
    const from = viewOf(index, layout.shown, book.pages.length).first;
    return { view: await lying(picture, book, layout, from), page: from };
  }, [picture]);

  // Without the scene there is no sheet in the air, and the flat pages are in sight.
  return { first, turning: scene ? turning : null, leaving, drawn: drawn && scene !== null, begin, drag, release, finish, resting };
}
