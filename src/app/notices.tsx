"use client";

/**
 * What the visitor is to be told (DESIGN.md, Voice and Tone), over whatever is on the screen:
 * the closed book or the open one. Several stand one under another beneath the top row; where
 * that would cover what is being written or the item bar, they stand above the dock instead.
 * While the keyboard or a press is on them they stay where they are, so that none moves away
 * from the hand that reaches for it.
 */
import { useLayoutEffect, useSyncExternalStore, type RefObject, useRef } from "react";
import { createPortal } from "react-dom";
import type { Notice as Said, VisitorBook } from "@/store/visitor-book";
import { Notice } from "@/ui/notice";

const NONE: readonly Said[] = [];

const WORDS: Record<Said, string> = {
  full: "This browser has no room left. Your last change isn't saved.",
  refused: "This browser won't keep your book. It's gone when this tab closes.",
};

/** A bar or a plate takes a moment to come to its place: it is looked at again then. */
const SETTLED = 400;
const GAP = 8;

const covers = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function usePlaced(stack: RefObject<HTMLDivElement | null>, count: number) {
  useLayoutEffect(() => {
    const made = stack.current;
    if (!made) return;
    let timer = 0;
    let pressed = false;
    const place = () => {
      if (pressed || made.contains(document.activeElement)) return;
      made.removeAttribute("data-low");
      const at = made.getBoundingClientRect();
      const field = document.activeElement?.matches("textarea, input:not([type=range])") ? document.activeElement : null;
      const kept = [field, ...document.querySelectorAll(".item-bar:not([data-ghost]), .bar-plate:not([data-ghost])")];
      if (!kept.some((one) => one && covers(at, one.getBoundingClientRect()))) return;
      // Above the dock, above a docked item bar, and above a keyboard on the screen.
      const seen = window.visualViewport;
      const tops = [...document.querySelectorAll(".dock, .item-bar[data-docked]:not([data-ghost])")].map((one) => one.getBoundingClientRect().top);
      const floor = Math.min(window.innerHeight, seen ? seen.offsetTop + seen.height : window.innerHeight, ...tops.filter(Boolean));
      made.style.setProperty("--notices-under", `${window.innerHeight - floor + GAP}px`);
      made.setAttribute("data-low", "");
    };
    const look = () => {
      place();
      window.clearTimeout(timer);
      timer = window.setTimeout(place, SETTLED);
    };
    const press = () => (pressed = true);
    const release = () => {
      if (!pressed) return;
      pressed = false;
      // After the click the press ends in.
      window.clearTimeout(timer);
      timer = window.setTimeout(look, SETTLED);
    };
    look();
    made.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    document.addEventListener("focusin", look);
    window.addEventListener("resize", look);
    window.visualViewport?.addEventListener("resize", look);
    return () => {
      window.clearTimeout(timer);
      made.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      document.removeEventListener("focusin", look);
      window.removeEventListener("resize", look);
      window.visualViewport?.removeEventListener("resize", look);
    };
  }, [stack, count]);
}

export function Notices({
  visitor,
  stalled,
  onDismissStalled,
  onRetry,
}: {
  visitor: VisitorBook;
  /** The open book could not be fetched. */
  stalled: boolean;
  onDismissStalled: () => void;
  onRetry: () => void;
}) {
  const notices = useSyncExternalStore(visitor.subscribe, visitor.notices, () => NONE);
  const count = notices.length + (stalled ? 1 : 0);
  const stack = useRef<HTMLDivElement>(null);
  usePlaced(stack, count);
  if (!count) return null;

  return createPortal(
    <div ref={stack} className="notices">
      {notices.map((notice) => (
        <Notice key={notice} tone="error" onDismiss={() => visitor.dismiss(notice)}>
          {WORDS[notice]}
        </Notice>
      ))}
      {stalled && (
        <Notice
          tone="error"
          action={{
            label: "Try again",
            onPress: () => {
              onDismissStalled();
              onRetry();
            },
          }}
          onDismiss={onDismissStalled}
        >
          The book did not open. Check your connection and try again.
        </Notice>
      )}
    </div>,
    document.body,
  );
}
