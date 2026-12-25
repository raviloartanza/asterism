"use client";

/**
 * What the library has to tell the visitor (DESIGN.md, Voice and Tone), over whatever is on
 * the screen: the shelf, a book in hand, or an open one.
 */
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Library, Notice as Said } from "@/store/library";
import { Notice } from "@/ui/notice";

const NONE: readonly Said[] = [];

/** `aside` is how many books cannot be read. */
function words(notice: Said, aside: number) {
  switch (notice) {
    case "full":
      return "This browser has no room left. Your last change isn't saved.";
    case "refused":
      return "This browser won't keep your books. They're gone when this tab closes.";
    case "elsewhere":
      return "This book is open in another tab. Fill it there.";
    case "damaged":
      return aside > 1
        ? `${aside} books can't be read, so they aren't on the shelf. Nothing was deleted.`
        : "One book can't be read, so it isn't on the shelf. Nothing was deleted.";
  }
}

export function Notices({ library }: { library: Library }) {
  const notices = useSyncExternalStore(library.subscribe, library.notices, () => NONE);
  const aside = useSyncExternalStore(library.subscribe, library.setAside, () => 0);
  if (!notices.length) return null;

  return createPortal(
    <div className="notices">
      {notices.map((notice) => (
        <Notice key={notice} tone={notice === "elsewhere" ? "warning" : "error"} onDismiss={() => library.dismiss(notice)}>
          {words(notice, aside)}
        </Notice>
      ))}
    </div>,
    document.body,
  );
}
