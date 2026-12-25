/** Whether the last change is saved (PRD FR-22): announced without taking the focus. */
import Check from "lucide-react/icons/check";
import PencilLine from "lucide-react/icons/pencil-line";
import TriangleAlert from "lucide-react/icons/triangle-alert";
import type { SaveState } from "@/store/saver";

const SAID = {
  saving: { Sign: PencilLine, words: "Saving" },
  saved: { Sign: Check, words: "Saved" },
  failed: { Sign: TriangleAlert, words: "Not saved" },
} as const;

export function SaveStatus({ state }: { state: SaveState }) {
  const { Sign, words } = SAID[state];
  return (
    <p className="save-status" data-state={state} aria-live="polite">
      <Sign size={16} strokeWidth={1.75} aria-hidden="true" />
      {words}
    </p>
  );
}
