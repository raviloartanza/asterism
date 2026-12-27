/**
 * Something the visitor must know (DESIGN.md, Notice): in plain words, announced without
 * taking the focus, and there until it is dismissed.
 */
import BookOpen from "lucide-react/icons/book-open";
import TriangleAlert from "lucide-react/icons/triangle-alert";
import X from "lucide-react/icons/x";
import { useRef, type ReactNode } from "react";
import { Button } from "./button";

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
  const Sign = tone === "error" ? TriangleAlert : BookOpen;
  /** Where the focus was before it came to the way to dismiss this: it goes back there. */
  const from = useRef<EventTarget | null>(null);
  return (
    <div className="notice" data-tone={tone}>
      <Sign size={20} strokeWidth={1.75} aria-hidden="true" className="notice-sign" />
      <p role="alert">{children}</p>
      {action && (
        <Button className="notice-action px-3" aria-label={action.name} onClick={action.onPress}>
          {action.label}
        </Button>
      )}
      <button
        type="button"
        className="notice-dismiss"
        aria-label="Dismiss"
        onFocus={(event) => (from.current = event.relatedTarget)}
        onClick={() => {
          if (from.current instanceof HTMLElement) from.current.focus({ preventScroll: true });
          onDismiss();
        }}
      >
        <X size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
