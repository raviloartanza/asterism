"use client";

/**
 * Where everyone arrives: the closed book in the middle (PRD FR-01). While it is unopened its
 * stars are joined there (PRD FR-38); once it has its figure its title is below it, and the open
 * book comes over them when it is opened.
 */
import Ellipsis from "lucide-react/icons/ellipsis";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { CLOSED_BOOK } from "@/book/closed-book";
import type { Constellation } from "@/book/constellation";
import { ClosedBook, type ClosedBookHandle } from "@/cover/closed-book";
import { rememberFigure } from "@/cover/first-paint";
import { UNJOINED, type Joining } from "@/cover/joining";
import { createIndexedStorage } from "@/storage/indexed-db";
import { createLocks } from "@/store/locks";
import { createVisitorBook } from "@/store/visitor-book";
import { ThemeModeControl } from "@/ui/theme-mode-control";
import { TitleField } from "@/ui/title-field";
import { JoiningControls } from "./joining-controls";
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

/** The closed book's measure, for the styles: the book and the sky are both placed by it. */
const MEASURE = {
  "--cover-ratio": CLOSED_BOOK.width / CLOSED_BOOK.height,
  "--height-share": CLOSED_BOOK.heightShare,
  "--width-share": CLOSED_BOOK.widthShare,
} as CSSProperties;

/** The open book is asked for while the figure is still being joined, so that it is there. */
const fetchAhead = () => void import("./book-view").catch(() => {});

export function Stage({
  nonce,
  sky,
}: {
  nonce?: string;
  /** The chart of the first paint, drawn on the server (src/sky/plate.tsx). */
  sky?: ReactNode;
}) {
  const [visitor] = useState(() => createVisitorBook({ storage: createIndexedStorage(), locks: createLocks() }));
  const title = useSyncExternalStore(visitor.subscribe, () => visitor.book()?.title ?? "", () => "");
  const damaged = useSyncExternalStore(visitor.subscribe, visitor.damaged, () => false);
  const { at, opened, stalled, unstall, openBook, open, close, ready, gone } = useBookPath(visitor);
  const constellation = useSyncExternalStore(visitor.subscribe, () => visitor.book()?.constellation, () => undefined);
  const answered = useSyncExternalStore(visitor.subscribe, visitor.answered, () => false);
  /** Whether the cover has its figure; null until the book has been read. */
  const gold = constellation ? true : answered ? false : null;
  const [joining, setJoining] = useState<Joining>(UNJOINED);
  const cover = useRef<ClosedBookHandle>(null);
  const openFigure = useRef<HTMLButtonElement>(null);
  /** A figure could not be kept: the keyboard goes back to the button that ends it. */
  const [lost, setLost] = useState(0);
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

  // The book's figure on the cover, and beside the book for the next first paint.
  useEffect(() => {
    if (gold === null) return;
    cover.current?.show(constellation ?? null);
    rememberFigure(constellation ?? null);
  }, [gold, constellation]);

  // The light that ran along the figure stops once the open book is there, or is left.
  useEffect(() => {
    if (at === "open" || at === "closed") cover.current?.settle();
  }, [at]);

  useEffect(() => {
    if (lost) openFigure.current?.focus({ preventScroll: true });
  }, [lost]);

  const onStar = useCallback((next: Joining) => {
    setJoining(next);
    if (next.joined.length) fetchAhead();
  }, []);

  const onFinish = useCallback(
    (made: Constellation, gilded: Promise<void>) =>
      void open({
        constellation: made,
        gilded,
        lost: () => {
          cover.current?.unfinish();
          setLost((times) => times + 1);
        },
      }),
    [open],
  );

  // Back at the closed book, the keyboard is on it.
  useEffect(() => {
    if (at === "closing") wasOpen.current = true;
    if (at !== "closed" || !wasOpen.current) return;
    wasOpen.current = false;
    cover.current?.focus();
  }, [at]);

  return (
    <>
      <main
        className="closed-stage"
        style={MEASURE}
        inert={at === "open" || at === "closing"}
        onKeyDown={(event) => {
          // In the title field Backspace takes a letter away, not a star.
          if (event.key === "Backspace" && !(event.target instanceof HTMLInputElement)) cover.current?.take();
        }}
      >
        <div className="sky" aria-hidden="true">
          {sky}
        </div>
        <h1 className="sky-name">
          <span className="sky-mark" aria-hidden="true">
            <span className="sky-logo" />
            <span className="sky-logo" />
          </span>
          Asterism
        </h1>
        <QuietRow />
        <ClosedBook
          ref={cover}
          title={title}
          gold={gold}
          busy={at === "opening"}
          nonce={nonce}
          onOpen={() => void open()}
          onStar={onStar}
          onFinish={onFinish}
        />
        <JoiningControls
          joining={joining}
          hidden={gold === true}
          openRef={openFigure}
          onOpen={() => cover.current?.finish()}
          onTake={() => cover.current?.take()}
          onDraw={() => cover.current?.draw()}
        />
        {/* The title is written once the cover has gold; the styles hide it until it shows. */}
        {gold !== false && (
          <TitleField
            title={title}
            disabled={damaged}
            onRename={(next) => void visitor.rename(next)}
            onDone={() => void visitor.settle()}
          />
        )}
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
