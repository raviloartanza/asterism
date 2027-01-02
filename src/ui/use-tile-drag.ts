"use client";

/**
 * Dragging a tile of a catalogue onto a page: a photo's print, a sticker off its sheet, or a
 * piece of a ready style. A
 * press that moves lifts it; a finger first holds it, so that the list can still be scrolled.
 * It is carried above the finger, leans as it is drawn along, and goes back where no page is.
 */
import { useEffect, useLayoutEffect, useRef, type PointerEvent as Pressed, type RefObject } from "react";
import { durationOf } from "./dock";

/** How far a pointer goes before a press is a drag, and how long a finger holds to lift. */
const FAR = 8;
const HELD = 350;
/** How far over the finger a lifted tile is held, so that it is seen. */
const ABOVE = 40;
/** The most it leans as it is drawn along, in degrees, and how quickly it does. */
const LEAN = { most: 8, per: 0.35 };

type Drag<T> = {
  item: T;
  pointer: number;
  finger: boolean;
  x: number;
  y: number;
  timer: number;
  ghost: HTMLElement | null;
  lean: number;
  last: number;
};

/** One of the two figures of a `translate`. */
const parse = (value: string, at: 0 | 1) => parseFloat(value.split(" ")[at] ?? "0") || 0;

export function useTileDrag<T extends { id: string }>({
  list,
  tile,
  ghost: ghostOf,
  onLetGo,
  watch,
}: {
  list: RefObject<HTMLElement | null>;
  /** What finds the tile of an item in the list. */
  tile: (id: string) => string;
  /** What is carried: made from the tile's picture, or the tile, which it covers where that stands. */
  ghost: (picture: HTMLElement) => HTMLElement;
  /**
   * Let go at a point of the window, as large as `from`; false where no page is, else when it
   * lies there.
   */
  onLetGo: (item: T, point: { x: number; y: number }, from: DOMRect) => false | Promise<unknown>;
  /** The list comes and goes with what it holds: listened to anew as this changes. */
  watch: unknown;
}) {
  const drag = useRef<Drag<T> | null>(null);
  /** A drag that ended must not also count as a press. */
  const swallow = useRef(false);

  const tileOf = (item: T) => list.current?.querySelector<HTMLElement>(tile(item.id)) ?? null;

  /** The drag is over: its picture goes back, or stays until the page has it. */
  const end = (placed: false | Promise<unknown> = false) => {
    const now = drag.current;
    if (!now) return;
    drag.current = null;
    window.clearTimeout(now.timer);
    const { ghost } = now;
    if (!ghost) return;
    const from = tileOf(now.item);
    const gone = () => {
      ghost.remove();
      from?.removeAttribute("data-lifted");
    };
    if (placed) return void placed.then(gone, gone);
    // Back to where it was taken from; under less motion it is simply there again.
    if (!ghost.animate || !from || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return gone();
    const to = from.getBoundingClientRect();
    const at = ghost.getBoundingClientRect();
    const back = ghost.animate(
      [{ translate: ghost.style.translate }, { translate: `${parse(ghost.style.translate, 0) + to.x - at.x}px ${parse(ghost.style.translate, 1) + to.y - at.y}px`, rotate: "0deg" }],
      { duration: durationOf("--duration-panel-close"), easing: getComputedStyle(document.documentElement).getPropertyValue("--ease-panel-close").trim() || "ease" },
    );
    void back.finished.then(gone, gone);
  };

  const follow = (now: Drag<T>, x: number, y: number) => {
    const ghost = now.ghost!;
    const wanted = Math.max(-LEAN.most, Math.min(LEAN.most, (x - now.last) * LEAN.per));
    now.lean += (wanted - now.lean) / 3;
    now.last = x;
    ghost.style.translate = `${x - now.x}px ${y - now.y - (now.finger ? ABOVE : 0)}px`;
    ghost.style.rotate = `${now.lean.toFixed(2)}deg`;
  };

  const lift = (now: Drag<T>, x: number, y: number) => {
    window.clearTimeout(now.timer);
    const from = tileOf(now.item)!;
    now.ghost = ghostOf(from.querySelector<HTMLElement>("img, canvas") ?? from);
    document.body.append(now.ghost);
    from.setAttribute("data-lifted", "");
    follow(now, x, y);
  };

  const press = (event: Pressed, item: T) => {
    if (event.button !== 0 || drag.current) return;
    swallow.current = false;
    const now: Drag<T> = {
      item,
      pointer: event.pointerId,
      finger: event.pointerType === "touch",
      x: event.clientX,
      y: event.clientY,
      timer: 0,
      ghost: null,
      lean: 0,
      last: event.clientX,
    };
    drag.current = now;
    if (now.finger) now.timer = window.setTimeout(() => drag.current === now && lift(now, now.x, now.y), HELD);
  };

  const latest = useRef({ onLetGo, end, follow, lift });
  useLayoutEffect(() => {
    latest.current = { onLetGo, end, follow, lift };
  });

  useEffect(() => {
    const move = (event: PointerEvent) => {
      const now = drag.current;
      if (!now || event.pointerId !== now.pointer) return;
      if (now.ghost) return latest.current.follow(now, event.clientX, event.clientY);
      if (Math.hypot(event.clientX - now.x, event.clientY - now.y) < FAR) return;
      // A finger that moves before it is up is scrolling.
      if (now.finger) return latest.current.end();
      latest.current.lift(now, event.clientX, event.clientY);
    };
    const up = (event: PointerEvent) => {
      const now = drag.current;
      if (!now || event.pointerId !== now.pointer) return;
      if (!now.ghost) return latest.current.end();
      swallow.current = true;
      const from = now.ghost.getBoundingClientRect();
      latest.current.end(latest.current.onLetGo(now.item, { x: from.x + from.width / 2, y: from.y + from.height / 2 }, from));
    };
    const cancel = () => latest.current.end();
    // A finger that drags a tile must not scroll the list from under it.
    const still = (event: TouchEvent) => void (drag.current?.ghost && event.preventDefault());
    const here = list.current;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    here?.addEventListener("touchmove", still, { passive: false });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      here?.removeEventListener("touchmove", still);
      latest.current.end();
    };
  }, [watch, list]);

  return {
    press,
    /**
     * Whether the click that has come was the end of a drag, which is no press. A drag that
     * ends away from its tile sends none: one from the keyboard, which counts no buttons, is
     * a press all the same.
     */
    swallowed(click: { detail: number }) {
      const was = swallow.current;
      swallow.current = false;
      return was && click.detail > 0;
    },
  };
}
