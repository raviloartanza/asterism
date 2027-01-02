"use client";

/**
 * Every page of the book, in a catalogue beside it (PRD FR-17; DESIGN.md, Page overview): to
 * turn to one, add one, take one out, or put them in another order, by dragging, by the buttons
 * under the list, or by keys (WCAG 2.2, 2.5.7). The book stays in view and in use.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { MAX_PAGES, type Page } from "@/book/types";
import { Button } from "./button";
import { durationOf } from "./dock";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import { Notice } from "./notice";
import { createPainter, PageThumbnail, thumbnailsOf } from "./page-thumbnail";

/** A mouse that has gone this far, in CSS pixels, drags; a finger holds still this long first. */
const FAR = 8;
const HELD = 350;
/** How near the list's edge a dragged page makes it scroll, and by how much a frame. */
const EDGE = 48;
const STEP = 8;

type Place = { x: number; y: number; width: number; height: number };
type Held = { id: string; from: number; x: number; y: number; timer: number };
type Drag = Held & {
  /** Where each slot lies in the list, as the drag began. */
  slots: Place[];
  over: number;
  /** Where the pointer last was, and how far the list had been scrolled as the drag began. */
  at: { x: number; y: number };
  scrolled: number;
  frame: number;
};

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const motion = () => ({
  duration: durationOf("--duration-panel-open"),
  easing: getComputedStyle(document.documentElement).getPropertyValue("--ease-panel-open").trim() || "ease-out",
});
const placeOf = (tile: HTMLElement): Place => ({
  x: tile.offsetLeft,
  y: tile.offsetTop,
  width: tile.offsetWidth,
  height: tile.offsetHeight,
});

export function PageOverview({
  book,
  pages,
  current,
  inView,
  removed,
  onUndoRemoval,
  onDismissRemoval,
  onGo,
  onAdd,
  onMove,
  onRemove,
  children,
}: {
  /** The book the pages are of: what is drawn of them is kept as long as it is. */
  book: object;
  pages: readonly Page[];
  /** The index of the page in use. */
  current: number;
  /** The indices of the pages in view. */
  inView: readonly number[];
  /** The number of the page just taken out; null when there is none to speak of. */
  removed: number | null;
  onUndoRemoval: () => void;
  onDismissRemoval: () => void;
  onGo: (index: number) => void;
  /** Adds a page after one, and says which was made. */
  onAdd: (after: number) => string | null;
  onMove: (pageId: string, to: number) => void;
  onRemove: (pageId: string) => void;
  /** What a phone keeps here: the stillness of the sky. */
  children?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const hint = useId();
  const [painter] = useState(createPainter);
  const thumbnails = thumbnailsOf(book);

  // The page the buttons under the list act on: the one in use, until another is pressed or
  // has the keyboard.
  const inUse = pages[current]?.id ?? pages[0].id;
  const [chosen, setChosen] = useState(inUse);
  const at = Math.max(0, pages.findIndex((page) => page.id === chosen));
  const number = at + 1;
  // Turned by the page buttons or the pages themselves, it follows. Not while a sheet is on
  // its way to the page that was pressed: the view is still the old one then.
  const view = inView.join();
  const [seen, setSeen] = useState(view);
  if (seen !== view) {
    setSeen(view);
    if (!inView.includes(at)) setChosen(inUse);
  }

  const [lifted, setLifted] = useState<string | null>(null);
  const held = useRef<Held | null>(null);
  const drag = useRef<Drag | null>(null);
  /** A drag that ended must not also count as a press. */
  const swallow = useRef(false);
  /** Where the keyboard goes once a page has moved or gone. */
  const keep = useRef<{ pageId: string; action?: string } | null>(null);
  /** The page just taken out, by which the keyboard finds it again. */
  const gone = useRef<string | null>(null);

  /** What scrolls the pages: their list, or the whole panel in a low window (app/panels.css). */
  const scroller = () => {
    const here = list.current!;
    const panel = here.closest<HTMLElement>(".side-panel-body");
    return panel && getComputedStyle(here).overflowY === "visible" ? panel : here;
  };
  const tiles = () => [...list.current!.querySelectorAll<HTMLElement>("li")];
  const tile = (pageId: string) => list.current!.querySelector<HTMLElement>(`[data-page-id="${pageId}"] .thumbnail`);

  useEffect(() => painter.watch(scroller()), [painter]);
  // Pages that are no more are not kept.
  useEffect(() => {
    const there = new Set(pages.map((page) => page.id));
    for (const id of thumbnails.keys()) if (!there.has(id)) thumbnails.delete(id);
  }, [pages, thumbnails]);

  // It opens on the page in use, in the middle of the list, with the keyboard on it: unless the
  // keyboard has gone elsewhere while its code was on the way.
  useLayoutEffect(() => {
    const [here, by] = [list.current!, scroller()];
    const made = here.querySelector<HTMLElement>(`[data-page-id="${inUse}"]`);
    // The panel's head lies over the list where both scroll as one.
    const over = by === here ? 0 : here.offsetTop;
    if (made) by.scrollTop = over + made.offsetTop - (by.clientHeight - made.offsetHeight) / 2;
    const focused = document.activeElement;
    if (!focused || focused === document.body || focused.closest(".side-panel") || focused.matches('[data-tool="pages"]')) {
      made?.querySelector<HTMLElement>(".thumbnail")?.focus({ preventScroll: true });
    }
    // Once, as it comes.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pages that change places travel there, and one that is new grows into its place.
  const places = useRef<Map<string, Place> | null>(null);
  const settled = useRef(false);
  useLayoutEffect(() => {
    const was = places.current;
    const now = new Map(tiles().map((made) => [made.dataset.pageId!, placeOf(made)]));
    places.current = now;
    // A drop has put them where they are already.
    if (settled.current) return void (settled.current = false);
    if (!was || calm()) return;
    for (const made of tiles()) {
      const [from, to] = [was.get(made.dataset.pageId!), now.get(made.dataset.pageId!)!];
      if (!from) made.animate?.([{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], motion());
      else if (from.x !== to.x || from.y !== to.y) {
        made.animate?.([{ translate: `${from.x - to.x}px ${from.y - to.y}px` }, { translate: "0px 0px" }], motion());
      }
    }
  }, [pages]);

  useLayoutEffect(() => {
    const kept = keep.current;
    if (!kept) return;
    keep.current = null;
    const button = kept.action ? root.current!.querySelector<HTMLButtonElement>(`[data-action="${kept.action}"]`) : null;
    // Back on the button that was pressed, or on the page where that is of no more use.
    const next = button && !button.disabled ? button : tile(kept.pageId);
    next?.focus({ preventScroll: true });
    if (next && !button) next.scrollIntoView?.({ block: "nearest" });
  });

  // A finger that drags a page must not scroll the list from under it.
  useEffect(() => {
    const here = list.current!;
    const still = (event: TouchEvent) => void (drag.current && event.preventDefault());
    here.addEventListener("touchmove", still, { passive: false });
    return () => here.removeEventListener("touchmove", still);
  }, []);

  const move = (to: number, action?: string) => {
    if (to < 0 || to >= pages.length) return;
    const pageId = pages[at].id;
    keep.current = { pageId, action };
    onMove(pageId, to);
  };

  /** The keyboard is left on the page that takes its place. */
  const remove = (index: number) => {
    if (pages.length === 1) return;
    const next = pages[index + 1] ?? pages[index - 1];
    keep.current = { pageId: next.id };
    gone.current = pages[index].id;
    setChosen(next.id);
    onRemove(pages[index].id);
  };

  /** Each page between where it was and where it would go makes room, the others staying. */
  const makeRoom = (dragged: Drag) => {
    const { from, over, slots } = dragged;
    tiles().forEach((made, index) => {
      if (index === from) return;
      const to = from < over && index > from && index <= over ? index - 1 : over < from && index >= over && index < from ? index + 1 : index;
      made.style.translate = to === index ? "" : `${slots[to].x - slots[index].x}px ${slots[to].y - slots[index].y}px`;
    });
  };

  const follow = (dragged: Drag) => {
    const { slots, from } = dragged;
    const x = dragged.at.x - dragged.x;
    const y = dragged.at.y - dragged.y + scroller().scrollTop - dragged.scrolled;
    tiles()[from].style.translate = `${x}px ${y}px`;
    // The slot its middle is nearest to.
    const middle = { x: slots[from].x + x, y: slots[from].y + y };
    let over = from;
    let nearest = Infinity;
    slots.forEach((slot, index) => {
      const far = Math.hypot(slot.x - middle.x, slot.y - middle.y);
      if (far < nearest) [over, nearest] = [index, far];
    });
    if (over === dragged.over) return;
    dragged.over = over;
    makeRoom(dragged);
  };

  /** While a page is held near an edge of the list, the list scrolls under it. */
  const scroll = () => {
    const dragged = drag.current;
    if (!dragged || !list.current) return;
    const here = scroller();
    const edges = here.getBoundingClientRect();
    const by = dragged.at.y < edges.top + EDGE ? -STEP : dragged.at.y > edges.bottom - EDGE ? STEP : 0;
    if (by) {
      here.scrollTop += by;
      follow(dragged);
    }
    dragged.frame = requestAnimationFrame(scroll);
  };

  const lift = (press: Held) => {
    drag.current = {
      ...press,
      slots: tiles().map(placeOf),
      over: press.from,
      at: { x: press.x, y: press.y },
      scrolled: scroller().scrollTop,
      frame: 0,
    };
    drag.current.frame = requestAnimationFrame(scroll);
    setLifted(press.id);
  };

  /** Every page back where the list lays it, with nothing of the drag left on it. */
  const letGo = () => {
    window.clearTimeout(held.current?.timer);
    held.current = null;
    if (drag.current) cancelAnimationFrame(drag.current.frame);
    drag.current = null;
    flushSync(() => setLifted(null));
    for (const made of list.current?.querySelectorAll<HTMLElement>("li") ?? []) {
      made.style.translate = "";
      made.removeAttribute("data-landing");
    }
  };
  useEffect(
    () => () => {
      window.clearTimeout(held.current?.timer);
      if (drag.current) cancelAnimationFrame(drag.current.frame);
    },
    [],
  );

  const press = (event: PointerEvent<HTMLButtonElement>, id: string, from: number) => {
    // A page on its way to its place is left to land.
    if (event.button !== 0 || drag.current) return;
    swallow.current = false;
    const element = event.currentTarget;
    const pointer = event.pointerId;
    const press = { id, from, x: event.clientX, y: event.clientY, timer: 0 };
    // A mouse is taken at once: its moves come bunched on a busy machine, and the first to arrive
    // may already be over another page. A finger stays with what it touched.
    if (event.pointerType === "mouse") element.setPointerCapture?.(pointer);
    else
      press.timer = window.setTimeout(() => {
        element.setPointerCapture?.(pointer);
        lift(press);
      }, HELD);
    held.current = press;
  };

  const moved = (event: PointerEvent<HTMLButtonElement>) => {
    const press = held.current;
    if (!press) return;
    if (!drag.current) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < FAR) return;
      // A finger that moves before it has held is scrolling.
      if (event.pointerType !== "mouse") return letGo();
      lift(press);
    }
    drag.current!.at = { x: event.clientX, y: event.clientY };
    follow(drag.current!);
  };

  /** Let go: it glides into the place it was over, and the book takes the new order. */
  const drop = () => {
    const dragged = drag.current;
    if (!dragged) return letGo();
    swallow.current = true;
    held.current = null;
    cancelAnimationFrame(dragged.frame);
    const { id, from, over, slots } = dragged;
    const landing = tiles()[from];
    const done = () => {
      if (drag.current !== dragged) return;
      if (over !== from) {
        settled.current = true;
        keep.current = { pageId: id };
        setChosen(id);
        flushSync(() => onMove(id, over));
      }
      letGo();
    };
    if (calm()) return done();
    landing.setAttribute("data-landing", "");
    landing.style.translate = `${slots[over].x - slots[from].x}px ${slots[over].y - slots[from].y}px`;
    window.setTimeout(done, motion().duration);
  };

  const keys = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const all = tiles();
    // As many to a row as stand level with the first.
    const row = Math.max(1, all.filter((made) => made.offsetTop === all[0].offsetTop).length);
    const across = all.length > 1 && row < all.length ? row : 1;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across }[event.key];
    if (event.altKey && by) {
      event.preventDefault();
      move(index + by);
    } else if (by !== undefined || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      const to = event.key === "Home" ? 0 : event.key === "End" ? pages.length - 1 : index + by!;
      if (to < 0 || to >= pages.length) return;
      const next = tile(pages[to].id)!;
      next.focus({ preventScroll: true });
      next.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Delete") {
      event.preventDefault();
      remove(index);
    }
  };

  return (
    <div ref={root} className="pages" data-rises>
      <p id={hint} className="sr-only">
        Arrow keys go from page to page, Enter turns the book to one, Alt with an arrow moves it, and Delete removes it.
      </p>
      <div ref={list} className="pages-list" data-rises data-dragging={lifted ? "" : undefined}>
        {children && <div className="pages-book">{children}</div>}
        <ol className="pages-grid" aria-describedby={hint} data-rises>
          {pages.map((page, index) => (
            <li key={page.id} data-slot={index} data-page-id={page.id} data-lifted={lifted === page.id || undefined} className="pages-page">
              <button
                type="button"
                className="thumbnail"
                tabIndex={index === at ? 0 : -1}
                aria-label={`Go to page ${index + 1}`}
                aria-current={inView.includes(index) ? "page" : undefined}
                onFocus={() => setChosen(page.id)}
                onPointerDown={(event) => press(event, page.id, index)}
                onPointerMove={moved}
                onPointerUp={drop}
                onPointerCancel={letGo}
                onContextMenu={(event) => event.preventDefault()}
                onClick={() => {
                  if (swallow.current) return void (swallow.current = false);
                  setChosen(page.id);
                  onGo(index);
                }}
                onKeyDown={(event) => keys(event, index)}
              >
                <PageThumbnail page={page} painter={painter} thumbnails={thumbnails} />
              </button>
              <span className="thumbnail-number" data-chosen={index === at || undefined} aria-hidden="true">
                {index + 1}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {removed !== null && (
        <div className="pages-notice">
          <Notice
            tone="warning"
            action={{
              label: "Undo",
              name: "Undo removing the page",
              onPress: () => {
                if (gone.current) keep.current = { pageId: gone.current };
                if (gone.current) setChosen(gone.current);
                onUndoRemoval();
              },
            }}
            onDismiss={onDismissRemoval}
          >
            Page {removed} is removed.
          </Notice>
        </div>
      )}
      <div className="pages-foot" role="group" aria-label={`Page ${number} of ${pages.length}`}>
        <span className="pages-chosen" aria-hidden="true">
          Page {number}
        </span>
        <Button
          variant="quiet"
          className="icon-key"
          aria-label={`Move page ${number} earlier`}
          data-tip="Move earlier"
          data-action="earlier"
          disabled={at === 0}
          onClick={() => move(at - 1, "earlier")}
        >
          <Icon of={icons.moveLeft} />
        </Button>
        {/* Says what the two arrows do: they move the page, they do not turn it. */}
        <span className="pages-move" aria-hidden="true">
          Move
        </span>
        <Button
          variant="quiet"
          className="icon-key"
          aria-label={`Move page ${number} later`}
          data-tip="Move later"
          data-action="later"
          disabled={at === pages.length - 1}
          onClick={() => move(at + 1, "later")}
        >
          <Icon of={icons.moveRight} />
        </Button>
        <Button
          variant="quiet"
          className="icon-key"
          aria-label={`Remove page ${number}`}
          data-tip="Remove page"
          disabled={pages.length === 1}
          onClick={() => remove(at)}
        >
          <Icon of={icons.remove} />
        </Button>
        <Button
          className="pages-add gap-1.5 px-2"
          aria-label="Add a page"
          data-action="add"
          disabled={pages.length >= MAX_PAGES}
          onClick={() => {
            const made = onAdd(at);
            if (made) setChosen(made);
          }}
        >
          <Icon of={icons.add} />
          Add
        </Button>
        {pages.length >= MAX_PAGES && <p className="pages-full">A book holds {MAX_PAGES} pages.</p>}
      </div>
    </div>
  );
}
