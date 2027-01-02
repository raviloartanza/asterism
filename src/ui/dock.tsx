"use client";

/**
 * The one dock (DESIGN.md, Layout and Spacing: the dock): a plate at the bottom in which all
 * that can be done stands. What it holds is the views' to say; here it is one plate through
 * them all. As what it holds changes, what goes fades where it stood, what stays slides to its
 * new place, the plate's width eases, and what comes fades in, all in one short movement, also
 * when the next change comes before the last is over. And the keyboard is never dropped: a
 * piece that goes, or is no longer to be used, hands it to a neighbour.
 */
import { useEffect, useRef, type ComponentPropsWithRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { durationOf, token } from "./duration";
import { anchorOf, GoldTile } from "./gold-tile";
import { Icon } from "./icons/icon";
import type { Meaning } from "./icons/meanings";
import { rove } from "./rove";

/** What moves as a whole: a piece, or a line cut between pieces. */
const PART = "[data-piece]";
export { durationOf };

/** What goes has gone by the first share of the change, and what comes begins after the second:
    the two overlap for a moment only, so that one name is not read through another. */
const GONE = 0.35;
const COMES = 0.25;


const parts = (in_: HTMLElement) => [...in_.querySelectorAll<HTMLElement>(PART)];
/** Laid out and there to be seen. */
const shown = (part: HTMLElement) => part.checkVisibility?.() ?? !part.closest("[hidden]");
/** A piece the keyboard can stand on. */
const usable = (part: HTMLElement) =>
  part.matches("button:enabled, a[href]") && !part.closest("[inert]") && shown(part);

/** Where a part is laid, from the point of the dock that holds still (gold-tile.tsx, `anchorOf`). */
type Place = { left: number; top: number; width: number; height: number };
const placeOf = (part: HTMLElement, body: HTMLElement, [ax, ay]: [number, number]): Place => ({
  left: part.offsetLeft - body.offsetWidth * ax,
  top: part.offsetTop - body.offsetHeight * ay,
  width: part.offsetWidth,
  height: part.offsetHeight,
});
const moved = (a: Place, b: Place) => Math.abs(a.left - b.left) > 0.5 || Math.abs(a.top - b.top) > 0.5;

/** Plays the dock's changes: watches what it holds, and eases from how it stood to how it stands. */
function play(dock: HTMLElement, plate: HTMLElement, body: HTMLElement, ghosts: HTMLElement) {
  /** The dock as it was last seen at rest: what stood where, and how large the plate was. */
  let last = new Map<HTMLElement, Place>();
  let size = { width: 0, height: 0 };
  const read = () => {
    const anchor = anchorOf(body);
    last = new Map(parts(body).filter(shown).map((part) => [part, placeOf(part, body, anchor)]));
    size = { width: body.offsetWidth, height: body.offsetHeight };
  };

  const change = () => {
    if (!dock.animate || !size.width) return read();
    const now = parts(body).filter(shown);
    const stays = now.filter((part) => last.has(part));
    const comes = now.filter((part) => !last.has(part));
    const goes = [...last.keys()].filter((part) => !now.includes(part));
    const resized = size.width !== body.offsetWidth || size.height !== body.offsetHeight;
    const anchor = anchorOf(body);
    const [ax, ay] = anchor;
    if (!comes.length && !goes.length && !resized && stays.every((part) => !moved(last.get(part)!, placeOf(part, body, anchor)))) {
      return;
    }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Where the dock lies after the page, a piece on its way from its old place would reach
    // past it, and a phone zooms out to hold whatever reaches past it: nothing slides there.
    const still = calm || dock.hasAttribute("data-flows");
    const timing = calm
      ? { duration: durationOf("--duration-reduced"), easing: "linear" }
      : { duration: durationOf("--duration-panel-open"), easing: token("--ease-panel-open") || "ease" };
    /** What an element shows of a movement still under way, and then stops it. */
    const caught = (part: HTMLElement) => {
      const style = getComputedStyle(part);
      const [x, y] = style.translate === "none" ? [0, 0] : style.translate.split(" ").map((n) => parseFloat(n) || 0);
      const opacity = Number(style.opacity);
      part.getAnimations().forEach((running) => running.id === "dock" && running.cancel());
      return { x, y: y ?? 0, opacity };
    };
    const animate = (part: Element, frames: Keyframe[], how = timing) => (part.animate(frames, how).id = "dock");
    // The fades keep their own time: under the movement's ease they would be over at once.
    const fading = { ...timing, easing: "linear" };

    for (const part of stays) {
      const from = last.get(part)!;
      const to = placeOf(part, body, anchor);
      const { x, y, opacity } = caught(part);
      const [dx, dy] = still ? [0, 0] : [from.left + x - to.left, from.top + y - to.top];
      if (dx || dy || opacity < 1) {
        animate(part, [{ translate: `${dx}px ${dy}px`, opacity }, { translate: "0px 0px", opacity: 1 }]);
      }
    }
    for (const part of comes) {
      caught(part);
      animate(part, [{ opacity: 0 }, { opacity: 0, offset: COMES }, { opacity: 1 }], fading);
    }
    for (const part of goes) {
      // What went fades where it stood, as a picture of itself that nothing can reach.
      const from = last.get(part)!;
      const ghost = part.cloneNode(true) as HTMLElement;
      ghost.removeAttribute("data-piece");
      ghost.removeAttribute("id");
      ghost.removeAttribute("hidden");
      Object.assign(ghost.style, {
        position: "absolute",
        left: `calc(${ax * 100}% + ${from.left}px)`,
        top: `calc(${ay * 100}% + ${from.top}px)`,
        width: `${from.width}px`,
        height: `${from.height}px`,
        margin: "0",
      });
      ghosts.append(ghost);
      const gone = () => ghost.remove();
      const fade = [{ opacity: 1 }, { opacity: 0, offset: GONE }, { opacity: 0 }];
      void ghost.animate(fade, { ...fading, fill: "forwards" }).finished.then(gone, gone);
    }
    // The plate is as large as the dock, so it is laid anew already: how it stood is what was
    // read at rest, or, with its last easing still under way, how far that has come.
    const easing = plate.getAnimations();
    const from = easing.length ? { width: plate.offsetWidth, height: plate.offsetHeight } : size;
    easing.forEach((running) => running.cancel());
    for (const held of [body, ghosts]) held.getAnimations().forEach((running) => running.id === "dock" && running.cancel());
    if (!calm && resized) {
      const to = { width: body.offsetWidth, height: body.offsetHeight };
      // Only what differs is given: a width that the styles are still bringing about stays theirs,
      // where one given to the plate would stop short of it and jump.
      const differing = (["width", "height"] as const).filter((side) => from[side] !== to[side]);
      plate.animate([from, to].map((at) => Object.fromEntries(differing.map((side) => [side, `${at[side]}px`]))), timing);
      // What the plate holds, and what fades where it stood, are cut at its edge as it goes:
      // nothing hangs over it on either side of the change.
      const edge = (at: typeof from) => {
        const [wide, high] = [to.width - at.width, to.height - at.height];
        const sides = [high * ay, wide * (1 - ax), high * (1 - ay), wide * ax];
        // The shorter way of saying it, where both sides are alike.
        return { clipPath: `inset(${(ax === 0.5 ? sides.slice(0, 3) : sides).map((side) => `${side}px`).join(" ")})` };
      };
      for (const held of [body, ghosts]) animate(held, [edge(from), edge(to)]);
    }
    read();
  };

  const changes = new MutationObserver(change);
  changes.observe(body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["hidden", "data-state", "data-offered"],
  });
  // A sky that gives up takes its piece with it, by a mark on the page (globals.css).
  changes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-sky"] });
  // A window of another size is another layout, and the dock may come to its size by its styles
  // alone, late or over a while: either is read as it stands, and nothing is eased into it.
  const sizes = window.ResizeObserver ? new ResizeObserver(read) : null;
  sizes?.observe(document.documentElement);
  sizes?.observe(body);
  // It tells of the page as soon as that is laid out: asking now would lay it out a second time.
  if (!sizes) read();
  return () => {
    changes.disconnect();
    sizes?.disconnect();
  };
}

/** Keeps the keyboard in the dock while what it stands on goes or is disabled. */
function keep(dock: HTMLElement) {
  /** The piece the keyboard is on, and its place among the others. */
  let held: { piece: HTMLElement; at: number } | null = null;
  const focused = (event: Event) => {
    const piece = (event.target as Element).closest<HTMLElement>(PART);
    held = piece && dock.contains(piece) ? { piece, at: parts(dock).indexOf(piece) } : null;
  };
  // A press elsewhere takes the visitor out of the dock: it is not theirs to be led back to.
  const pressed = (event: Event) => {
    if (!dock.contains(event.target as Node)) held = null;
  };
  const check = () => {
    if (!held) return;
    const { piece, at } = held;
    if (dock.contains(piece) && usable(piece)) return void (held.at = parts(dock).indexOf(piece));
    const active = document.activeElement;
    // Taken elsewhere meanwhile, as to the cover: left where it is.
    if (active && active !== document.body && active !== piece && !active.closest("[inert]")) return;
    const all = parts(dock);
    const same = all.find((other) => other.dataset.piece === piece.dataset.piece && usable(other));
    const near = [0, -1, 1, -2, 2, -3, 3, -4, 4].map((by) => all[at + by]).find((other) => other && usable(other));
    (same ?? near ?? all.find(usable))?.focus({ preventScroll: true });
  };
  document.addEventListener("focusin", focused);
  document.addEventListener("pointerdown", pressed, true);
  const changes = new MutationObserver(check);
  changes.observe(dock, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["disabled", "inert", "hidden", "data-state"],
  });
  return () => {
    changes.disconnect();
    document.removeEventListener("focusin", focused);
    document.removeEventListener("pointerdown", pressed, true);
  };
}

/** More of the window's height than this, and the dock would lie over the line under the book:
    the least book is 30% of the window high and stands in its middle (app/globals.css). */
const TALL = 0.2;

/**
 * The arrows go along a toolbar as well as the Tab key (WAI-ARIA, Toolbar); on the page buttons
 * they turn the page, as they do everywhere else in an open book (use-turn-input.ts).
 */
export function along(event: KeyboardEvent<HTMLElement>) {
  const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
  if (!by && event.key !== "Home" && event.key !== "End") return;
  // Left and right turn the page there; up and down still go along.
  if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && (event.target as Element).closest("[data-turns]")) return;
  const pieces = parts(event.currentTarget).filter(usable);
  const at = pieces.indexOf(event.target as HTMLElement);
  if (at < 0) return;
  event.preventDefault();
  const to = event.key === "Home" ? 0 : event.key === "End" ? pieces.length - 1 : at + by!;
  pieces[(to + pieces.length) % pieces.length].focus();
}

export function Dock({
  state,
  room,
  children,
  onKeyDown,
}: {
  /** What is before the visitor: the styles lay the plate out by it. */
  state: string;
  /** What of the window stands beside the open book, at each side, and how wide the properties
      panel is there: the dock keeps under the book's room (app/globals.css). */
  room?: { left: number; right: number; panel: number };
  children: ReactNode;
  onKeyDown?: (event: KeyboardEvent) => void;
}) {
  const dock = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);

  // Under an open book the dock is one stop for the Tab key; under a closed one its pieces are
  // reached in the order they are seen.
  const open = state === "open";
  useEffect(() => (open ? rove(dock.current!) : undefined), [open]);

  useEffect(() => {
    const stop = [play(dock.current!, plate.current!, body.current!, ghosts.current!), keep(dock.current!)];
    // The closed book keeps room under it for the dock as it stands, however large the text is
    // set; where the dock would lie over the book, the styles lay it after the page, to be
    // scrolled to.
    const page = document.documentElement.style;
    const room = () => {
      const { offsetHeight: tall, dataset } = dock.current!;
      // An open book's dock lies over nothing that is scrolled to, however tall it stands.
      dock.current!.toggleAttribute("data-flows", dataset.state !== "open" && tall > window.innerHeight * TALL);
      if (dataset.state !== "open") page.setProperty("--dock-tall", `${tall}px`);
    };
    const sizes = window.ResizeObserver ? new ResizeObserver(room) : null;
    sizes?.observe(dock.current!);
    return () => {
      stop.forEach((end) => end());
      sizes?.disconnect();
      page.removeProperty("--dock-tall");
    };
  }, []);

  return (
    // What stands on the page is to be found by its landmarks, the dock too.
    <section aria-label="Dock">
      <div
        ref={dock}
        className="dock"
        data-state={state}
        role="toolbar"
        aria-label="Tools"
        data-controls
        data-chrome
        data-keep-clear
        data-solid
        style={room && ({ "--room-left": `${room.left}px`, "--room-right": `${room.right}px`, "--panel-right": `${room.panel}px` } as CSSProperties)}
        onKeyDown={(event) => {
          along(event);
          onKeyDown?.(event);
        }}
      >
        <span ref={plate} className="dock-plate plate" aria-hidden="true" />
        <div ref={body} className="dock-body">
          <GoldTile anchored />
          {children}
        </div>
        <div ref={ghosts} className="dock-ghosts" aria-hidden="true" />
      </div>
    </section>
  );
}

/** One piece of the dock: its icon, and its name under it. */
export function Piece({
  id,
  icon,
  name,
  variant,
  className = "",
  children,
  ...rest
}: ComponentPropsWithRef<"button"> & { id: string; icon?: Meaning; name: string; variant?: "primary" }) {
  return (
    <button
      type="button"
      {...rest}
      data-piece={id}
      data-tip={rest["aria-label"] ?? name}
      data-variant={variant}
      className={`piece ${className}`}
    >
      {icon && <Icon of={icon} size={20} />}
      {children}
      <span className="piece-name">{name}</span>
    </button>
  );
}
