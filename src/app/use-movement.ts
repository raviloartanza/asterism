"use client";

/**
 * The opening and the closing as the page lives them (DESIGN.md, Effects: Cover open;
 * docs/ARCHITECTURE.md, "Motion"): what they are played with is made ready, the scene is asked
 * to play, and the interface of both books gives way with it. Cut short by a press, it runs
 * on to its end quickly; it ends where the full movement would in every case.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { Constellation } from "@/book/constellation";
import { openBookLayout, type Layout } from "@/book/open-book";
import { panelsOf, recall } from "./regions";
import type { Book } from "@/book/types";
import type { ClosedBookHandle } from "@/cover/closed-book";
import type { Pictures } from "@/page/pictures";
import type { Movement, MovementView, Scene, Told, Way } from "@/scene";
import type { Sky } from "@/sky/sky";
import { swallowClick } from "@/ui/swallow-click";

/** The closed book, as a movement needs it. */
export type ClosedSide = {
  cover: RefObject<ClosedBookHandle | null>;
  /** The closed book's stage: its interface leaves and returns with the movement. */
  stage: RefObject<HTMLElement | null>;
  /** The sky round both books: it dims and slows on the movement's clock. */
  sky: RefObject<Sky | null>;
  /** The figure the opening is to gild, or none where the book has its gold already. */
  gilding: Constellation | null;
  /** Has the closed book in the scene hold its gold, and the drawing make way. */
  dress: () => void;
};

/** The keys that hurry a movement to its end; a click or a tap does too. */
const HURRIES = new Set(["Enter", " ", "Escape"]);

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** What a movement is painted with, fetched when it is first needed, and not with the page. */
const painting = () => import("./movement-view");

export function useMovement({
  scene,
  closed,
  live,
  layout,
  book,
  first,
  pictures,
  root,
  beside,
  open,
  ended,
}: {
  scene: Scene | null;
  /** None where there is no closed book to move from. */
  closed: ClosedSide | undefined;
  /** Whether the open book is the view. */
  live: boolean;
  layout: Layout | null;
  book: Book;
  /** The page it lies open at. */
  first: RefObject<number>;
  pictures: Pictures;
  root: RefObject<HTMLDivElement | null>;
  /** What of the open book stands outside it, and gives way with it. */
  beside?: RefObject<HTMLElement | null>;
  /** Puts the scene into the open book. */
  open: () => void;
  /** The movement is over, at this book. */
  ended: (way: Way) => void;
}) {
  /** A movement that could not be made ready: the views give way by a cross-fade instead. */
  const [failed, setFailed] = useState(false);
  const moves = scene !== null && closed !== undefined && !failed && !calm();

  const [wasLive, setWasLive] = useState(false);
  if (live && !wasLive) setWasLive(true);
  /** The movement that is due, if any: toward the open book until it has once been the view. */
  const due: Way | null = !moves || live ? null : wasLive ? "close" : "open";

  /** It is being played. */
  const [playing, setPlaying] = useState(false);
  const movement = useRef<{ made: Movement; way: Way } | null>(null);
  /** The due movement is not to be made any more, or has been. */
  const spent = useRef(false);
  /** Asked to be over before it could begin: how, once it does. */
  const asked = useRef<"hurry" | "finish" | null>(null);

  const latest = useRef({ closed, book, open, ended });
  useLayoutEffect(() => {
    latest.current = { closed, book, open, ended };
  });

  /** Both books' own interface is its own again. */
  const unmark = useCallback(() => {
    movement.current = null;
    latest.current.closed?.cover.current?.handOver();
    latest.current.closed?.stage.current?.removeAttribute("data-moving");
  }, []);

  useEffect(() => {
    if (due === null) {
      spent.current = false;
      asked.current = null;
      return;
    }
    if (!layout || spent.current || movement.current) return;
    let gone = false;

    const begin = (view: MovementView) => {
      // Turned back before anything had moved.
      if (spent.current) return;
      const { closed } = latest.current;
      const stage = closed!.stage.current!;
      const element = root.current!;
      /** Whether the figure's gold is still to be laid, and the sky to be told of it. */
      let gilding = due === "open" && closed!.gilding !== null;
      /** A book that has its gold opens with a quick ring over the sky, as the clasp gives way. */
      let ring = due === "open" && closed!.gilding === null;
      const told: Told = {
        moment({ arrive, leave, dim, wave, clasp }) {
          // The clasp gives way: the light waited by passes into what comes from the pages.
          if (clasp > 0) closed!.cover.current?.handOver();
          if (ring && clasp > 0) {
            ring = false;
            closed!.sky.current?.wave(true);
          }
          element.style.setProperty("--arrive", String(arrive));
          beside?.current?.style.setProperty("--arrive", String(arrive));
          stage.style.setProperty("--leave", String(leave));
          closed!.sky.current?.dim(dim);
          // The figure has turned to gold: light goes out from the book over all the stars.
          if (gilding && wave >= 1) {
            gilding = false;
            closed!.sky.current?.wave();
          }
        },
        done(way) {
          flushSync(() => {
            setPlaying(false);
            unmark();
            latest.current.ended(way);
          });
        },
      };
      spent.current = true;
      // The light that was waited by goes out over what comes.
      closed!.cover.current!.passOn();
      // All in one task: what the eye gets next is the movement's first frame.
      flushSync(() => setPlaying(true));
      stage.setAttribute("data-moving", "");
      closed!.dress();
      if (due === "open") latest.current.open();
      const made = due === "open" ? scene!.opening(view, told) : scene!.closing(view, told);
      movement.current = { made, way: due };
      if (asked.current) made[asked.current]();
    };

    void (async () => {
      try {
        const { closed, book } = latest.current;
        const figure = due === "open" ? closed!.gilding : null;
        const cover = closed!.cover.current!;
        // Where the great wave will go out, the book holds still for it before its clasp.
        const holds = figure !== null && (closed!.sky.current?.waves() ?? false);
        const flash = due === "open" && !figure;
        const { movementView } = await painting();
        const view = await movementView(pictures, { book, layout, first: first.current, cover, figure, holds, flash });
        await scene!.ready(view);
        if (!gone) begin(view);
      } catch {
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, [due, layout, scene, pictures, first, root, beside, unmark]);

  // The scene is lost, or the view goes: nothing of a movement is left behind.
  useEffect(
    () => () => {
      const was = movement.current;
      if (!was) return;
      unmark();
      setPlaying(false);
      // The open book is told it is there by being able to draw; the closed one only by this.
      if (was.way === "close") queueMicrotask(() => latest.current.ended("close"));
    },
    [scene, unmark],
  );

  /** "hurry": the rest of it runs by quickly. "finish": it is at its end at once. */
  const cut = useCallback((how: "hurry" | "finish") => {
    if (movement.current) movement.current.made[how]();
    else if (asked.current !== "finish") asked.current = how;
  }, []);

  const waiting = due !== null || playing;
  useEffect(() => {
    if (!waiting) return;
    const press = (event: PointerEvent) => {
      event.stopPropagation();
      event.preventDefault();
      swallowClick();
      cut("hurry");
    };
    const key = (event: KeyboardEvent) => {
      if (!HURRIES.has(event.key) || event.repeat) return;
      event.stopPropagation();
      event.preventDefault();
      cut("hurry");
    };
    // Another width, or a turned device, is another layout from the ground up: it ends at once.
    // The bars and the keyboard of a phone's browser only change the height: it goes on.
    const width = document.documentElement.clientWidth;
    const resized = () => {
      if (document.documentElement.clientWidth !== width) cut("finish");
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("resize", resized);
    return () => {
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("resize", resized);
    };
  }, [waiting, cut]);

  // A movement under way follows the window's new height.
  useEffect(() => {
    if (layout) movement.current?.made.lay(layout);
  }, [layout]);

  /** Whether there is a movement to turn back: one under way, or a closing about to be. */
  const underway = useCallback(() => movement.current !== null || (due === "close" && !spent.current), [due]);

  const turn = useCallback(
    (way: Way) => {
      const now = movement.current;
      if (now) {
        now.way = way;
        now.made.turn(way);
      } else if (due === "close" && way === "open") {
        // Nothing has moved yet: the open book is still as it was.
        spent.current = true;
        latest.current.ended("open");
      }
    },
    [due],
  );

  return { moves, playing, due, underway, turn };
}

/** What the visitor does first: from then on the next opening may be made ready. */
const TOUCHES = ["pointermove", "pointerdown", "keydown"] as const;
/** And this long into the closed book's first wait it is made ready unasked, past the first load. */
const QUIET = 6000;
/** The longest an idle moment is waited for: a page that keeps drawing may never have one. */
const IDLE = 2000;

/**
 * While the book waits closed, the pages its cover will show are painted, and the scene gets
 * everything built and sent, so that one click opens it at once. The first time, not before
 * the visitor does something or has been quiet a while: the first load owes that nothing, and
 * on a touch screen the first thing done may be the tap that opens. Once the closed book has
 * been away, opened or giving way to a new one, at once as it stands there again.
 */
export function useWarmUp(
  scene: Scene | null,
  waiting: boolean,
  { cover, book, pictures }: { cover: RefObject<ClosedBookHandle | null>; book: () => Book; pictures: Pictures },
) {
  const latest = useRef({ book });
  useLayoutEffect(() => {
    latest.current = { book };
  });
  /** It has been made ready once, or has been away. */
  const warmed = useRef(false);

  useEffect(() => {
    if (!waiting) warmed.current = true;
    if (!scene || !waiting || calm()) return;
    let gone = false;
    let idle = 0;
    let quiet = 0;
    const warm = () => {
      stop();
      const run = async () => {
        if (gone) return;
        const book = latest.current.book();
        const viewport = {
          width: document.documentElement.clientWidth,
          height: window.innerHeight,
          dpr: window.devicePixelRatio || 1,
          touch: window.matchMedia?.("(pointer: coarse)").matches,
        };
        // As the book will lie: with the panels the browser remembers.
        const layout = openBookLayout(viewport, panelsOf(recall(viewport)));
        const { movementView } = await painting();
        const view = await movementView(pictures, {
          book,
          layout,
          first: book.lastPage,
          cover: cover.current!,
          figure: null,
          holds: false,
          // The map of the figure that will flash, where the book has its gold.
          flash: true,
        });
        if (gone) return;
        warmed.current = true;
        await scene.ready(view);
      };
      // Readiness is a gain only: what fails here is tried again as the book is opened.
      const start = () => void run().catch(() => {});
      idle = window.requestIdleCallback?.(start, { timeout: IDLE }) ?? window.setTimeout(start, 200);
    };
    const stop = () => {
      window.clearTimeout(quiet);
      TOUCHES.forEach((type) => window.removeEventListener(type, warm, true));
    };
    if (warmed.current) warm();
    else {
      quiet = window.setTimeout(warm, QUIET);
      TOUCHES.forEach((type) => window.addEventListener(type, warm, true));
    }
    return () => {
      gone = true;
      stop();
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [scene, waiting, cover, pictures]);
}
