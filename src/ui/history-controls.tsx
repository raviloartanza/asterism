"use client";

/** Taking a change back and doing it again (PRD FR-20). */
import { Button } from "./button";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";

/** The key as this machine writes it. */
const keys = (key: string) => (typeof navigator !== "undefined" && /Mac|iP(ad|hone)/.test(navigator.userAgent) ? `⌘${key.replace("Shift+", "⇧")}` : `Ctrl+${key}`);

export function HistoryControls({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  inRail = false,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** In the rail, as two of its pieces; else side by side at the head of a panel or a row. */
  inRail?: boolean;
}) {
  const piece = (name: "Undo" | "Redo", key: string, off: boolean, press: () => void) => (
    <Button
      variant="quiet"
      aria-label={name}
      data-tip={name}
      data-key={keys(key)}
      data-piece={inRail ? name.toLowerCase() : undefined}
      className={inRail ? "rail-piece" : "icon-key"}
      disabled={off}
      onClick={press}
    >
      <Icon of={name === "Undo" ? icons.undo : icons.redo} size={inRail ? 20 : 18} />
    </Button>
  );
  return (
    <div className="history-controls">
      {piece("Undo", "Z", !canUndo, onUndo)}
      {piece("Redo", "Shift+Z", !canRedo, onRedo)}
    </div>
  );
}
