/**
 * Something the visitor must know (DESIGN.md, Notice): in plain words, announced without
 * taking the focus, and there until it is dismissed.
 */
import { useRef, type ReactNode } from "react";
import { Button } from "./button";
import { openBook } from "./icons/closed";
import { Icon } from "./icons/icon";
import { cross, failed } from "./icons/open";

export function Notice({
  tone,
  action,
  onDismiss,
  children,
}: {
  tone: "warning" | "error";
  /** What can be done about it, where something can; `name` says more than its label does. */
  action?: { label: string; name?: string; onPress: () => void };
  onDismiss: () => void;
  children: ReactNode;
}) {
  /** Where the focus was before it came to the way to dismiss this: it goes back there. */
  const from = useRef<EventTarget | null>(null);
  return (
    <div className="notice plate" data-tone={tone}>
      <span className="notice-sign">
        <Icon cut={tone === "error" ? failed : openBook} />
      </span>
      <p role="alert">{children}</p>
      {action && (
        <Button className="notice-action px-3" aria-label={action.name} onClick={action.onPress}>
          {action.label}
        </Button>
      )}
      <Button
        variant="quiet"
        className="notice-dismiss size-11"
        aria-label="Dismiss"
        data-tip="Dismiss"
        onFocus={(event) => (from.current = event.relatedTarget)}
        onClick={() => {
          if (from.current instanceof HTMLElement) from.current.focus({ preventScroll: true });
          onDismiss();
        }}
      >
        <Icon cut={cross} />
      </Button>
    </div>
  );
}
