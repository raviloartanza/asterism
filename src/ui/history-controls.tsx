"use client";

/** Taking a change back and doing it again (PRD FR-20). */
import Redo from "lucide-react/icons/redo-2";
import Undo from "lucide-react/icons/undo-2";
import { Button } from "./button";

export function HistoryControls({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}) {
  return (
    <div className="history-controls">
      <Button aria-label="Undo" title="Undo" className="size-11" disabled={!canUndo} onClick={onUndo}>
        <Undo size={20} strokeWidth={1.75} aria-hidden="true" />
      </Button>
      <Button aria-label="Redo" title="Redo" className="size-11" disabled={!canRedo} onClick={onRedo}>
        <Redo size={20} strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </div>
  );
}
