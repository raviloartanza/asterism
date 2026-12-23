"use client";

/**
 * The open book: the store, the flat pages over the scene, and the ways of turning, wired
 * together. It covers the window; what lies behind it is out of reach until it is closed.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { newBook } from "@/book/new";
import { openBookLayout, viewOf, type Viewport } from "@/book/open-book";
import { FlatPage } from "@/page/flat-page";
import { useEditing } from "@/page/use-editing";
import { createBookStore } from "@/store/book-store";
import { ArrangeControls } from "@/ui/arrange-controls";
import { FlatBookFrame } from "@/ui/flat-book-frame";
import { TurnControls } from "@/ui/turn-controls";
import { useScene } from "./use-scene";
import { useTurnInput } from "./use-turn-input";
import { useTurning } from "./use-turning";

function blankBook() {
  const store = createBookStore();
  store.open(newBook({ model: "linen", title: "Blank book", now: Date.now(), makeId: () => crypto.randomUUID() }));
  return store;
}

export function BookView() {
  const [store] = useState(blankBook);
  const book = useSyncExternalStore(store.subscribe, store.book, store.book)!;
  const editing = useEditing(store);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const layout = useMemo(() => viewport && openBookLayout(viewport), [viewport]);
  const { scene, graphics } = useScene(host);

  const turns = useTurning({ scene, book, layout, finishWriting: () => editing.finish() });
  const input = useTurnInput({ ...turns, layout, turning: turns.turning !== null });

  const current = useRef({ editing, turns });
  useLayoutEffect(() => {
    current.current = { editing, turns };
  });

  useLayoutEffect(() => {
    const measure = () => {
      const element = root.current!;
      const next = {
        width: element.clientWidth,
        height: element.clientHeight,
        dpr: window.devicePixelRatio || 1,
      };
      setViewport((was) => {
        if (was && was.width === next.width && was.dpr === next.dpr) {
          // A keyboard that shrinks the window must not shrink the page being written.
          const writing = current.current.editing.current()?.draft;
          if (was.height === next.height || (writing && next.height < was.height)) return was;
        }
        return next;
      });
    };
    const resize = () => {
      current.current.turns.finish();
      measure();
    };
    measure();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    const own = root.current!;
    const others = [...document.body.children].filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== own && !element.inert,
    );
    others.forEach((element) => (element.inert = true));
    own.focus({ preventScroll: true });
    return () => others.forEach((element) => (element.inert = false));
  }, []);

  // Pages that are turned away take the focus with them: it stays in the book, so that the
  // keyboard goes on from there.
  useEffect(() => {
    const focused = document.activeElement;
    if (focused === document.body || focused?.closest("[inert]")) root.current?.focus({ preventScroll: true });
  }, [turns.first, turns.turning]);

  const count = book.pages.length;
  // A box that is selected and not being written gets the buttons that arrange it.
  const chosen = editing.selection && !editing.selection.draft ? editing.selection : null;
  const views = [turns.first, ...(turns.leaving === null ? [] : [turns.leaving])];

  return (
    <div
      ref={root}
      role="region"
      aria-label="Open book"
      tabIndex={-1}
      data-graphics={graphics}
      data-turning={turns.turning !== null}
      className="fixed inset-0 z-50 touch-pinch-zoom overflow-hidden bg-surface-dim outline-none select-none"
      {...input}
    >
      <h1 className="sr-only">Blank book</h1>
      <div ref={host} aria-hidden="true" className="absolute inset-0" />
      {layout && !turns.drawn && <FlatBookFrame layout={layout} />}
      {layout && (
        <div className={turns.turning === null ? undefined : "invisible"}>
          {views.flatMap((first, age) => {
            const view = viewOf(first, layout.shown, count);
            const pages = [
              { index: view.left, rect: layout.left, spine: "right" as const },
              { index: view.right, rect: layout.right, spine: "left" as const },
            ];
            return pages.map(
              ({ index, rect, spine }) =>
                index !== null &&
                rect && (
                  <div
                    key={book.pages[index].id}
                    className={age ? "fading pointer-events-none" : undefined}
                    inert={age > 0}
                  >
                    <FlatPage
                      page={book.pages[index]}
                      number={index + 1}
                      rect={rect}
                      pixels={layout.page}
                      spine={spine}
                      editing={editing}
                    />
                  </div>
                ),
            );
          })}
        </div>
      )}
      {layout && chosen && (
        <ArrangeControls onStep={(step) => editing.arrange(chosen.pageId, chosen.itemId, step)} />
      )}
      {layout && !chosen && (
        <TurnControls
          first={turns.first + 1}
          last={Math.min(count, turns.first + layout.shown)}
          count={count}
          shown={layout.shown}
          onTurn={(direction) => void turns.begin(direction, "bottom", "play")}
        />
      )}
    </div>
  );
}
