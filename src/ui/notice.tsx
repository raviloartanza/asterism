"use client";

/**
 * Something the visitor must know (DESIGN.md, Notice): in plain words, announced without
 * taking the focus. An error and a warning stay until dismissed; what went well leaves by
 * itself, unless the pointer is on it or the keyboard in it. It goes as softly as it came.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";
import { done, openBook } from "./icons/closed";
import { Icon } from "./icons/icon";
import { cross, failed } from "./icons/open";
import { useGhost } from "./use-ghost";

const SIGNS = { success: done, warning: openBook, error: failed } as const;
/** How long what went well is said. */
const SAID_FOR = 5000;

export function Notice({
  tone,
  action,
  onDismiss,
  children,
}: {
  tone: keyof typeof SIGNS;
  /** What can be done about it, where something can; `name` says more than its label does. */
  action?: { label: string; name?: string; onPress: () => void };
  onDismiss: () => void;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useGhost(root);
  /** Where the focus was before it came to the way to dismiss this: it goes back there. */
  const from = useRef<EventTarget | null>(null);
  const [under, setUnder] = useState(false);
  const [within, setWithin] = useState(false);
  const leaves = tone === "success" && !under && !within;
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  useEffect(() => {
    if (!leaves) return;
    const timer = window.setTimeout(() => dismiss.current(), SAID_FOR);
    return () => window.clearTimeout(timer);
  }, [leaves]);

  return (
    <div
      ref={root}
      className="notice plate"
      data-tone={tone}
      onPointerEnter={() => setUnder(true)}
      onPointerLeave={() => setUnder(false)}
      onFocus={() => setWithin(true)}
      onBlur={(event) => setWithin(event.currentTarget.contains(event.relatedTarget))}
    >
      <span className="notice-sign">
        <Icon cut={SIGNS[tone]} />
      </span>
      <p role={tone === "success" ? "status" : "alert"}>{children}</p>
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
