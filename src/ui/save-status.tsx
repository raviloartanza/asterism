/** Whether the last change is saved (PRD FR-22): announced without taking the focus. */
import type { SaveState } from "@/store/saver";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";

const SAID = {
  saving: { icon: icons.saving, words: "Saving" },
  saved: { icon: icons.done, words: "Saved" },
  failed: { icon: icons.failed, words: "Not saved" },
} as const;

export function SaveStatus({ state }: { state: SaveState }) {
  const { icon, words } = SAID[state];
  return (
    <p className="save-status" data-state={state} aria-live="polite">
      <Icon of={icon} />
      <span className="save-words">{words}</span>
    </p>
  );
}
