"use client";

/**
 * A book off the shelf (DESIGN.md, Motion): pulled out, held while it is named, opened, filled,
 * closed, and put back. It carries out the step the path stands at, with the scene that draws
 * the book where the device can, and in flat card where it cannot. It lies over the whole
 * window, out of the page's flow.
 */
import ArrowLeft from "lucide-react/icons/arrow-left";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { DESCRIPTIONS } from "@/book/models";
import { newBook } from "@/book/new";
import { openBookLayout } from "@/book/open-book";
import { cleanTitle, TITLE_MAX } from "@/book/title";
import type { Book, Model } from "@/book/types";
import { paintLabels } from "@/page/label";
import type { Pictures } from "@/page/pictures";
import type { Rect, RoomScene, Scene, Stand, View } from "@/scene";
import { createBookStore, type BookStore } from "@/store/book-store";
import type { Library } from "@/store/library";
import { Button } from "@/ui/button";
import type { BookHandle, BookView } from "./book-view";
import { FlatCover, type FlatCoverHandle } from "./flat-cover";
import type { Move, Step } from "./path";
import { paintSoft } from "./soft";
import { isDark, type Kit } from "./use-room";
import { useMedia } from "./use-media";

/** Where a book stands, or is to stand: in the world, and in the window. */
export type Home = { model: Model; title: string; row: 0 | 1; stand: Stand; rect: Rect; across: number };

type Props = {
  step: Step;
  send: (move: Move) => void;
  /** Back to the shelf, by the same road as the browser's Back. */
  leave: () => void;
  kit: Kit;
  /** The drawn room; null where it is flat. */
  room: RoomScene | null;
  library: Library;
  /** Where the book of a key stands now. */
  where: (key: string) => Home;
  /** Where the room is drawn, in the window's pixels. */
  frame: () => Rect;
  /** Puts the books in the drawn room, `away` left out. */
  shelve: (away: string | null) => Promise<void>;
  /** The book of the visitor's that is off the shelf. */
  onAway: (key: string | null) => void;
  /** The sheet the soft picture of the room is laid on. */
  veil: RefObject<HTMLCanvasElement | null>;
  /** Whether the room behind stands soft. */
  onSoft: (soft: boolean) => void;
  /** A book was put back, to stand under `key`. */
  onHome: (key: string) => void;
};

type Reading = {
  store: BookStore;
  View: typeof BookView;
  scene: Scene | null;
  ready: (view: View | null) => void;
  /** The painter that has the pages already. */
  picture?: Pictures;
};

/** Until what was last asked of the page has been drawn. */
const frames = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
/** Where the right page of the flat book lies, open. */
const flatPage = (model: Model) =>
  openBookLayout({ width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 }, DESCRIPTIONS[model]).right;

export function InHand(props: Props) {
  const { step, send, leave, kit, room } = props;
  const host = useRef<HTMLDivElement>(null);
  const flat = useRef<FlatCoverHandle>(null);
  const reader = useRef<BookHandle>(null);
  /** The scene that draws the book, made ahead of the first take, and let go after a return. */
  const scene = useRef<Promise<Scene | null> | null>(null);
  /** The scene while it has the book. */
  const holding = useRef<Scene | null>(null);
  /** The book in hand as the library has it; null for a blank one not yet opened. */
  const kept = useRef<Book | null>(null);
  /** The book in hand as it will be opened, its pages painted before the tap on Open. */
  const ahead = useRef<{ book: Book; picture: Pictures } | null>(null);
  /** Whether the cover has begun to swing: until then there is nothing to close. */
  const swung = useRef(false);
  const run = useRef(0);
  const resting = useRef(0);
  const [title, setTitle] = useState("");
  const [cover, setCover] = useState<Home | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [shown, setShown] = useState(false);
  const [keyboard, setKeyboard] = useState(0);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const field = useRef<HTMLInputElement>(null);
  const openButton = useRef<HTMLDivElement>(null);
  const fieldId = useId();

  const latest = useRef({ ...props, title, reduced });
  useLayoutEffect(() => {
    latest.current = { ...props, title, reduced };
  });

  const drawer = useCallback(() => {
    if (!room) return Promise.resolve(null);
    scene.current ??= kit
      .createScene(host.current!, () => {
        // Its drawing was lost: from here on the book is flat.
        scene.current = Promise.resolve(null);
        holding.current = null;
        setShown(false);
      })
      .catch(() => null);
    return scene.current;
  }, [room, kit]);

  const letGo = useCallback(() => {
    void scene.current?.then((made) => made?.dispose());
    scene.current = null;
    holding.current = null;
  }, []);
  useEffect(() => letGo, [letGo]);

  // A book that leans out may be taken next: its scene is made ready meanwhile.
  const leaning = step.at === "shelf" ? step.leaning : null;
  useEffect(() => {
    if (!leaning) return;
    const here = latest.current.where(leaning);
    void drawer().then((made) => made?.ready(here.model, here.stand));
  }, [leaning, drawer]);

  /** A typed title becomes the book's, as any change does, by a command. */
  const retitle = (book: Book, typed: string) => {
    const store = createBookStore();
    store.open(book);
    store.apply({ type: "set-title", title: typed });
    return store.book()!;
  };

  /** A new soft picture of the room as it stands. A flat room has its sheet blur it instead. */
  const soften = async () => {
    const { room, veil, frame } = latest.current;
    const picture = await room?.picture();
    if (!picture) return;
    if (veil.current) paintSoft(veil.current, picture, frame());
    picture.close();
  };

  /** While the book is held, its pages are painted and sent to the graphics card. */
  const paintPages = async (drawn: Scene, book: Book, key: string) => {
    const { paintAhead } = await import("./use-turning");
    const { step } = latest.current;
    if (step.at === "held" && step.book === key) ahead.current = { book, picture: paintAhead(drawn, book) };
  };

  const take = async (key: string, live: () => boolean) => {
    const { where, library, frame, onSoft, reduced } = latest.current;
    const here = where(key);
    const saved = library.books().find((book) => book.id === key) ?? null;
    kept.current = saved;
    ahead.current = null;
    swung.current = false;
    setTitle(saved?.title ?? "");
    setReading(null);
    const drawn = await drawer();
    if (!live()) return;
    if (drawn && room) {
      const [{ leaned, camera, step: quality }, labels] = await Promise.all([room.grab(key), paintLabels(here.model, here.title, here.across)]);
      if (!live()) return;
      drawn.still(reduced);
      drawn.dress(labels);
      await drawn.hold({ model: here.model, stand: here.stand, leaned, camera, frame: frame(), night: isDark(), step: quality });
      if (!live()) return;
      holding.current = drawn;
      setCover(null);
      setShown(true);
      // The book is over the one on the shelf before that one is taken away.
      await frames();
      if (!live()) return;
      room.lean(null);
      if (here.row === 1) await room.lift(key);
      if (!live()) return;
      latest.current.onAway(here.row === 1 ? key : null);
      await soften();
      if (!live()) return;
      onSoft(true);
      resting.current = window.setTimeout(() => room.pause(true), reduced ? 0 : 500);
      drawn.pull(() => {
        if (!live()) return;
        send({ type: "arrived" });
        const book = saved ?? newBook({ model: here.model, title: "", now: Date.now(), makeId: () => crypto.randomUUID() });
        void paintPages(drawn, book, key);
      });
    } else {
      setCover(here);
      await frames();
      if (!live()) return;
      latest.current.onAway(here.row === 1 ? key : null);
      onSoft(true);
      await flat.current!.pull(here.rect);
      if (live()) send({ type: "arrived" });
    }
  };

  const open = async (key: string, live: () => boolean) => {
    const { where, library, title } = latest.current;
    const here = where(kept.current?.id ?? key);
    const typed = cleanTitle(title);
    // A blank one is the book whose pages were painted while it was held.
    let book = kept.current ?? ahead.current?.book ?? newBook({ model: here.model, title: typed, now: Date.now(), makeId: () => crypto.randomUUID() });
    if (book.title !== typed) book = retitle(book, typed);
    const store = createBookStore();
    store.open(book);
    const { BookView } = await import("./book-view");
    if (!live()) return;
    const drawn = holding.current;
    // The last letter typed is on the label before the cover swings.
    drawn?.dress(await paintLabels(here.model, typed, here.across));
    const picture = ahead.current?.book.id === book.id ? ahead.current.picture : undefined;
    const view = await new Promise<View | null>((ready) => setReading({ store, View: BookView, scene: drawn, ready, picture }));
    if (!live()) return;
    // From here the cover swings: the book is one of the visitor's.
    const opened = { ...store.book()!, openedAt: Date.now() };
    store.open(opened);
    library.put(opened);
    kept.current = opened;
    swung.current = true;
    if (drawn && view) drawn.opening(view, () => live() && send({ type: "arrived" }));
    else {
      await flat.current!.open(flatPage(opened.model));
      if (live()) send({ type: "arrived" });
    }
  };

  const close = async (_key: string, live: () => boolean) => {
    const { library, where, shelve, frame, onSoft, reduced } = latest.current;
    const drawn = holding.current;
    drawn?.finish();
    flat.current?.finish();
    // Not opened yet: there is nothing to close.
    if (!swung.current || !reader.current || !reading) return send({ type: "arrived" });
    const { view, page } = await reader.current.settle();
    const left = { ...reading.store.book()!, lastPage: page };
    library.put(left);
    kept.current = left;
    setTitle(left.title);
    if (!live()) return;
    latest.current.onAway(left.id);
    if (drawn && room && view) {
      await shelve(left.id);
      const [{ camera, step: quality }, labels] = await Promise.all([room.grab(left.id), paintLabels(left.model, left.title, where(left.id).across)]);
      await soften();
      if (!live()) return;
      drawn.still(reduced);
      drawn.dress(labels);
      setReading(null);
      onSoft(true);
      drawn.closing(view, { model: left.model, stand: where(left.id).stand, leaned: 0, camera, frame: frame(), night: isDark(), step: quality }, () => live() && send({ type: "arrived" }));
    } else {
      setReading(null);
      onSoft(true);
      await flat.current!.close(flatPage(left.model));
      if (live()) send({ type: "arrived" });
    }
  };

  const putBack = async (key: string, live: () => boolean) => {
    const { library, where, shelve, onSoft, onAway, reduced, title } = latest.current;
    window.clearTimeout(resting.current);
    setReading(null);
    ahead.current = null;
    let book = kept.current;
    // A new title stays with the visitor's own book; a blank one not opened leaves nothing.
    if (book && book.title !== cleanTitle(title)) {
      book = retitle(book, cleanTitle(title));
      library.put(book);
      kept.current = book;
    }
    const home = book?.id ?? key;
    setTitle(book?.title ?? "");
    const drawn = holding.current;
    onSoft(false);
    if (drawn && room) {
      room.pause(false);
      await shelve(book?.id ?? null);
      if (!live()) return;
      onAway(book?.id ?? null);
      const there = where(home);
      const labels = await paintLabels(there.model, book?.title ?? "", there.across);
      if (!live()) return;
      drawn.still(reduced);
      drawn.dress(labels);
      await new Promise<void>((done) => drawn.putBack(there.stand, done));
      if (!live()) return;
      if (book) await room.lift(null);
      await frames();
      if (!live()) return;
      setShown(false);
      room.release();
      letGo();
    } else {
      room?.pause(false);
      room?.release();
      await frames();
      if (!live()) return;
      if (flat.current) {
        onAway(book?.id ?? null);
        await flat.current.putBack(where(home).rect);
        if (!live()) return;
      }
      setCover(null);
    }
    onAway(null);
    send({ type: "arrived" });
    latest.current.onHome(home);
  };

  const acts = useRef({ take, open, close, putBack });
  useLayoutEffect(() => {
    acts.current = { take, open, close, putBack };
  });

  const book = step.at === "shelf" ? null : step.book;
  useEffect(() => {
    // Each step is carried out once; what was under way for another is let fall.
    const mine = ++run.current;
    if (book === null) return;
    const act = { pulling: "take", opening: "open", closing: "close", returning: "putBack" } as const;
    if (step.at === "shelf" || step.at === "held" || step.at === "open") return;
    void acts.current[act[step.at]](book, () => run.current === mine).catch(() => {
      if (run.current === mine) send({ type: "back" });
    });
  }, [step.at, book, send]);

  // What is typed is on the label at once.
  const held = step.at === "held";
  useEffect(() => {
    const drawn = holding.current;
    if (!held || !drawn) return;
    let gone = false;
    const here = latest.current.where(kept.current?.id ?? (book as string));
    void paintLabels(here.model, cleanTitle(title), here.across).then((labels) => !gone && drawn.dress(labels));
    return () => {
      gone = true;
    };
  }, [title, held, book]);

  // The focus goes where the visitor goes. A finger does not bring a keyboard up unasked.
  useEffect(() => {
    if (!held) return;
    if (fine && !kept.current) field.current?.focus({ preventScroll: true });
    else openButton.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [held, fine]);

  useEffect(() => {
    if (!held) return;
    const escape = (event: KeyboardEvent) => event.key === "Escape" && leave();
    let timer = 0;
    // The room takes its new size first; then the book is shown by it.
    const resize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        const drawn = holding.current;
        if (!drawn || !room) return;
        const key = kept.current?.id ?? (book as string);
        const { camera } = await room.grab(key);
        drawn.reframe(latest.current.frame(), camera, latest.current.where(key).stand);
        await soften();
      }, 150);
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", resize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("resize", resize);
    };
  }, [held, leave, room, book]);

  // Over a keyboard on the screen: the field, and the book above it.
  useEffect(() => {
    const view = window.visualViewport;
    if (!held || !view) return;
    const measure = () => setKeyboard(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    measure();
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
      setKeyboard(0);
    };
  }, [held]);

  useEffect(() => {
    const themes = new MutationObserver(() => holding.current?.theme());
    themes.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => themes.disconnect();
  }, []);

  const moving = step.at === "pulling" || step.at === "opening" || step.at === "closing" || step.at === "returning";

  /** A second click on the book in hand opens it (PRD FR-07). */
  const touch = (x: number, y: number) => {
    const at = holding.current?.outline() ?? flat.current?.outline();
    if (held && at && x >= at.x && x <= at.x + at.width && y >= at.y && y <= at.y + at.height) send({ type: "open" });
  };

  return createPortal(
    <div className="in-hand" data-step={step.at} data-shown={shown || undefined}>
      <div ref={host} aria-hidden="true" className="in-hand-canvas" style={{ translate: keyboard ? `0 ${-keyboard / 2}px` : undefined } as CSSProperties} />
      {cover && (
        <FlatCover ref={flat} model={cover.model} title={cleanTitle(title)} across={cover.across} thickness={cover.stand.thickness / kit.BOOK.height} />
      )}
      {step.at !== "shelf" && step.at !== "open" && (
        // A click while something moves brings it to its end.
        <div
          className="in-hand-touch"
          onClick={(event) => {
            if (!moving) return touch(event.clientX, event.clientY);
            holding.current?.finish();
            flat.current?.finish();
          }}
        />
      )}
      {held && (
        <>
          <div className="book-top">
            <Button aria-label="Back to the shelf" className="size-11" onClick={leave}>
              <ArrowLeft size={20} strokeWidth={2.25} aria-hidden="true" />
            </Button>
          </div>
          <form
            className="title-strip"
            aria-label="Name the book"
            style={{ translate: keyboard ? `-50% ${-keyboard}px` : undefined }}
            onSubmit={(event) => {
              event.preventDefault();
              send({ type: "open" });
            }}
          >
            <label htmlFor={fieldId} className="sr-only">
              Title
            </label>
            <input
              ref={field}
              id={fieldId}
              className="title-field"
              value={title}
              maxLength={TITLE_MAX}
              placeholder="What's it called?"
              autoComplete="off"
              enterKeyHint="go"
              onChange={(event) => setTitle(event.target.value)}
            />
            <div ref={openButton} className="contents">
              <Button variant="primary" type="submit" className="h-12 px-5">
                Open
              </Button>
            </div>
          </form>
        </>
      )}
      {reading && (
        <reading.View
          ref={reader}
          store={reading.store}
          scene={reading.scene}
          live={step.at === "open"}
          onReady={reading.ready}
          picture={reading.picture}
          onClose={leave}
        />
      )}
    </div>,
    document.body,
  );
}
