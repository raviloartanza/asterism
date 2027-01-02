"use client";

/**
 * The hand's ways of turning (PRD FR-18): a page corner dragged, a swipe, the arrow keys.
 * A tap, wherever it is, stays a tap.
 */
import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { cornerAt, cornerOf, type Held, type Layout } from "@/book/open-book";

type Grab = {
  pointer: number;
  /** Null while a swipe has not yet shown which way it goes. */
  direction: 1 | -1 | null;
  held: Held;
  from: { x: number; y: number };
  /** A corner that is under the pointer follows it; any other follows its movement. */
  follows: "pointer" | "movement";
  dragging: boolean;
  last: { x: number; at: number };
  velocity: number;
};

/** A pointer that travels less than this has tapped; a swipe shows itself past the second. */
const TAP = 6;
const SWIPE = 16;
/** Where the corner does not stay under the finger, it moves twice as far. */
const GAIN = 2;

export function useTurnInput({
  layout,
  begin,
  drag,
  release,
  finish,
  turning,
}: {
  layout: Layout | null;
  begin: (direction: 1 | -1, held: Held, by: "play" | "drag") => boolean;
  drag: (point: { x: number; y: number }) => void;
  release: (velocity: number) => void;
  finish: () => void;
  turning: boolean;
}) {
  const grab = useRef<Grab | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!step || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // In a field, on a text box, or along the dock the arrows mean something else; on the page
      // buttons they turn.
      const target = event.target as Element;
      if (target.closest?.("input, textarea, select, [contenteditable], [data-item]")) return;
      if (target.closest?.("[data-chrome]") && !target.closest("[data-turns]")) return;
      event.preventDefault();
      begin(step, "bottom", "play");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [begin]);

  const pointOf = (event: PointerEvent) => {
    const view = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - view.left, y: event.clientY - view.top };
  };

  const end = (event: PointerEvent, velocity: number) => {
    const held = grab.current;
    if (!held || held.pointer !== event.pointerId) return;
    grab.current = null;
    (event.currentTarget as HTMLElement).style.cursor = "";
    if (held.dragging) {
      dragged.current = true;
      release(velocity);
    }
  };

  return {
    onPointerDownCapture(event: PointerEvent) {
      // A second finger is no turn: it takes the swipe back.
      if (!event.isPrimary && grab.current) {
        if (grab.current.dragging) release(0);
        grab.current = null;
      }
      dragged.current = false;
      if (!layout || !event.isPrimary || event.button !== 0 || grab.current) return;
      // Where the hand draws, no corner and no swipe turns the sheet.
      if ((event.target as Element).closest("[data-item], [data-chrome], [data-controls], [data-draws]")) return;
      // Something being waited for can be cut short: the sheet lands.
      if (turning) return finish();

      const point = pointOf(event);
      const corner = cornerAt(layout, point);
      // With Write in use, a drag across a page gives a new box its width.
      if (!corner && (event.pointerType === "mouse" || (event.target as Element).closest("[data-writes]"))) return;
      grab.current = {
        pointer: event.pointerId,
        direction: corner?.direction ?? null,
        held: corner?.held ?? (point.y < layout.right.y + layout.right.height / 2 ? "top" : "bottom"),
        from: point,
        // On a single page the far side of the turn is off the screen: the finger's movement
        // counts double there, so that half a page of it turns the sheet.
        follows: corner && layout.shown === 2 ? "pointer" : "movement",
        dragging: false,
        last: { x: point.x, at: event.timeStamp },
        velocity: 0,
      };
    },

    onPointerMove(event: PointerEvent) {
      const held = grab.current;
      if (!layout) return;
      if (!held) {
        const over = !turning && cornerAt(layout, pointOf(event)) && !(event.target as Element).closest("[data-item], [data-draws]");
        (event.currentTarget as HTMLElement).style.cursor = over ? "grab" : "";
        return;
      }
      if (held.pointer !== event.pointerId) return;
      const point = pointOf(event);
      const across = point.x - held.from.x;
      const down = point.y - held.from.y;
      if (!held.dragging) {
        const far = held.direction
          ? Math.hypot(across, down) >= TAP
          : Math.abs(across) >= SWIPE && Math.abs(across) > 1.5 * Math.abs(down);
        if (!far) return;
        const direction = held.direction ?? (across < 0 ? 1 : -1);
        if (!begin(direction, held.held, "drag")) {
          grab.current = null;
          return;
        }
        held.direction = direction;
        held.dragging = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        (event.currentTarget as HTMLElement).style.cursor = "grabbing";
      }
      const elapsed = event.timeStamp - held.last.at;
      if (elapsed > 0) {
        held.velocity = 0.4 * held.velocity + 0.6 * ((point.x - held.last.x) / elapsed);
        held.last = { x: point.x, at: event.timeStamp };
      }
      if (held.follows === "pointer") return drag(point);
      const corner = cornerOf(layout, held.direction!, held.held);
      drag({ x: corner.x + GAIN * across, y: corner.y + down });
    },

    onPointerUp(event: PointerEvent) {
      const held = grab.current;
      // A pointer that rested before it let go has no speed left.
      end(event, held && event.timeStamp - held.last.at < 80 ? held.velocity : 0);
    },

    onPointerCancel(event: PointerEvent) {
      end(event, 0);
    },

    /** The click that ends a drag is not a tap on the page. */
    onClickCapture(event: MouseEvent) {
      if (!dragged.current) return;
      dragged.current = false;
      event.stopPropagation();
      event.preventDefault();
    },
  };
}
