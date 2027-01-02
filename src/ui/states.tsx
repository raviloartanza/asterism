/**
 * Where something went wrong, and where there is nothing yet (DESIGN.md, Error and Empty):
 * each in the place it is about, never an empty plate.
 */
import type { ReactNode } from "react";
import { Button } from "./button";
import { PinnedLeaf } from "./engraving";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";

/** One sentence that says what happened, and the one action that helps. */
export function ErrorState({ action, children }: { action: { label: string; onPress: () => void }; children: ReactNode }) {
  return (
    <div className="error-state">
      <span className="error-sign">
        <Icon of={icons.failed} size={40} />
      </span>
      <p role="alert">{children}</p>
      <Button className="px-4" onClick={action.onPress}>
        {action.label}
      </Button>
    </div>
  );
}

/** One line that says what will be here and how it gets there, under its engraving. */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="empty-state">
      <PinnedLeaf />
      <p>{children}</p>
    </div>
  );
}
