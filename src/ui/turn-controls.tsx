"use client";

import ChevronLeft from "lucide-react/icons/chevron-left";
import ChevronRight from "lucide-react/icons/chevron-right";
import { Button } from "./button";

/** Turning by a button, and which pages of how many lie open (PRD FR-18). */
export function TurnControls({
  first,
  last,
  count,
  shown,
  compact = false,
  onTurn,
}: {
  /** Page numbers on view, from 1. */
  first: number;
  last: number;
  count: number;
  shown: number;
  /** In one row with other things, as at the head of a panel. */
  compact?: boolean;
  onTurn: (direction: 1 | -1) => void;
}) {
  const range = first === last ? `${first}` : `${first}–${last}`;
  return (
    <nav
      data-controls
      aria-label="Pages"
      className={`turn-controls flex items-center justify-center ${compact ? "gap-1" : "gap-[min(0.75rem,3vw)]"}`}
    >
      <Button
        aria-label="Previous page"
        className={compact ? "size-11" : "size-12"}
        disabled={first <= 1}
        onClick={() => onTurn(-1)}
      >
        <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
      </Button>
      <p
        role="status"
        aria-label={`Page ${range} of ${count}`}
        className={`${compact ? "min-w-16 px-2" : "min-w-[min(6rem,28vw)] px-3"} rounded-control bg-surface-raised py-1 text-center text-label text-text tabular-nums shadow-1`}
      >
        {range} of {count}
      </p>
      <Button
        aria-label="Next page"
        className={compact ? "size-11" : "size-12"}
        disabled={first + shown > count}
        onClick={() => onTurn(1)}
      >
        <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </nav>
  );
}
