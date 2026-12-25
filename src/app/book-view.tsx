"use client";

/**
 * The open book: the flat pages over the scene, and the ways of turning, wired together. It
 * covers the window, over the scene that draws the book; what lies behind it is out of reach
 * until it is closed.
 */
import ArrowLeft from "lucide-react/icons/arrow-left";
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type Ref } from "react";
import { flushSync } from "react-dom";
import { DESCRIPTIONS } from "@/book/models";
import { openBookLayout, viewOf, type Viewport } from "@/book/open-book";
import { titleShown } from "@/book/title";
import { FlatPage } from "@/page/flat-page";
import type { Pictures } from "@/page/pictures";
import { useEditing } from "@/page/use-editing";
import type { Scene, View } from "@/scene";
import type { BookStore } from "@/store/book-store";
import type { Session } from "@/store/library";
import { ArrangeControls } from "@/ui/arrange-controls";
import { Button } from "@/ui/button";
import { FlatBookFrame } from "@/ui/flat-book-frame";
import { SaveStatus } from "@/ui/save-status";
import { TurnControls } from "@/ui/turn-controls";
import { useTurnInput } from "./use-turn-input";
import { useTurning } from "./use-turning";

export type BookHandle = {
  /** Puts what is being written into the book and lands any turn: how the book now lies. */
  settle(): Promise<{ view: View | null; page: number }>;
};

export function BookView({
  store,
  scene,
  live,
  onReady,
  onClose,
  picture,
  session,
  ref,
}: {
  store: BookStore;
  /** What saves the book as it changes. */
  session?: Session;
  /** What draws the book; null on a device that cannot, which keeps the flat pages. */
  scene: Scene | null;
  /** Whether the book lies open; until then it is made ready, out of sight. */
  live: boolean;
  onReady: (view: View | null) => void;
  onClose: () => void;
  /** The painter that has this book's pages already. */
  picture?: Pictures;
  ref?: Ref<BookHandle>;
}) {
  const book = useSyncExternalStore(store.subscribe, store.book, store.book)!;
  const [start] = useState(book.lastPage);
  const editing = useEditing(store);
  const root = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport | null>(null);
  const layout = useMemo(() => viewport && openBookLayout(viewport, DESCRIPTIONS[book.model]), [viewport, book.model]);
  const graphics = scene ? scene.backend : "none";

  const turns = useTurning({ scene, book, layout, finishWriting: () => editing.finish(), start, live, onReady, picture });
  // Until the cover is open there is nothing to turn.
  const { begin: turn } = turns;
  const begin = useCallback<typeof turn>((...move) => live && turn(...move), [live, turn]);
  const input = useTurnInput({ ...turns, begin, layout, turning: turns.turning !== null });

  // What is being typed is saved as the book would have it; the book itself changes once.
  const { pending, selection } = editing;
  useEffect(() => session?.sketch(pending()), [session, pending, selection, book]);
  // And the page it lies open at, which is where it opens next.
  useEffect(() => {
    if (layout) session?.see(turns.first);
  }, [session, layout, turns.first]);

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

  useImperativeHandle(ref, () => ({
    settle() {
      flushSync(() => current.current.editing.finish());
      current.current.turns.finish();
      return current.current.turns.resting();
    },
  }));

  useEffect(() => {
    if (live) root.current!.focus({ preventScroll: true });
  }, [live]);

  // Pages that are turned away take the focus with them: it stays in the book, so that the
  // keyboard goes on from there.
  useEffect(() => {
    if (!live) return;
    const focused = document.activeElement;
    if (focused === document.body || focused?.closest("[inert]")) root.current?.focus({ preventScroll: true });
  }, [turns.first, turns.turning, live]);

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
      data-live={live}
      inert={!live}
      className={`fixed inset-0 touch-pinch-zoom overflow-hidden outline-none select-none ${scene ? "" : "bg-surface-dim"} ${live ? "" : "invisible"}`}
      {...input}
    >
      {/* Over the open book: the way back, and its name (DESIGN.md, Layout and Spacing). */}
      <div className="book-top" onPointerDown={(event) => event.stopPropagation()}>
        <Button aria-label="Back to the shelf" className="size-11" onClick={onClose}>
          <ArrowLeft size={20} strokeWidth={2.25} aria-hidden="true" />
        </Button>
        <h1 className="book-name">{titleShown(book.title)}</h1>
        {session && <Saved saver={session.saver} />}
      </div>
      {layout && !turns.drawn && <FlatBookFrame layout={layout} model={book.model} />}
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
                      fold={layout.fold}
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

function Saved({ saver }: { saver: Session["saver"] }) {
  const state = useSyncExternalStore(saver.subscribe, saver.state, saver.state);
  return <SaveStatus state={state} />;
}
