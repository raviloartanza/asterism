"use client";

import { Button } from "./button";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";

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
    <nav data-controls data-turns aria-label="Pages" className="turn-controls" data-compact={compact || undefined}>
      <Button
        variant={compact ? "plain" : "quiet"}
        aria-label="Previous page"
        data-piece="previous"
        data-tip="Previous page"
        data-key="←"
        className="size-11"
        disabled={first <= 1}
        onClick={() => onTurn(-1)}
      >
        <Icon of={icons.previousPage} />
      </Button>
      <p role="status" data-piece="count" aria-label={`Page ${range} of ${count}`} className="page-count">
        {range} of {count}
      </p>
      <Button
        variant={compact ? "plain" : "quiet"}
        aria-label="Next page"
        data-piece="next"
        data-tip="Next page"
        data-key="→"
        className="size-11"
        disabled={first + shown > count}
        onClick={() => onTurn(1)}
      >
        <Icon of={icons.nextPage} />
      </Button>
    </nav>
  );
}
