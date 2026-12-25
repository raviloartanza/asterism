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
  onTurn,
}: {
  /** Page numbers on view, from 1. */
  first: number;
  last: number;
  count: number;
  shown: number;
  onTurn: (direction: 1 | -1) => void;
}) {
  const range = first === last ? `${first}` : `${first}–${last}`;
  return (
    <nav
      data-controls
      aria-label="Pages"
      className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-[min(0.75rem,3vw)]"
    >
      <Button
        aria-label="Previous page"
        className="size-12"
        disabled={first <= 1}
        onClick={() => onTurn(-1)}
      >
        <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
      </Button>
      <p
        role="status"
        aria-label={`Page ${range} of ${count}`}
        className="min-w-[min(6rem,28vw)] rounded-control bg-surface-raised px-3 py-1 text-center text-label text-text tabular-nums shadow-1"
      >
        {range} of {count}
      </p>
      <Button
        aria-label="Next page"
        className="size-12"
        disabled={first + shown > count}
        onClick={() => onTurn(1)}
      >
        <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </nav>
  );
}
