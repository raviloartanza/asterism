"use client";

/**
 * Where everyone arrives: the closed book in the middle (PRD FR-01). While it is unopened its
 * stars are joined there (PRD FR-38); once it has its figure its title is below it, and the open
 * book comes over them when it is opened.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { CLOSED_BOOK } from "@/book/closed-book";
import type { Constellation } from "@/book/constellation";
import { filledPages } from "@/book/filled";
import { ClosedBook, type ClosedBookHandle } from "@/cover/closed-book";
import { rememberFigure } from "@/cover/first-paint";
import { UNJOINED, type Joining } from "@/cover/joining";
import { auraScript, readFilled, rememberFilled } from "@/sky/aura";
import { SkyPlate } from "@/sky/plate";
import { createSky, type Sky } from "@/sky/sky";
import { WORDMARK } from "@/sky/wordmark";
import { newBook } from "@/book/new";
import { createIndexedStorage } from "@/storage/indexed-db";
import { createLocks } from "@/store/locks";
import { createVisitorBook } from "@/store/visitor-book";
import { CoverTitle } from "@/ui/cover-title";
import { Dock, durationOf, Piece } from "@/ui/dock";
import { done, newBook as newBookCut, report, title as titleCut } from "@/ui/icons/closed";
import { Tooltip } from "@/ui/tooltip";
import { Icon } from "@/ui/icons/icon";
import { SkyHoldControl } from "@/ui/sky-hold-control";
import { ThemeModeControl } from "@/ui/theme-mode-control";
import { JoiningLine, JoiningPieces } from "./joining-controls";
import { lazyPictures } from "./lazy-pictures";
import { NewBookDialog } from "./new-book-dialog";
import { Notices } from "./notices";
import { readout } from "./staging-readout";
import { holdStill, useBookPath } from "./use-book-path";
import { useClosedScene } from "./use-closed-scene";
import { useNewBook } from "./use-new-book";
import { useWarmUp } from "./use-movement";
import { useScene } from "./use-scene";

/** The contact section of the main application, where a problem is reported. */
const CONTACT = "https://piloo.site/#contacts";

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** The closed book's measure, for the styles: the book and the sky are both placed by it. */
const MEASURE = {
  "--cover-ratio": CLOSED_BOOK.width / CLOSED_BOOK.height,
  "--laptop-share": CLOSED_BOOK.heightShare,
  "--tablet-share": CLOSED_BOOK.tabletShare,
  "--width-share": CLOSED_BOOK.widthShare,
} as CSSProperties;

/** The pages of a book that has none yet: what is made ready from it serves any book. */
function blankBook() {
  let next = 0;
  return newBook({ title: "", now: 0, makeId: () => `blank${next++}` });
}

/** The open book is asked for while the figure is still being joined, so that it is there. */
const fetchAhead = () => void import("./book-view").catch(() => {});

export function Stage({ nonce }: { nonce?: string }) {
  const [visitor] = useState(() => createVisitorBook({ storage: createIndexedStorage(), locks: createLocks() }));
  const keptTitle = useSyncExternalStore(visitor.subscribe, () => visitor.book()?.title ?? "", () => "");
  const damaged = useSyncExternalStore(visitor.subscribe, visitor.damaged, () => false);
  const { at, opened, stalled, unstall, openBook, open, close, ready, gone } = useBookPath(visitor);
  const keptFigure = useSyncExternalStore(visitor.subscribe, () => visitor.book()?.constellation, () => undefined);
  /** The filled pages of the most filled the book ever was; null until it is known. */
  const keptMost = useSyncExternalStore(
    visitor.subscribe,
    () => visitor.book()?.mostFilledPages ?? (visitor.answered() ? 0 : null),
    () => null,
  );
  /** There is a book to show, or it is known that there is none. */
  const known = useSyncExternalStore(visitor.subscribe, () => visitor.answered() || visitor.book() !== null, () => false);
  /** The pages of the book that hold something, as a new book's question names them. */
  const written = useSyncExternalStore(
    visitor.subscribe,
    () => {
      const book = visitor.book();
      return book ? filledPages(book) : 0;
    },
    () => 0,
  );
  const [joining, setJoining] = useState<Joining>(UNJOINED);
  /** The title is being typed on the cover. */
  const [titling, setTitling] = useState(false);
  /** The keyboard is to go back to "Title" once it is typed. */
  const titlePiece = useRef<HTMLButtonElement>(null);
  const backToTitle = useRef(false);
  /** Where the open book's tools go in the dock, and what a panel beside it takes of the window. */
  const [tools, setTools] = useState<HTMLDivElement | null>(null);
  const [aside, setAside] = useState(0);
  const cover = useRef<ClosedBookHandle>(null);
  const openFigure = useRef<HTMLButtonElement>(null);
  /** A figure could not be kept: the keyboard goes back to the button that ends it. */
  const [lost, setLost] = useState(0);
  const wasOpen = useRef(false);
  const stage = useRef<HTMLElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  // One scene for the closed book and the open one: made when the page is idle, or at the
  // first star, so that it is there when the figure is finished.
  const [wanted, setWanted] = useState(false);
  const { scene, graphics } = useScene(joining.joined.length > 0 || at !== "closed" || wanted);
  /** The sky behind the closed book, once it is made. */
  const alive = useRef<Sky | null>(null);
  const renewal = useNewBook({ visitor, scene, cover, stage, flight, sky: alive });
  // While a new book takes the old one's place, the closed book shows the old one.
  const { title, constellation, filled } = renewal.held ?? { title: keptTitle, constellation: keptFigure, filled: keptMost };
  /** Whether the cover has its figure; null until the book has been read. */
  const gold = constellation ? true : known ? false : null;
  /** Whether the cover's movement leads between the two books, or a cross-fade does. */
  const moves = scene !== null && !calm();
  const { gilded: intoLeather, take: dress } = useClosedScene(scene, cover, {
    here: at === "closed" || (at === "closing" && !moves),
    figured: gold === true,
    title,
    figure: constellation,
  });
  /** Painted pages, for the movement made ready ahead and for the open book alike. */
  const [pictures] = useState(() => lazyPictures(16));
  // Not while a new book takes the old one's place: nothing is to be built amid that movement.
  useWarmUp(scene, at === "closed" && !renewal.held, { cover, book: () => visitor.book() ?? blankBook(), pictures });
  /** The gilding runs in the leather of the 3D book, where there is, or may yet be, one. */
  const inScene = useCallback(() => graphics !== "none" && !calm(), [graphics]);
  const skyHost = useRef<HTMLDivElement>(null);
  /** How many filled pages the sky was last told of, and whether the book was open since. */
  const burning = useRef<number | null>(null);
  const wentIn = useRef(false);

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

  useEffect(() => {
    const made = createSky(skyHost.current!, undefined, (said) => readout("sky", said));
    alive.current = made;
    // The aura is as strong as at the last visit before the book is read.
    const last = readFilled();
    if (last !== null) made.show(last);
    return () => {
      made.dispose();
      alive.current = null;
    };
  }, []);

  // The sky does not follow a pointer while a figure is being joined, nor behind the open book.
  const held = at !== "closed" || (gold !== true && joining.joined.length > 0);
  useEffect(() => alive.current?.hold(held), [held]);

  // Behind the open book it is dim and slow. A movement says how on its own clock; without
  // one, the sky eases there by itself.
  useEffect(() => {
    if (at === "open") alive.current?.dim(1);
    else if (at === "closed" || (at === "closing" && !moves)) alive.current?.dim(0);
  }, [at, moves]);

  // The aura is as strong as the book is full, and draws a deep breath as the book is closed on
  // new pages (PRD FR-41).
  useEffect(() => {
    if (at === "open") wentIn.current = true;
    if (at !== "closed" || filled === null) return;
    const before = burning.current ?? readFilled();
    if (wentIn.current && before !== null && filled > before) alive.current?.light(before, filled);
    else alive.current?.show(filled);
    wentIn.current = false;
    burning.current = filled;
    rememberFilled(filled);
  }, [at, filled]);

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
    (made: Constellation, gilded: Promise<void>, byScene: boolean) => {
      // Where the scene gilds, the movement tells the sky and holds still (use-movement.ts).
      let waved = gilded;
      if (!byScene) {
        intoLeather(gilded);
        waved = gilded.then(() => {
          const sky = alive.current;
          const goes = sky?.waves();
          sky?.wave();
          return goes ? holdStill(durationOf("--duration-wave-hold")) : undefined;
        });
      }
      void open({
        constellation: made,
        gilded: waved,
        byScene,
        lost: () => {
          cover.current?.unfinish();
          setLost((times) => times + 1);
        },
      });
    },
    [open, intoLeather],
  );

  const titled = useCallback(
    (back: boolean) => {
      backToTitle.current = back;
      setTitling(false);
      // A light over the title just written: the scene's, where its book stands; else the cover's.
      if (visitor.book()?.title && !calm()) scene?.shine();
      void visitor.settle();
    },
    [visitor, scene],
  );
  // Before the dock looks for a neighbour of the "Done" that is gone.
  useLayoutEffect(() => {
    if (titling || !backToTitle.current) return;
    backToTitle.current = false;
    titlePiece.current?.focus({ preventScroll: true });
  }, [titling]);
  // Only a closed book has its title typed on it.
  if (titling && at !== "closed") setTitling(false);

  /** What is before the visitor, by which the dock is laid out. */
  const before = titling
    ? "titling"
    : opened && (at === "opening" || at === "open")
      ? "open"
      : gold === true
        ? "gold"
        : gold === false
          ? "unopened"
          : "unknown";

  /** Backspace takes the last joined star back, also from the dock; not while text is written. */
  const takeBack = useCallback((event: KeyboardEvent) => {
    const writing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    if (event.key === "Backspace" && !writing) cover.current?.take();
  }, []);

  // A new book: the keyboard is on its stars. After the cover has been given it, above.
  useEffect(() => {
    if (renewal.started) cover.current?.focusStar();
  }, [renewal.started]);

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
        ref={stage}
        className="closed-stage"
        style={MEASURE}
        data-at={at}
        data-renewing={renewal.renewing || undefined}
        data-renewed={renewal.started > 0 || undefined}
        inert={at === "open" || at === "closing" || renewal.renewing}
        onKeyDown={takeBack}
      >
        <div ref={skyHost} className="sky" aria-hidden="true">
          <SkyPlate />
        </div>
        <h1 className="sky-name" data-keep-clear>
          <span className="sky-mark" aria-hidden="true">
            <span className="sky-logo" />
            <span className="sky-logo" />
          </span>
          <svg
            className="sky-word"
            viewBox={WORDMARK.viewBox}
            style={{ width: `${WORDMARK.width}em`, height: `${WORDMARK.height}em` }}
            aria-hidden="true"
            focusable="false"
          >
            <path d={WORDMARK.d} />
          </svg>
          <span className="sr-only">Asterism</span>
        </h1>
        <ClosedBook
          ref={cover}
          title={title}
          gold={gold}
          busy={at === "opening"}
          nonce={nonce}
          onOpen={() => {
            // Where the scene moves the book, the movement flashes it and rings the sky.
            if (!scene) {
              cover.current?.flash();
              alive.current?.wave(true);
            }
            void open();
          }}
          onStar={onStar}
          onFinish={onFinish}
          inScene={inScene}
          editor={
            titling
              ? (rows) => (
                  <CoverTitle
                    title={title}
                    rows={rows}
                    onRename={(next) => void visitor.rename(next)}
                    onDone={titled}
                  />
                )
              : undefined
          }
        />
        {filled ? <p className="sr-only">{filled === 1 ? "1 filled page." : `${filled} filled pages.`}</p> : null}
        <JoiningLine joining={joining} hidden={gold === true} />
      </main>
      {opened && (
        <opened.View
          dock={tools}
          onAside={setAside}
          scene={scene}
          graphics={graphics}
          ref={openBook}
          session={opened.session}
          live={at === "open"}
          closed={{ cover, stage, sky: alive, gilding: opened.gilding, dress }}
          pictures={pictures}
          onReady={ready}
          onClose={close}
          onGone={gone}
        />
      )}
      <Dock state={before} aside={before === "open" ? aside : 0} onKeyDown={takeBack}>
        {titling ? (
          <Piece
            id="done"
            variant="primary"
            cut={done}
            name="Done"
            data-title-done
            // The field keeps the keyboard until the press is over, and a phone its keyboard.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => titled(true)}
          />
        ) : (
          <>
            {/* Until the book is read both are there: the styles show the one the first paint does. */}
            {(before === "unopened" || before === "unknown") && (
              <div className="dock-when" data-when="unopened" inert={at !== "closed"}>
                <JoiningPieces
                  joining={joining}
                  openRef={openFigure}
                  onOpen={() => cover.current?.finish()}
                  onTake={() => cover.current?.take()}
                  onDraw={() => cover.current?.draw()}
                />
              </div>
            )}
            {(before === "gold" || before === "unknown") && !damaged && (
              <div className="dock-when" data-when="gold" inert={at !== "closed"}>
                <Piece id="title" ref={titlePiece} cut={titleCut} name="Title" onClick={() => setTitling(true)} />
                <Piece
                  id="new-book"
                  cut={newBookCut}
                  name="New"
                  aria-label="Start a new book"
                  onClick={() => {
                    setWanted(true);
                    renewal.ask();
                  }}
                />
              </div>
            )}
          </>
        )}
        {/* The open book puts its tools here (book-view.tsx). */}
        <div ref={setTools} className="dock-open" hidden={before !== "open"} inert={at !== "open"} />
        {!titling && (
          <>
            <span className="groove" data-piece="groove" aria-hidden="true" />
            <SkyHoldControl />
          </>
        )}
        {!titling && before !== "open" && (
          <>
            <ThemeModeControl />
            <a href={CONTACT} className="piece" data-piece="report" data-tip="Report a problem" aria-label="Report a problem">
              <Icon cut={report} size={22} />
              <span className="piece-name">Report</span>
            </a>
          </>
        )}
      </Dock>
      {/* The stars of the last visit, placed round what is laid out above, the dock too: so it
          comes after all of it. */}
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: auraScript() }} />
      <Notices visitor={visitor} stalled={stalled} onDismissStalled={unstall} />
      <div ref={flight} className="new-book-flight" aria-hidden="true" />
      <Tooltip />
      <p className="sr-only" aria-live="polite">
        {renewal.said}
      </p>
      {renewal.asking && (
        <NewBookDialog
          title={title}
          filled={written}
          busy={renewal.busy}
          onStart={() => void renewal.start({ title, constellation, filled })}
          onKeep={renewal.keep}
        />
      )}
    </>
  );
}
