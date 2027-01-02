"use client";

/** Taking a change back and doing it again (PRD FR-20). */
import { Button } from "./button";
import { Icon } from "./icons/icon";
import * as icons from "./icons/meanings";

/** The key as this machine writes it. */
const keys = (key: string) => (typeof navigator !== "undefined" && /Mac|iP(ad|hone)/.test(navigator.userAgent) ? `⌘${key.replace("Shift+", "⇧")}` : `Ctrl+${key}`);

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
      <Button
        variant="quiet"
        aria-label="Undo"
        data-tip="Undo"
        data-key={keys("Z")}
        className="size-11"
        disabled={!canUndo}
        onClick={onUndo}
      >
        <Icon of={icons.undo} />
      </Button>
      <Button
        variant="quiet"
        aria-label="Redo"
        data-tip="Redo"
        data-key={keys("Shift+Z")}
        className="size-11"
        disabled={!canRedo}
        onClick={onRedo}
      >
        <Icon of={icons.redo} />
      </Button>
    </div>
  );
}
