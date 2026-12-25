"use client";

/**
 * The first page and all it unfolds into: the folded sheet, the Opening the scroll plays
 * (PRD FR-02, FR-03), the shelf, and the books on it. The room is drawn behind; everything
 * that can be done stands in front of it as real elements.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { MODELS, type Model } from "@/book/types";
import { createIndexedStorage } from "@/storage/indexed-db";
import { createLibrary } from "@/store/library";
import { createLocks } from "@/store/locks";
import { Button } from "@/ui/button";
import { ThemeModeControl } from "@/ui/theme-mode-control";
import { arrivedFor, endArrival, rememberBooks, type Arrival } from "./arrival";
import { FlatRoom, flatPlaces } from "./flat-room";
import type { Home, InHand } from "./in-hand";
import { NightSky } from "./night-sky";
import { Notices } from "./notices";
import { Shelf, type Places } from "./shelf";
import { ShelfBooks } from "./shelf-books";
import { labelAcross, shelfSpots, type Row } from "./shelf-layout";
import { shelve } from "./shelve";
import { useMedia } from "./use-media";
import { useOpening } from "./use-opening";
import { usePath } from "./use-path";
import { isDark, useRoom, type Kit } from "./use-room";

/** The contact section of the main application, where a problem is reported (FR-01). */
const CONTACT = "https://piloo.site/#contacts";

/** What follows the Opening in CSS, beside the room (globals.css, `--unfold`). */
const MOVING = ".folded-paper, .opening-paper, .opening-title, .flat-room";

type Size = { width: number; height: number };

/** Where the camera at rest puts the shelf's tags. */
function roomPlaces(kit: Kit, size: Size, builtFor: Size): Places {
  const framing = kit.framingFor(builtFor);
  const room = kit.drawRoom(framing);
  const pose = kit.shelfPose(framing, size);
  const on = (x: number, y: number, z: number) => kit.project(pose, size, [x / 100, -y / 100, z / 100]);
  const [, y, z] = room.anchors.tags[0];
  return {
    tags: { x: on(0, y, z).x, y: on(0, y, z).y, width: on(framing.shelf / 2, y, z).x - on(-framing.shelf / 2, y, z).x },
  };
}

function Report() {
  return (
    <a href={CONTACT} className="tag-face">
      Report a problem
    </a>
  );
}

/** How long one who comes back may see the bare wall before the flat shelf stands in. */
const PATIENCE = 1500;

export function Stage({ paper }: { paper: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  /** The control last used to move through the Opening: what it led to takes the focus. */
  const [way, setWay] = useState<"skip" | "replay" | null>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(max-width: 47.999rem)");
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const progress = useRef(0);
  const { kit, state, room, built } = useRoom(host, sheet, progress);
  const bookOpen = useRef(false);
  const { path, send, leave, gone } = usePath();
  // With a book off the shelf the opening holds still behind it.
  const busy = path.at !== "shelf";
  const [library] = useState(() => createLibrary({ storage: createIndexedStorage(), locks: createLocks() }));
  const books = useSyncExternalStore(library.subscribe, library.books, library.books);
  const answered = useSyncExternalStore(library.subscribe, library.answered, library.answered);
  const aside = useSyncExternalStore(library.subscribe, library.setAside, library.setAside);
  /** Whether this page arrives at the shelf, as was decided before the first paint. */
  const [returning] = useState(() => typeof document !== "undefined" && arrivedFor() !== null);
  /** The drawn room that has been given the books, and whether they were the database's. */
  const [shelved, setShelved] = useState<{ scene: unknown; books: unknown; answered: boolean } | null>(null);
  const [away, setAway] = useState<string | null>(null);
  const [soft, setSoft] = useState(false);
  const veil = useRef<HTMLCanvasElement>(null);
  const [wanted, setWanted] = useState<string | null>(null);
  /** How far each row has been slid, in pixels. */
  const slid = useRef<[number, number]>([0, 0]);

  /** Puts the room where the opening stands, and hands the screen over to it. */
  const show = () => {
    const p = progress.current;
    const element = stage.current!;
    // Each piece that moves with the Opening is told by itself: told to the stage, every
    // element under it would be styled, and the drawing's filters painted, at every step.
    for (const piece of element.querySelectorAll<HTMLElement | SVGElement>(MOVING)) {
      piece.style.setProperty("--unfold", p.toFixed(4));
    }
    element.toggleAttribute("data-moving", p > 0.001);
    if (room.current && p > 0.001) {
      room.current.progress(p);
      element.dataset.room = "on";
    } else delete element.dataset.room;
  };

  const { view, skip, replay, fold, freeze } = useOpening(track, {
    reduced,
    onProgress: (p) => {
      progress.current = p;
      show();
    },
  });

  // The books are read once the page is here, and again whenever it comes back into view,
  // another tab having had its say; what is not written yet goes out as the page is hidden.
  useEffect(() => {
    void library.read();
    const turned = () => void (document.visibilityState === "hidden" ? library.flush() : library.read());
    const leaving = () => library.flush();
    document.addEventListener("visibilitychange", turned);
    window.addEventListener("pagehide", leaving);
    return () => {
      document.removeEventListener("visibilitychange", turned);
      window.removeEventListener("pagehide", leaving);
    };
  }, [library]);

  // The database is the truth: it is remembered for the next visit, and followed on this one.
  const arrival = useRef<Arrival | null>(null);
  const decided = useRef(false);
  useEffect(() => {
    arrival.current = arrivedFor();
  }, []);
  useEffect(() => {
    if (!answered || !library.knows()) return;
    const any = books.some((book) => !book.isExample) || aside > 0;
    rememberBooks(any);
    if (decided.current) return;
    decided.current = true;
    // Not yet on the way through the opening: one who has a book is at the shelf.
    if (any && progress.current === 0 && window.scrollY === 0) skip();
    else if (!any && arrival.current === "books") {
      endArrival();
      fold();
    }
  }, [library, answered, books, aside, skip, fold]);

  // What was drawn or set before the room was ready is put into it, and kept so.
  useEffect(() => {
    room.current?.still(reduced);
    show();
  });

  // The room follows the theme mode: at its own pace where it can be watched.
  useEffect(() => {
    const follow = () =>
      room.current?.theme(isDark(), bookOpen.current ? "none" : reduced ? "short" : "full");
    follow();
    const themes = new MutationObserver(follow);
    themes.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => themes.disconnect();
  }, [state, reduced, room]);

  useEffect(() => {
    const made = room.current;
    if (!made || !fine || reduced || view !== "shelf") return;
    const look = (event: PointerEvent) =>
      made.pointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener("pointermove", look, { passive: true });
    return () => {
      window.removeEventListener("pointermove", look);
      made.pointer(0, 0);
    };
  }, [fine, reduced, view, state, room]);

  useEffect(() => {
    const element = stage.current!;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (busy === bookOpen.current) return;
    bookOpen.current = busy;
    freeze(busy);
    // A wheel over the book may have moved the page behind it.
    if (!busy) skip();
  }, [busy, freeze, skip]);

  const leaning = path.at === "shelf" ? path.leaning : null;
  useEffect(() => {
    if (!busy) room.current?.lean(leaning);
  }, [leaning, busy, room]);

  const atShelf = view === "shelf";
  const flat = state === "flat";
  useEffect(() => {
    if (atShelf) endArrival();
  }, [atShelf]);
  // One who comes back is shown the drawn room with the books in it, not before them.
  const stocking = returning && built !== null && !(shelved?.scene === built.scene && shelved.answered);
  const waiting = atShelf && (state === "loading" || stocking);
  // A room that is soon there is waited for, so that nothing on the shelf moves as it comes.
  const [patient, setPatient] = useState(true);
  useEffect(() => {
    if (!returning) return;
    const waited = window.setTimeout(() => setPatient(false), PATIENCE);
    return () => window.clearTimeout(waited);
  }, [returning]);
  const holding = returning && patient && waiting;
  // Before the room is ready, a visitor at the shelf already has it, flat.
  const standIn = flat || (waiting && !holding);
  const drawnFor = built?.view ?? size;
  const places = kit && size && atShelf ? (standIn ? flatPlaces(kit, size) : roomPlaces(kit, size, drawnFor!)) : null;
  const shelf = kit && size && atShelf ? shelfSpots(kit, size, books, standIn, drawnFor) : null;

  const across = useCallback((model: Model) => labelAcross(kit!, built!.view, model), [kit, built]);

  // The drawn room is given the books as they change.
  useEffect(() => {
    // A book in hand is put back by its own steps.
    if (!built || busy) return;
    if (shelved?.scene === built.scene && shelved.books === books && shelved.answered === answered) return;
    void shelve(built.scene, books, null, across)
      .then((done) => done && setShelved({ scene: built.scene, books, answered }))
      .catch(() => {});
  }, [built, busy, books, answered, across, shelved]);

  /** Where a book stands now, or is to stand, in the window's own pixels. */
  const where = useCallback(
    (key: string): Home => {
      const flatNow = !built;
      const element = stage.current!;
      const view = { width: element.clientWidth, height: element.clientHeight };
      const layout = shelfSpots(kit!, view, library.books(), flatNow, built?.view ?? view);
      const spot = layout.spots.find((spot) => spot.key === key) ?? layout.spots[0];
      const around = element.getBoundingClientRect();
      const offset = slid.current[spot.row];
      return {
        ...spot,
        stand: { ...spot.stand, x: spot.stand.x - offset / layout.niches[spot.row].perUnit },
        rect: { ...spot.rect, x: spot.rect.x + around.left - offset, y: spot.rect.y + around.top },
      };
    },
    [kit, built, library],
  );

  const frame = useCallback(() => {
    const box = host.current!.getBoundingClientRect();
    return { x: box.left, y: box.top, width: box.width, height: box.height };
  }, []);

  const slide = (row: Row, offset: number) => {
    slid.current[row] = offset;
    if (shelf) room.current?.slide(row, offset / shelf.niches[row].perUnit);
  };

  /** The room takes the books again, `away` left out; a row with a book coming home is slid back. */
  const restock = useCallback(
    async (away: string | null) => {
      if (!built) return;
      if (away) {
        const row = stage.current!.querySelector('.shelf-niche[data-row="1"]');
        if (row) row.scrollLeft = 0;
        slid.current[1] = 0;
        built.scene.slide(1, 0);
      }
      const books = library.books();
      if (await shelve(built.scene, books, away, across)) {
        setShelved({ scene: built.scene, books, answered: library.answered() });
      }
    },
    [built, library, across],
  );


  // What handles a book, and its scene, are fetched from the first time one is looked at.
  const [met, setMet] = useState(false);
  if (!met && (busy || leaning)) setMet(true);
  const [Hand, setHand] = useState<typeof InHand | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!met || Hand) return;
    import("./in-hand").then(
      (made) => {
        setFailed(false);
        setHand(() => made.InHand);
      },
      () => {
        if (!bookOpen.current) return;
        setFailed(true);
        setMet(false);
        leave();
      },
    );
  }, [met, Hand, leave]);

  return (
    <div
      ref={track}
      className="opening"
      data-view={view}
      data-graphics={state}
      data-book={path.at}
      data-soft={soft || undefined}
      data-stocking={(atShelf && stocking) || undefined}
      data-holding={holding || undefined}
      inert={busy}
    >
      <div ref={stage} className="opening-stage room isolate flex flex-col">
        <NightSky />
        {standIn && kit && size && <FlatRoom kit={kit} size={size} />}
        <div ref={host} className="opening-scene" aria-hidden="true" />

        {/* The control arrives with JavaScript: its height is held for it, so nothing moves. */}
        <header className="relative flex min-h-19.5 shrink-0 flex-wrap items-start justify-end gap-2 p-3 md:min-h-21.5 md:p-4 short-landscape:absolute short-landscape:top-0 short-landscape:right-0 short-landscape:z-10">
          {!atShelf && (
            <>
              {!reduced && size && (
                <Button
                  className="mr-auto px-4"
                  autoFocus={way === "replay"}
                  onClick={() => {
                    setWay("skip");
                    // The focus follows the visitor to the shelf.
                    setWanted(MODELS[0]);
                    skip();
                  }}
                >
                  Skip to the shelf
                </Button>
              )}
              <ThemeModeControl />
            </>
          )}
        </header>
        <main className="relative flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center short-landscape:flex-row short-landscape:gap-8 short-landscape:pt-4">
          <div ref={sheet} className="opening-paper">
            {paper}
          </div>
          <div className="opening-title">
            <h1 className="name font-name text-name uppercase">Foldlore</h1>
            <p className="opening-line mt-3">Scroll to unfold.</p>
          </div>
        </main>
        <footer className="relative flex min-h-18 shrink-0 justify-center px-3 pt-4 pb-[max(--spacing(3),env(safe-area-inset-bottom))]">
          {!atShelf && <Report />}
        </footer>

        {atShelf && (
          // A region of its own, so that a screen reader finds the shelf.
          <section aria-label="Shelf" className="opening-shelf">
            {shelf && (
              <ShelfBooks
                spots={shelf.spots}
                niches={shelf.niches}
                flat={standIn}
                leaning={leaning}
                away={away}
                wanted={wanted}
                onFocused={() => setWanted(null)}
                onLean={(key) => send({ type: "lean", key })}
                onPress={(key, touch) => send({ type: "press", key, touch })}
                onSlide={slide}
              />
            )}
            {failed && !busy && (
              <p role="alert" className="shelf-failed">
                The book did not open. Check your connection and try again.
              </p>
            )}
            <Shelf places={places} phone={phone}>
              {[
                <ThemeModeControl key="theme" />,
                !reduced && !flat && (
                  <button
                    key="replay"
                    type="button"
                    className="tag-face"
                    onClick={() => {
                      setWay("replay");
                      setWanted(MODELS[0]);
                      replay();
                    }}
                  >
                    Replay the opening
                  </button>
                ),
                <Report key="report" />,
              ]}
            </Shelf>
          </section>
        )}
      </div>
      <canvas ref={veil} className="opening-veil" aria-hidden="true" />
      <Notices library={library} />
      {Hand && kit && (
        <Hand
          step={path}
          send={send}
          leave={leave}
          kit={kit}
          room={built?.scene ?? null}
          library={library}
          where={where}
          frame={frame}
          shelve={restock}
          onAway={setAway}
          veil={veil}
          onSoft={setSoft}
          onHome={setWanted}
          gone={gone}
        />
      )}
    </div>
  );
}
