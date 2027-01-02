"use client";

/**
 * A panel of the editor (DESIGN.md, Layout and Spacing; Interface Components: Panel): the left
 * one beside the rail and the properties panel at the right edge, from the top of the window to
 * its foot; on a phone either comes from below over the bar, and can be pulled down again. It
 * takes nothing away from the book: pages turn, are written on, and the book closes with it open.
 * Folded it stays where it slid to, out of reach.
 */
import { Component, useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Button } from "./button";
import { durationOf } from "./duration";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import { pictureOf, rise } from "./panel-motion";
import { useLeaving } from "./use-leaving";

/** Pulled down further than this, a panel from below goes. */
const PULL = 64;

/**
 * The piece of a panel the keyboard goes to, so that its ring is never round the whole panel:
 * the one in use among the first pieces, else the first of them, else the way out.
 */
function pieceOf(panel: HTMLElement) {
  // Past the head, which in a low window stands in what scrolls.
  const first = [...panel.querySelectorAll<HTMLElement>('.side-panel-body:not([data-ghost]) button:not([disabled], [tabindex="-1"])')].find(
    (button) => !button.closest(".side-panel-lead, .side-panel-top"),
  );
  const chosen = first?.parentElement?.querySelector<HTMLElement>(':scope > [aria-pressed="true"]');
  return chosen ?? first ?? panel.querySelector<HTMLElement>("[data-close]")!;
}

const partsOf = (body: HTMLElement) => [...body.querySelectorAll<HTMLElement>(".panel-part[aria-labelledby]")];

type Held = { holds: string; body: RefObject<HTMLDivElement | null>; children: ReactNode };

/** What is held, taken as a picture before it goes: a class, which alone is asked in time. */
class Holding extends Component<Held> {
  getSnapshotBeforeUpdate({ holds }: Held) {
    return holds === this.props.holds ? null : pictureOf(this.props.body.current);
  }
  componentDidUpdate(_: Held, __: unknown, lay?: (() => void) | null) {
    lay?.();
  }
  render() {
    return this.props.children;
  }
}

export function SidePanel({
  label,
  panel,
  side,
  size,
  holds,
  open,
  asked = 0,
  head,
  above,
  waiting,
  low = false,
  onFold,
  children,
}: {
  /** What it holds, by name: at its head, at the button that folds it, and to a screen reader. */
  label: string;
  panel: "left" | "right";
  /** Where it stands: at its side, or from below on a phone. */
  side: "left" | "right" | "bottom";
  /** How high it rises from below, in CSS pixels. */
  size?: number;
  /** What it holds: as this changes the panel stands still, and what is in it changes. */
  holds: string;
  open: boolean;
  /** How often the visitor has asked for it: then the keyboard goes into it as it comes. */
  asked?: number;
  /** A row over the name: at the left, the title with the saved state, undo, and redo. */
  head?: ReactNode;
  /** What stands beside the name. */
  above?: ReactNode;
  /** What it holds is not here yet: the panel stands, and a light runs round its edge. */
  waiting?: boolean;
  /** A low window: the row over the name scrolls away with what is held, and the name stays. */
  low?: boolean;
  onFold: () => void;
  children: ReactNode;
}) {
  const own = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const leaving = useLeaving(open);

  /** The keyboard is owed to the panel, and waits on the panel itself until it can have it. */
  const owed = useRef({ asked: 0, due: false, on: false });
  useEffect(() => {
    const due = owed.current;
    if (due.asked !== asked) Object.assign(due, { asked, due: true });
    if (!open) return void Object.assign(due, { due: false, on: false });
    if (!due.due) return;
    const panel = own.current!;
    const at = document.activeElement;
    // Unless what it holds has taken the keyboard already, or the visitor has taken it away.
    const inside = at !== panel && panel.contains(at);
    const away = due.on && at !== panel && at !== document.body;
    if (!inside && !away) (waiting ? panel : pieceOf(panel)).focus({ preventScroll: true });
    Object.assign(due, { due: Boolean(waiting), on: Boolean(waiting) });
  }, [asked, open, waiting]);

  /** The part at the top of what is scrolled, and how far into it: kept for what comes. */
  const place = useRef<{ part: string; into: number } | null>(null);
  const scrolled = () => {
    const list = body.current!;
    const top = partsOf(list).filter((part) => part.offsetTop <= list.scrollTop).at(-1);
    place.current = top ? { part: top.getAttribute("aria-labelledby")!, into: list.scrollTop - top.offsetTop } : null;
  };
  const held = useRef(holds);
  useLayoutEffect(() => {
    if (held.current === holds) return;
    held.current = holds;
    const list = body.current;
    if (!list) return;
    const kept = place.current;
    const same = kept && partsOf(list).find((part) => part.getAttribute("aria-labelledby") === kept.part);
    list.scrollTop = same ? same.offsetTop + kept.into : 0;
    // A control that had the keyboard went with what was held: the panel keeps it.
    if (document.activeElement === document.body && !own.current!.inert) pieceOf(own.current!).focus({ preventScroll: true });
    // What was there goes as this comes (Holding), and both are done in one change.
    const whole = durationOf("--duration-content");
    list.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: (whole * 11) / 16, delay: (whole * 5) / 16, fill: "backwards" });
  }, [holds]);

  /** Whether what is held has come, one after another, since it was last gone. */
  const come = useRef(false);
  useLayoutEffect(() => {
    if (!body.current) come.current = false;
    else if (open && !waiting && !come.current) {
      come.current = true;
      rise(body.current);
    }
  });

  /** A panel from below follows the finger that pulls it down, from wherever it was caught. */
  const pull = useRef<{ id: number; from: number; at: number } | null>(null);
  /** How far the finger has gone down, and with it the panel. */
  const pulled = (event: PointerEvent) => (pull.current?.id === event.pointerId ? event.clientY - pull.current.from : null);
  const follow = (down: number) => Object.assign(own.current!.style, { translate: `0px ${Math.max(0, pull.current!.at + down)}px`, transition: "none" });
  const handle =
    side === "bottom"
      ? {
          onPointerDown(event: PointerEvent) {
            if ((event.target as Element).closest("button, input, a")) return;
            const aside = own.current!;
            // How far it is from where it will stand, as it is still coming.
            const at = aside.getBoundingClientRect().top - (aside.offsetParent?.getBoundingClientRect().top ?? 0) - aside.offsetTop;
            pull.current = { id: event.pointerId, from: event.clientY, at: Math.max(0, at || 0) };
            follow(0);
            (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
          },
          onPointerMove(event: PointerEvent) {
            const down = pulled(event);
            if (down === null) return;
            follow(down);
          },
          onPointerUp(event: PointerEvent) {
            const down = pulled(event);
            if (down === null) return;
            pull.current = null;
            Object.assign(own.current!.style, { translate: "", transition: "" });
            if (down > PULL) onFold();
          },
          onPointerCancel() {
            pull.current = null;
            Object.assign(own.current!.style, { translate: "", transition: "" });
          },
        }
      : {};

  const name = (
    <div className="side-panel-row side-panel-name">
      <h2>{label}</h2>
      {above}
    </div>
  );
  const fold = (
    <Button
      variant="quiet"
      aria-label={`Close ${label.toLowerCase()}`}
      data-close
      data-tip={`Close ${label.toLowerCase()}`}
      data-key="Esc"
      className="icon-key side-panel-fold"
      onClick={onFold}
    >
      <Icon of={side === "bottom" ? icons.cross : panel === "left" ? icons.foldLeft : icons.foldRight} />
    </Button>
  );

  return (
    <aside
      ref={own}
      aria-label={label}
      aria-hidden={!open || undefined}
      inert={!open}
      tabIndex={-1}
      data-chrome
      data-controls
      data-panel={panel}
      data-side={side}
      data-folded={!open || undefined}
      data-holds={holds}
      data-waiting={(open && waiting) || undefined}
      aria-busy={(open && waiting) || undefined}
      className="side-panel"
      style={side === "bottom" && size ? { height: size } : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.stopPropagation();
        onFold();
      }}
    >
      {leaving !== null &&
        (low ? (
          <Holding holds={holds} body={body}>
            <div ref={body} className="side-panel-body" onScroll={scrolled}>
              {head && <div className="side-panel-row side-panel-lead">{head}</div>}
              <div className="side-panel-top">
                {name}
                {fold}
              </div>
              {children}
            </div>
          </Holding>
        ) : (
          <>
            <div className="side-panel-head" {...handle}>
              {side === "bottom" && <span className="sheet-handle" aria-hidden="true" />}
              {head && <div className="side-panel-row">{head}</div>}
              {name}
              {fold}
            </div>
            <Holding holds={holds} body={body}>
              <div ref={body} className="side-panel-body" onScroll={scrolled}>
                {children}
              </div>
            </Holding>
          </>
        ))}
    </aside>
  );
}
