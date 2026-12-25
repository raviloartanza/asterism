"use client";

/**
 * What the visitor is to be told (DESIGN.md, Voice and Tone), over whatever is on the screen:
 * the closed book or the open one.
 */
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Notice as Said, VisitorBook } from "@/store/visitor-book";
import { Notice } from "@/ui/notice";

const NONE: readonly Said[] = [];

const WORDS: Record<Said, string> = {
  full: "This browser has no room left. Your last change isn't saved.",
  refused: "This browser won't keep your book. It's gone when this tab closes.",
  elsewhere: "Your book is open in another tab. Fill it there.",
  damaged: "Your book can't be read. Nothing was deleted.",
};

export function Notices({
  visitor,
  stalled,
  onDismissStalled,
}: {
  visitor: VisitorBook;
  /** The open book could not be fetched. */
  stalled: boolean;
  onDismissStalled: () => void;
}) {
  const notices = useSyncExternalStore(visitor.subscribe, visitor.notices, () => NONE);
  if (!notices.length && !stalled) return null;

  return createPortal(
    <div className="notices">
      {notices.map((notice) => (
        <Notice
          key={notice}
          tone={notice === "elsewhere" ? "warning" : "error"}
          action={notice === "damaged" ? { label: "Start a new one", onPress: () => void visitor.startNew() } : undefined}
          onDismiss={() => visitor.dismiss(notice)}
        >
          {WORDS[notice]}
        </Notice>
      ))}
      {stalled && (
        <Notice tone="error" onDismiss={onDismissStalled}>
          The book did not open. Check your connection and try again.
        </Notice>
      )}
    </div>,
    document.body,
  );
}
