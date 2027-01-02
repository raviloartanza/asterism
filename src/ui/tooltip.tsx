"use client";

/**
 * The tooltip (DESIGN.md, Interface Components): a small plate in the opposite of the surface,
 * with the name of a piece that shows its icon alone, and its key where it has one. It stands at
 * the right of a piece of the rail, and over one elsewhere. It comes after 300 ms under a pointer,
 * at once when the pointer moves on to the next piece and with the keyboard's focus, and with a
 * long press of a finger; Escape and a press take it away. Where the visitor did not ask for it (the keyboard was put on the piece for them), Escape
 * also goes on to what the piece stands in. A piece with its name under it has none. Any control with `data-tip` has one, and
 * `data-key` is its key. One tooltip serves the page.
 */
import { useEffect, useRef } from "react";
import { durationOf } from "./duration";
import { swallowClick } from "./swallow-click";

/** How long a pointer rests before it comes, and how long a finger presses. */
const DELAY = 300;
const HOLD = 500;
/** A pointer that comes to the next piece within this has moved on to it. */
const WARM = 100;
/** How long it stays after a long press is let go. */
const LINGER = 1500;
/** How far a finger may move and still be pressing. */
const SLACK = 10;
const GAP = 8;
/** The keys by which the keyboard is led from piece to piece. */
const LEADS = new Set(["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);

export function Tooltip() {
  const tip = useRef<HTMLDivElement>(null);
  useEffect(() => attach(tip.current!), []);
  // The name is the control's own to a screen reader: said once is enough.
  return <div ref={tip} className="tip plate" popover="manual" aria-hidden="true" />;
}

/** The piece that `target` stands on, where it has a tooltip to show. */
function pieceOf(target: EventTarget | null): HTMLElement | null {
  const piece = target instanceof Element ? target.closest<HTMLElement>("[data-tip]") : null;
  if (!piece) return null;
  const name = piece.querySelector(".piece-name, .save-words");
  // A name that is seen says it already.
  return name && name.getBoundingClientRect().width > 1 ? null : piece;
}

function attach(tip: HTMLElement) {
  let shown: HTMLElement | null = null;
  /** When the pointer last left a name that was shown. */
  let left = -Infinity;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let leaving: ReturnType<typeof setTimeout> | undefined;
  /** Out of use and still seen, going. */
  let going: ReturnType<typeof setTimeout> | undefined;
  /** The finger that presses, and where it began. */
  let finger: { piece: HTMLElement; x: number; y: number; answered: boolean } | null = null;
  /** Whether the keyboard moved last, and not a press. */
  let keys = false;
  /** Whether the last key leads the keyboard about, and whether what is shown was asked for. */
  let led = false;
  let asked = true;

  const gone = () => {
    clearTimeout(going);
    going = undefined;
    tip.removeAttribute("data-going");
    tip.hidePopover?.();
  };
  const hide = () => {
    clearTimeout(waiting);
    clearTimeout(leaving);
    if (!shown) return;
    shown = null;
    tip.removeAttribute("data-shown");
    // It goes in the time it takes to, where it stands.
    tip.setAttribute("data-going", "");
    going = setTimeout(gone, durationOf("--duration-pop-out"));
  };

  const show = (piece: HTMLElement, warm = false) => {
    hide();
    // The one that is going gives way at once, and the next stands in its place.
    if (going !== undefined) gone();
    tip.toggleAttribute("data-warm", warm);
    if (!piece.isConnected) return;
    shown = piece;
    asked = true;
    const key = piece.dataset.key;
    const name = document.createTextNode(piece.dataset.tip!);
    if (key) {
      const cap = document.createElement("kbd");
      cap.textContent = key;
      tip.replaceChildren(name, cap);
    } else tip.replaceChildren(name);
    tip.setAttribute("data-shown", "");
    tip.showPopover?.();
    place(tip, piece);
  };

  const soon = (piece: HTMLElement) => {
    hide();
    if (Date.now() - left < WARM) return show(piece, true);
    waiting = setTimeout(() => show(piece), DELAY);
  };

  const lift = () => {
    clearTimeout(waiting);
    finger = null;
  };

  const over = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const piece = pieceOf(event.target);
    if (piece && piece !== shown) soon(piece);
  };
  const out = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const piece = pieceOf(event.target);
    if (!piece || piece.contains(event.relatedTarget as Node | null)) return;
    if (shown) left = Date.now();
    hide();
  };
  const down = (event: PointerEvent) => {
    keys = false;
    hide();
    lift();
    if (event.pointerType !== "touch") return;
    const piece = pieceOf(event.target);
    if (!piece) return;
    finger = { piece, x: event.clientX, y: event.clientY, answered: false };
    waiting = setTimeout(() => {
      if (!finger) return;
      finger.answered = true;
      show(finger.piece);
      // What the finger lifts from is not pressed by it: the press asked for the name.
      swallowClick();
    }, HOLD);
  };
  const move = (event: PointerEvent) => {
    if (finger && !finger.answered && Math.hypot(event.clientX - finger.x, event.clientY - finger.y) > SLACK) lift();
  };
  const up = () => {
    if (finger?.answered) leaving = setTimeout(hide, LINGER);
    else clearTimeout(waiting);
    finger = null;
  };
  const menu = (event: Event) => {
    // A long press would open the browser's own menu over the name.
    if (finger) event.preventDefault();
  };
  const key = (event: KeyboardEvent) => {
    keys = true;
    if (event.key !== "Escape") return void (led = LEADS.has(event.key));
    if (!shown) return;
    if (asked) {
      event.preventDefault();
      event.stopPropagation();
    }
    hide();
  };
  const focused = (event: FocusEvent) => {
    const piece = keys ? pieceOf(event.target) : null;
    if (!piece) return;
    show(piece);
    asked = led;
  };
  const blurred = (event: FocusEvent) => {
    if (event.target === shown) hide();
  };

  const stop = new AbortController();
  // Before anyone else hears them: Escape is the tooltip's first.
  const how = { capture: true, signal: stop.signal };
  document.addEventListener("pointerover", over, how);
  document.addEventListener("pointerout", out, how);
  window.addEventListener("pointerdown", down, how);
  window.addEventListener("pointermove", move, how);
  window.addEventListener("pointerup", up, how);
  window.addEventListener("pointercancel", lift, how);
  window.addEventListener("contextmenu", menu, how);
  window.addEventListener("keydown", key, how);
  document.addEventListener("focusin", focused, how);
  document.addEventListener("focusout", blurred, how);
  window.addEventListener("scroll", hide, how);
  window.addEventListener("resize", hide, how);
  return () => {
    hide();
    gone();
    stop.abort();
  };
}

/** At the right of a piece of the rail; else over it, in its middle, or under it where there is
    no room above. */
function place(tip: HTMLElement, piece: HTMLElement) {
  const at = piece.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = tip;
  if (piece.closest("[data-rail]")) {
    tip.dataset.side = "right";
    tip.style.left = `${at.right + GAP}px`;
    tip.style.top = `${Math.max(GAP, at.top + (at.height - height) / 2)}px`;
    return;
  }
  const left = Math.min(Math.max(GAP, at.left + (at.width - width) / 2), window.innerWidth - width - GAP);
  const top = at.top - height - GAP;
  tip.dataset.side = top >= GAP ? "above" : "below";
  tip.style.left = `${Math.max(GAP, left)}px`;
  tip.style.top = `${top >= GAP ? top : at.bottom + GAP}px`;
}
