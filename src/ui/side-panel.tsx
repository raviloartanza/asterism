"use client";

/**
 * A panel beside the open book (DESIGN.md, Layout): a plate at the left of a laptop, from
 * the bottom of a tablet and a phone. It takes nothing away from the book: pages turn, are
 * written on, and the book closes with it open.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "./button";
import { Icon } from "./icons/icon";
import { cross } from "./icons/open";

export function SidePanel({
  title,
  side,
  size,
  leaving,
  above,
  onClose,
  children,
}: {
  title: string;
  side: "left" | "bottom";
  /** How wide it is at the left, or how high from the bottom, in CSS pixels. */
  size: number;
  /** It has been put away and is on its way out: out of reach and unsaid. */
  leaving: boolean;
  /** What stands at its head beside the title. */
  above?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!leaving) panel.current?.focus({ preventScroll: true });
  }, [leaving]);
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
      className="side-panel plate"
      // Inside the room the layout leaves it: at the left, its margins; below, the tool strip too.
      style={side === "left" ? { width: size - 16 } : { height: size - 84 }}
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
          data-tip={`Close ${title.toLowerCase()}`}
          data-key="Esc"
          className="size-11"
          onClick={onClose}
        >
          <Icon cut={cross} />
        </Button>
      </div>
      <div className="side-panel-body">{children}</div>
    </aside>
  );
}
