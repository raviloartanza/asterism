"use client";

/**
 * Where everyone arrives: the closed book in the middle (PRD FR-01). While it is unopened its
 * stars are joined there (PRD FR-38); once it has its figure it waits to be opened, and the open
 * book comes over it.
 */
import * as icons from "@/ui/icons/meanings";
import { watchPresses } from "@/ui/icons/press";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import type { Constellation } from "@/book/constellation";
import { filledPages } from "@/book/filled";
import { ClosedBook, type ClosedBookHandle } from "@/cover/closed-book";
import { rememberFigure } from "@/cover/first-paint";
import { UNJOINED, type Joining } from "@/cover/joining";
import { FIELD_STYLE } from "@/sky/fields";
import { SkyPlate } from "@/sky/plate";
import { createSky, type Sky } from "@/sky/sky";
import { newBook } from "@/book/new";
import { createIndexedStorage } from "@/storage/indexed-db";
import { createLocks } from "@/store/locks";
import { createVisitorBook } from "@/store/visitor-book";
import { Dock, durationOf, Piece } from "@/ui/dock";
import { Tooltip } from "@/ui/tooltip";
import { SkyHoldControl } from "@/ui/sky-hold-control";
import { keepFocus } from "@/ui/keep-focus";
import { ThemeModeControl } from "@/ui/theme-mode-control";
import { Groove, JoiningLine, JoiningPieces, OpenPiece } from "./joining-controls";
import { lazyPictures } from "./lazy-pictures";
import { NewBookDialog } from "./new-book-dialog";
import { Notices } from "./notices";
import { MEASURE, ReportPiece, SkyName } from "./stand";
import { readout } from "./staging-readout";
import { holdStill, useBookPath } from "./use-book-path";
import { useClosedScene } from "./use-closed-scene";
import { useNewBook } from "./use-new-book";
import { useWarmUp } from "./use-movement";
import { useScene } from "./use-scene";

/** What the sky once kept for a light round the book, since taken out: removed where found. */
const RETIRED_KEY = "asterism.stars";

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** The pages of a book that has none yet: what is made ready from it serves any book. */
function blankBook() {
  let next = 0;
  return newBook({ title: "", now: 0, makeId: () => `blank${next++}` });
}

/** The open book is asked for while the figure is still being joined, so that it is there. */
const fetchAhead = () => void import("./book-view").catch(() => {});

const AWAY = {
  damaged: "Your book can't be read. Nothing was deleted.",
  elsewhere: "Your book is open in another tab. Fill it there.",
};

export function Stage({ nonce }: { nonce?: string }) {
  const [visitor] = useState(() => createVisitorBook({ storage: createIndexedStorage(), locks: createLocks() }));
  const keptTitle = useSyncExternalStore(visitor.subscribe, () => visitor.book()?.title ?? "", () => "");
  const damaged = useSyncExternalStore(visitor.subscribe, visitor.damaged, () => false);
  const elsewhere = useSyncExternalStore(visitor.subscribe, visitor.elsewhere, () => false);
  /** Why the book cannot be had here: the sky and the closed book stay, and it is said under them. */
  const away = damaged ? "damaged" : elsewhere ? "elsewhere" : null;
  const { at, opened, stalled, unstall, openBook, open, close, ready, gone } = useBookPath(visitor);
  const keptFigure = useSyncExternalStore(visitor.subscribe, () => visitor.book()?.constellation, () => undefined);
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
  /** The cover's lettering, by which the dock's "Open" says which book it opens. */
  const titleId = useId();
  /** Where the open book's tools go in the dock, where its properties panel stands, after the
      dock, and what of the window stands beside it, so that the dock keeps under the book. */
  const [tools, setTools] = useState<HTMLDivElement | null>(null);
  const [beside, setBeside] = useState<HTMLDivElement | null>(null);
  const [room, setRoom] = useState({ left: 0, right: 0, panel: 0 });
  const makeRoom = useCallback((left: number, right: number, panel: number) => setRoom({ left, right, panel }), []);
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
  const renewal = useNewBook({ visitor, scene, cover, stage, flight });
  // While a new book takes the old one's place, the closed book shows the old one.
  const { title, constellation } = renewal.held ?? { title: keptTitle, constellation: keptFigure };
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

  // Everywhere in the interface, a button that disables itself hands the keyboard on.
  useEffect(() => keepFocus(), []);
  // A pressed piece's icon moves once (DESIGN.md, Interface Components: Icons).
  useEffect(() => watchPresses(), []);

  useEffect(() => {
    const made = createSky(skyHost.current!, undefined, (said) => readout("sky", said));
    alive.current = made;
    try {
      localStorage.removeItem(RETIRED_KEY);
    } catch {
      // The browser refuses storage: there is nothing of ours in it.
    }
    return () => {
      made.dispose();
      alive.current = null;
    };
  }, []);

  // The sky does not follow a pointer while a figure is being joined, nor behind the open book.
  const held = at !== "closed" || (gold !== true && joining.joined.length > 0);
  useEffect(() => alive.current?.hold(held), [held]);
  // The closed book leaves its place while a new one comes.
  useEffect(() => alive.current?.vacate(renewal.renewing), [renewal.renewing]);

  // Behind the open book it is dim and slow. A movement says how on its own clock; without
  // one, the sky eases there by itself.
  useEffect(() => {
    if (at === "open") alive.current?.dim(1);
    else if (at === "closed" || (at === "closing" && !moves)) alive.current?.dim(0);
  }, [at, moves]);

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

  /** What is before the visitor, by which the dock is laid out. */
  const before =
    opened && (at === "opening" || at === "open") ? "open" : gold === true ? "gold" : gold === false ? "unopened" : "unknown";

  /** The closed book is pressed, on its cover or in the dock. */
  const openClosed = () => {
    // Where the scene moves the book, the movement flashes it and rings the sky.
    if (!scene) {
      cover.current?.flash();
      alive.current?.wave(true);
    }
    void open();
  };

  /** The last joined star is taken back, by the dock or by Backspace. */
  const stepBack = useCallback(() => {
    // With the last star "Take back" goes, and the keyboard goes to the stars rather than to
    // the piece beside it.
    if (joining.joined.length === 1 && document.activeElement?.closest('[data-piece="take-back"]')) cover.current?.focusStar();
    cover.current?.take();
  }, [joining]);
  /** Backspace, also from the dock; not while text is written. */
  const takeBack = useCallback(
    (event: KeyboardEvent) => {
      const writing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (event.key === "Backspace" && !writing) stepBack();
    },
    [stepBack],
  );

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
        <div ref={skyHost} className="sky" style={FIELD_STYLE} aria-hidden="true">
          <SkyPlate />
        </div>
        <SkyName />
        <ClosedBook
          ref={cover}
          title={title}
          gold={gold}
          busy={at === "opening"}
          away={away !== null}
          nonce={nonce}
          titleId={titleId}
          onOpen={openClosed}
          onStar={onStar}
          onFinish={onFinish}
          inScene={inScene}
        />
        <JoiningLine joining={joining} hidden={gold === true} away={away ? AWAY[away] : undefined} />
      </main>
      {opened && (
        <opened.View
          dock={tools}
          beside={beside}
          onRoom={makeRoom}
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
      <Dock state={before} room={before === "open" ? room : undefined} onKeyDown={takeBack}>
        {/* Until the book is read both are there: the styles show the one the first paint does. */}
        {/* The way on, where the book cannot be had. "Open a book file" will stand here too. */}
        {away === "damaged" && (
          <Piece
            id="start-new"
            icon={icons.newBook}
            name="Start a new one"
            variant="primary"
            onClick={() => {
              // The keyboard goes to the stars of the new book, once they can be reached.
              void visitor.startNew().then(() => requestAnimationFrame(() => cover.current?.focusStar()));
            }}
          />
        )}
        {!away && (before === "unopened" || before === "unknown") && (
          <div className="dock-when" data-when="unopened" inert={at !== "closed"}>
            <JoiningPieces joining={joining} openRef={openFigure} onOpen={() => cover.current?.finish()} onTake={stepBack} />
          </div>
        )}
        {!away && (before === "gold" || before === "unknown") && (
          <div className="dock-when" data-when="gold" inert={at !== "closed"}>
            <OpenPiece describedBy={title ? titleId : undefined} onClick={openClosed} />
            <Groove />
            <Piece
              id="new-book"
              icon={icons.newBook}
              name="New"
              aria-label="Start a new book"
              onClick={() => {
                setWanted(true);
                renewal.ask();
              }}
            />
            <Groove />
          </div>
        )}
        {/* The open book puts its tools here (book-view.tsx). */}
        <div ref={setTools} className="dock-open" hidden={before !== "open"} inert={at !== "open"} />
        {/* With the book open, Sky is at the foot of the rail, and on a phone in Pages. */}
        {before !== "open" && (
          <>
            <SkyHoldControl />
            <ThemeModeControl onShow={() => cover.current?.readyOther()} />
            <ReportPiece />
          </>
        )}
      </Dock>
      {/* The open book's properties panel and its button (book-view.tsx). */}
      <div ref={setBeside} className="beside-book" inert={at !== "open"} />
      <Notices visitor={visitor} stalled={stalled} onDismissStalled={unstall} onRetry={() => void open()} />
      <div ref={flight} className="new-book-flight" aria-hidden="true" />
      <Tooltip />
      <p className="sr-only" aria-live="polite">
        {renewal.said}
      </p>
      <NewBookDialog
        open={renewal.asking}
        title={title}
        filled={written}
        busy={renewal.busy}
        onStart={() => void renewal.start({ title, constellation })}
        onKeep={renewal.keep}
      />
    </>
  );
}
