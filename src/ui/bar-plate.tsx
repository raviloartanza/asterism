"use client";

/**
 * The small plate at the item bar, or at the dock while Draw is in use (DESIGN.md, The three
 * places; Drawing): what is changed most, without opening the panel. It stands over the bar, under it
 * where there is no room, and on a phone over the docked bar with the item left in view. The
 * plate stands at once; what it holds (plate-content.tsx) may still be on its way.
 */
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from "react";

export type Plate = "typeface" | "colour" | "mount" | "width";
const NAMES: Record<Plate, string> = { typeface: "Typeface", colour: "Colour", mount: "Mount", width: "Width" };
/** Between the plate and the bar, and the window's edge. */
const GAP = 8;
/** As high as a plate needs to be to be of use; what does not fit in it scrolls. */
const ENOUGH = 240;

type Edges = { top: number; bottom: number };

/**
 * Over the bar or under it: `edge` is where the plate's near side stands from the top of the
 * window, and `room` how high it may be.
 */
export function placeFor({ bar, item, height, wanted }: { bar: Edges; item?: Edges; height: number; wanted: number }) {
  const itemUnder = item && item.top >= bar.bottom - 1;
  const itemOver = item && item.bottom <= bar.top + 1;
  const over = { above: true, edge: bar.top - GAP, room: bar.top - (itemOver ? item.bottom : 0) - GAP * 2 };
  const low = itemUnder ? item.bottom : bar.bottom;
  const under = { above: false, edge: low + GAP, room: height - low - GAP * 2 };
  if (over.room >= wanted) return over;
  if (under.room >= wanted) return under;
  // Neither has it: the roomier side of the bar, the item or no.
  const full = [
    { ...over, room: bar.top - GAP * 2 },
    { above: false, edge: bar.bottom + GAP, room: height - bar.bottom - GAP * 2 },
  ];
  return full[0].room >= full[1].room ? full[0] : full[1];
}

export function BarPlate({
  kind,
  item,
  piece,
  byKey,
  onClose,
  children,
}: {
  kind: Plate;
  /** The id of the item whose bar this is. */
  item: string;
  /** The piece of the bar it belongs to. */
  piece: RefObject<HTMLButtonElement | null>;
  /** Asked for by keyboard: the keyboard goes into it. */
  byKey: boolean;
  onClose: () => void;
  /** What it holds; none while that is on its way. */
  children?: ReactNode;
}) {
  const waiting = !children;
  const plate = useRef<HTMLDivElement>(null);
  // Over the bar, or under it, and clear of the item either way, so that what is chosen is
  // seen on it; over the item only where neither side of it has the room.
  useLayoutEffect(() => {
    const element = plate.current!;
    const bar = piece.current!.closest("[role=toolbar]")!.getBoundingClientRect();
    const at = piece.current!.getBoundingClientRect();
    const beside = document.querySelector(`[data-item="${item}"]`)?.getBoundingClientRect();
    element.style.maxHeight = "";
    const wanted = Math.min(element.offsetHeight, ENOUGH);
    const middle = at.left + at.width / 2 - element.offsetWidth / 2;
    const left = Math.max(GAP, Math.min(middle, window.innerWidth - element.offsetWidth - GAP));
    // The window's foot, or the dock's head where the plate would lie on it.
    const dock = document.querySelector(".dock")?.getBoundingClientRect();
    const onDock = dock && dock.top > bar.top && dock.left < left + element.offsetWidth && dock.right > left;
    const height = Math.min(window.visualViewport?.height ?? window.innerHeight, onDock ? dock.top : Infinity);
    const { above, edge, room } = placeFor({ bar, item: beside, height, wanted });
    element.style.top = above ? "" : `${edge}px`;
    element.style.bottom = above ? `${window.innerHeight - edge}px` : "";
    element.style.maxHeight = `${room}px`;
    element.style.left = `${left}px`;
  });
  useLayoutEffect(() => {
    if (!byKey) return;
    const element = plate.current!;
    // Until what it holds is here, the plate itself has the keyboard.
    if (waiting) return element.focus({ preventScroll: true });
    (element.querySelector<HTMLElement>("[aria-pressed=true]") ?? element.querySelector<HTMLElement>("button, input"))?.focus();
  }, [byKey, waiting]);
  useLayoutEffect(() => {
    const away = (event: Event) => {
      const target = event.target as Node;
      if (!plate.current?.contains(target) && !piece.current?.contains(target)) onClose();
    };
    // Before the page takes the press for its own.
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [onClose, piece]);
  const onKeyDown = (event: KeyboardEvent) => {
    // The plate's keys are its own: the book and the bar leave them be.
    event.stopPropagation();
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose();
    piece.current?.focus();
  };
  return (
    <div
      ref={plate}
      role="dialog"
      aria-label={NAMES[kind]}
      aria-busy={waiting || undefined}
      data-waiting={waiting || undefined}
      tabIndex={-1}
      data-chrome
      data-controls
      className="bar-plate plate"
      onKeyDown={onKeyDown}
    >
      <div className="bar-plate-body">{children}</div>
    </div>
  );
}
