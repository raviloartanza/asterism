"use client";

/**
 * Turning pages: with the sheet in the scene, or, under reduced motion and without graphics,
 * by giving one pair of flat pages way to the next. It also keeps the scene showing what is
 * on view, and draws the neighbouring pages while idle so that a turn starts at once.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  cornerOf,
  restingSides,
  sheetSides,
  viewOf,
  type Held,
  type Layout,
  type Side,
  type Sides,
} from "@/book/open-book";
import type { Book } from "@/book/types";
import { invited } from "@/page/invitation";
import { createPictures, type Pictures } from "@/page/pictures";
import { whenIdle } from "@/page/when-idle";
import type { Scene, SheetSpec, TurnHandle } from "@/scene";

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

async function paint(picture: Pictures, book: Book, layout: Layout, side: Side, quiet = false) {
  const invite = !quiet && side.face === "page" && invited(book, side.index);
  return picture(book.pages[side.index], side.face, side.spine, layout.page, invite);
}

async function pair(picture: Pictures, book: Book, layout: Layout, [left, right]: Sides, quiet = false) {
  return {
    left: left && (await paint(picture, book, layout, left, quiet)),
    right: right && (await paint(picture, book, layout, right, quiet)),
  };
}

async function sheetOf(
  picture: Pictures,
  book: Book,
  layout: Layout,
  from: number,
  sides: NonNullable<ReturnType<typeof sheetSides>>,
  quiet = false,
): Promise<Omit<SheetSpec, "direction" | "held">> {
  return {
    front: await paint(picture, book, layout, sides.front, quiet),
    back: await paint(picture, book, layout, sides.back, quiet),
    before: await pair(picture, book, layout, sides.before, quiet),
    under: await pair(picture, book, layout, sides.under, quiet),
    after: await pair(picture, book, layout, sides.after, quiet),
    read: { before: readAt(from, book, layout), after: readAt(sides.to, book, layout) },
  };
}

/** The pages a movement of the cover shows, painted ahead of it: those that rest under it. */
export async function paintAhead(picture: Pictures, book: Book, layout: Layout, at: number) {
  const { first } = viewOf(at, layout.shown, book.pages.length);
  const pages = await pair(picture, book, layout, restingSides(first, layout.shown, book.pages.length));
  return { pages, read: readAt(first, book, layout) };
}

export function useTurning({
  scene,
  book,
  layout,
  finishWriting,
  start,
  pictures,
  held = false,
  quiet = false,
  covered = false,
}: {
  scene: Scene | null;
  book: Book;
  layout: Layout | null;
  finishWriting: () => void;
  /** The page the book was left at. */
  start: number;
  /** Where painted pages are kept, if others paint them too. */
  pictures?: Pictures;
  /** A movement of the cover has the scene: nothing is shown or prepared meanwhile. */
  held?: boolean;
  /** A tool is in use: the invitation is not printed meanwhile. */
  quiet?: boolean;
  /** The flat pages lie over what a hand changes, as while Draw is in use. */
  covered?: boolean;
}) {
  const [index, setIndex] = useState(start);
  /** The way the sheet in the air is going; the flat pages are out of sight meanwhile. */
  const [turning, setTurning] = useState<1 | -1 | null>(null);
  /** The view a cross-fade is leaving. */
  const [leaving, setLeaving] = useState<number | null>(null);
  /** True once the 3D book has been drawn, and the flat one can go. */
  const [drawn, setDrawn] = useState(false);
  const [picture] = useState(() => pictures ?? createPictures(16));

  const job = useRef<Job | null>(null);
  const latest = useRef({ scene, book, layout, index, finishWriting, quiet });
  useLayoutEffect(() => {
    latest.current = { scene, book, layout, index, finishWriting, quiet };
  });

  const count = book.pages.length;
  // A page taken out at the end leaves the view on the last there is.
  const first = layout ? viewOf(Math.min(index, count - 1), layout.shown, count).first : 0;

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

  /**
   * The book is to be left: a sheet in the air lands, a turn that has not begun is dropped.
   * Returns the page it lies open at.
   */
  const rest = useCallback(() => {
    job.current?.handle?.finish();
    job.current = null;
    const { layout, book, index } = latest.current;
    return layout ? viewOf(index, layout.shown, book.pages.length).first : index;
  }, []);

  useEffect(() => () => void (job.current = null), []);

  /** Paints the pages at rest as another layout shows them, ahead of it (use-glide.ts). */
  const prepare = useCallback(
    async (next: Layout) => {
      const { scene, book, index, quiet } = latest.current;
      if (!scene) return;
      const { first } = viewOf(Math.min(index, book.pages.length - 1), next.shown, book.pages.length);
      // A picture that cannot be painted is tried again as the layout is shown.
      await pair(picture, book, next, restingSides(first, next.shown, book.pages.length), quiet).catch(() => {});
    },
    [picture],
  );

  /** Brings a page into view at once, the pages that were giving way to it. */
  const show = useCallback(
    (to: number) => {
      job.current?.handle?.finish();
      const { layout, index, book } = latest.current;
      if (!layout) return go(to);
      const count = book.pages.length;
      const [from, there] = [index, to].map((at) => viewOf(Math.min(at, count - 1), layout.shown, count).first);
      if (there !== from) swap(from, there);
    },
    [swap],
  );

  /**
   * Starts a turn; false when there is no page that way. `target`, where it is not the view
   * next door, is the first page of the view the one sheet lands on.
   */
  const begin = useCallback(
    (direction: 1 | -1, held: Held, by: "play" | "drag", target?: number) => {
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
      const sides = sheetSides(from, direction, layout.shown, made.pages.length, target);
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
      sheetOf(picture, latest.current.book, layout, from, sides, latest.current.quiet).then(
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

  /** Turns to the view that holds a page, however far it is, with one sheet (PRD FR-17). */
  const jump = useCallback(
    (to: number) => {
      // A sheet in the air lands; one that is still being painted is given up.
      job.current?.handle?.finish();
      job.current = null;
      const { layout, index, book } = latest.current;
      if (!layout) return go(to);
      const count = book.pages.length;
      const [from, there] = [index, to].map((at) => viewOf(Math.min(at, count - 1), layout.shown, count).first);
      if (there !== from) begin(there > from ? 1 : -1, "bottom", "play", there);
    },
    [begin],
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

  /** What the scene was last shown for: the scene, the layout, the page, and how quiet. */
  const shownFor = useRef<unknown[]>([]);

  // The scene shows what is on view; then, while nothing happens, the pages either side of
  // it are drawn and handed to the graphics card.
  useEffect(() => {
    // A sheet that went over leaves the scene to be shown what lies there now.
    if (turning) shownFor.current = [];
    if (!layout || !scene || turning || held) return;
    // While the flat pages lie over all that a hand changes, the scene is drawn anew only as
    // the book moves or the hand is done: a picture of it at every lift would go unseen, and
    // cost the hand its next stroke.
    const now = [scene, layout, first, quiet];
    if (covered && now.every((one, at) => one === shownFor.current[at])) return;
    let gone = false;
    let cancel = () => {};
    void (async () => {
      const resting = await pair(picture, book, layout, restingSides(first, layout.shown, book.pages.length), quiet);
      // A turn that has started owns the scene.
      if (gone || job.current) return;
      scene.show({ layout, pages: resting, read: readAt(first, book, layout) });
      shownFor.current = now;
      setDrawn(true);
      cancel = whenIdle(() => {
        void (async () => {
          const pictures = [resting.left, resting.right];
          for (const direction of [1, -1] as const) {
            const sides = sheetSides(first, direction, layout.shown, book.pages.length);
            if (!sides) continue;
            const sheet = await sheetOf(picture, book, layout, first, sides, quiet);
            pictures.push(sheet.front, sheet.back, sheet.under.left, sheet.under.right);
          }
          if (!gone && !job.current) scene.prepare(pictures.filter((made) => made !== null));
        })();
      });
    })();
    return () => {
      gone = true;
      cancel();
    };
  }, [scene, layout, book, first, turning, held, quiet, covered, picture]);

  /** The book in the scene is on view already, as a movement left it. */
  const shown = useCallback(() => setDrawn(true), []);

  // Without the scene there is no sheet in the air, and the flat pages are in sight.
  return { first, turning: scene ? turning : null, leaving, drawn: drawn && scene !== null, picture, shown, show, jump, prepare, begin, drag, release, finish, rest };
}
