"use client";

/**
 * Where everyone arrives: the closed book in the middle (PRD FR-01), its title below it, and
 * the open book over them when it is opened.
 */
import Ellipsis from "lucide-react/icons/ellipsis";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ClosedBook } from "@/cover/closed-book";
import { createIndexedStorage } from "@/storage/indexed-db";
import { createLocks } from "@/store/locks";
import { createVisitorBook } from "@/store/visitor-book";
import { ThemeModeControl } from "@/ui/theme-mode-control";
import { TitleField } from "@/ui/title-field";
import { Notices } from "./notices";
import { useBookPath } from "./use-book-path";

/** The contact section of the main application, where a problem is reported. */
const CONTACT = "https://piloo.site/#contacts";

/** Theme mode and the way to us: a quiet row, on a phone all behind one button. */
function QuietRow() {
  return (
    <div className="quiet-row">
      <button type="button" className="quiet-more" popoverTarget="more" aria-label="More">
        <Ellipsis size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <div id="more" popover="auto" className="quiet-menu">
        <a href={CONTACT} className="quiet-link">
          Report a problem
        </a>
        <ThemeModeControl />
      </div>
    </div>
  );
}

export function Stage() {
  const [visitor] = useState(() => createVisitorBook({ storage: createIndexedStorage(), locks: createLocks() }));
  const title = useSyncExternalStore(visitor.subscribe, () => visitor.book()?.title ?? "", () => "");
  const damaged = useSyncExternalStore(visitor.subscribe, visitor.damaged, () => false);
  const { at, opened, stalled, unstall, openBook, open, close, ready, gone } = useBookPath(visitor);
  const closed = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // The book is read once the page is here, and again whenever it comes back into view, another
  // tab having had its say; what is not written yet goes out as the page is hidden.
  useEffect(() => {
    void visitor.read();
    const turned = () => void (document.visibilityState === "hidden" ? visitor.flush() : visitor.read());
    const leaving = () => visitor.flush();
    document.addEventListener("visibilitychange", turned);
    window.addEventListener("pagehide", leaving);
    return () => {
      document.removeEventListener("visibilitychange", turned);
      window.removeEventListener("pagehide", leaving);
    };
  }, [visitor]);

  // Back at the closed book, the keyboard is on it.
  useEffect(() => {
    if (at === "closing") wasOpen.current = true;
    if (at !== "closed" || !wasOpen.current) return;
    wasOpen.current = false;
    closed.current?.focus({ preventScroll: true });
  }, [at]);

  return (
    <>
      <main className="closed-stage" inert={at === "open" || at === "closing"}>
        <h1 className="sr-only">Asterism</h1>
        <QuietRow />
        <ClosedBook ref={closed} title={title} busy={at === "opening"} onOpen={() => void open()} />
        <TitleField
          title={title}
          disabled={damaged}
          onRename={(next) => void visitor.rename(next)}
          onDone={() => void visitor.settle()}
        />
      </main>
      {opened && (
        <opened.View
          ref={openBook}
          session={opened.session}
          live={at === "open"}
          onReady={ready}
          onClose={close}
          onGone={gone}
        />
      )}
      <Notices visitor={visitor} stalled={stalled} onDismissStalled={unstall} />
    </>
  );
}
