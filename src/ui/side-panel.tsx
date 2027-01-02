"use client";

/**
 * A panel beside the open book (DESIGN.md, Layout): a plate at the right of a laptop, from
 * the bottom of an upright tablet and a phone. It takes nothing away from the book: pages
 * turn, are written on, and the book closes with it open.
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button } from "./button";
import { durationOf } from "./dock";
import { Icon } from "./icons/icon";
import * as icons from "./icons/meanings";

/**
 * The piece of a panel the keyboard goes to, so that its ring is never round the whole plate:
 * the one in use among the first pieces, else the first of them, else the way out.
 */
function pieceOf(panel: HTMLElement) {
  const first = panel.querySelector<HTMLElement>(".side-panel-body button:not([disabled])");
  const chosen = first?.parentElement?.querySelector<HTMLElement>(':scope > [aria-pressed="true"]');
  return chosen ?? first ?? panel.querySelector<HTMLElement>("[data-close]")!;
}

export function SidePanel({
  title,
  holds,
  side,
  size,
  leaving,
  above,
  waiting,
  onClose,
  children,
}: {
  title: string;
  /** What it holds: as this changes the panel stands still, and what is in it changes. */
  holds: string;
  side: "left" | "right" | "bottom";
  /** How wide it is at a side, or how high from the bottom, in CSS pixels. */
  size: number;
  /** It has been put away and is on its way out: out of reach and unsaid. */
  leaving: boolean;
  /** What stands at its head beside the title. */
  above?: ReactNode;
  /** What it holds is not here yet: the plate stands, and a light runs round its edge. */
  waiting?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLElement>(null);
  /** It has come, so the visitor may have taken the keyboard elsewhere since. */
  const came = useRef(false);
  useEffect(() => {
    if (leaving) return void (came.current = false);
    const own = panel.current!;
    const at = document.activeElement;
    // Unless what it holds has taken the keyboard already, or the visitor has taken it away.
    const within = at !== own && own.contains(at);
    const away = came.current && at !== own && at !== document.body;
    came.current = true;
    // While what it holds is still on its way, the plate itself waits with the keyboard.
    if (!within && !away) (waiting ? own : pieceOf(own)).focus({ preventScroll: true });
  }, [leaving, waiting]);
  const body = useRef<HTMLDivElement>(null);
  const held = useRef(holds);
  useLayoutEffect(() => {
    if (held.current === holds) return;
    held.current = holds;
    // A control that had the keyboard went with what was held: the panel keeps it.
    if (document.activeElement === document.body) pieceOf(panel.current!).focus({ preventScroll: true });
    body.current?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: durationOf("--duration-panel-change") });
  }, [holds]);
  return (
    <aside
      ref={panel}
      aria-label={title}
      aria-hidden={leaving || undefined}
      inert={leaving}
      tabIndex={-1}
      data-chrome
      data-controls
      data-side={side}
      data-leaving={leaving || undefined}
      data-holds={holds}
      data-waiting={waiting || undefined}
      aria-busy={waiting || undefined}
      className="side-panel plate"
      // Inside the room the layout leaves it: at a side, its margins; below, the tool strip too.
      style={side === "bottom" ? { height: size - 84 } : { width: size - 16 }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="side-panel-head">
        <h2>{title}</h2>
        {above}
        <Button
          variant="quiet"
          aria-label={`Close ${title.toLowerCase()}`}
          data-close
          data-tip={`Close ${title.toLowerCase()}`}
          data-key="Esc"
          className="size-11"
          onClick={onClose}
        >
          <Icon of={icons.cross} />
        </Button>
      </div>
      <div ref={body} className="side-panel-body">
        {children}
      </div>
    </aside>
  );
}
