/** Whether the last change is saved (PRD FR-22): announced without taking the focus. */
import type { SaveState } from "@/store/saver";
import { done } from "./icons/closed";
import { Icon } from "./icons/icon";
import { failed, saving } from "./icons/open";

const SAID = {
  saving: { cut: saving, words: "Saving" },
  saved: { cut: done, words: "Saved" },
  failed: { cut: failed, words: "Not saved" },
} as const;

export function SaveStatus({ state }: { state: SaveState }) {
  const { cut, words } = SAID[state];
  return (
    <p className="save-status" data-state={state} aria-live="polite">
      <Icon cut={cut} size={18} />
      <span className="save-words">{words}</span>
    </p>
  );
}
