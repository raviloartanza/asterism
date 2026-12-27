"use client";

/**
 * Every page of the book at once (PRD FR-17; DESIGN.md, Page overview): to go to one, add
 * one, take one out, or put them in another order, by dragging, by buttons, or by keys
 * (WCAG 2.2, 2.5.7).
 */
import ChevronLeft from "lucide-react/icons/chevron-left";
import ChevronRight from "lucide-react/icons/chevron-right";
import Plus from "lucide-react/icons/plus";
import Trash from "lucide-react/icons/trash-2";
import X from "lucide-react/icons/x";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { MAX_PAGES, type Page } from "@/book/types";
import { Button } from "./button";
import { Notice } from "./notice";
import { createPainter, PageThumbnail } from "./page-thumbnail";

/** A mouse that has gone this far, in CSS pixels, drags; a finger holds still this long first. */
const FAR = 8;
const HELD = 350;

type Drag = { id: string; from: number; over: number; x: number; y: number };

export function PageOverview({
  pages,
  current,
  removed,
  onUndoRemoval,
  onDismissRemoval,
  onGo,
  onAdd,
  onMove,
  onRemove,
  onClose,
  children,
}: {
  pages: readonly Page[];
  /** The indices of the pages in view. */
  current: readonly number[];
  /** The number of the page just taken out; null when there is none to speak of. */
  removed: number | null;
  onUndoRemoval: () => void;
  onDismissRemoval: () => void;
  onGo: (index: number) => void;
  onAdd: () => void;
  onMove: (pageId: string, to: number) => void;
  onRemove: (pageId: string) => void;
  onClose: () => void;
  /** What a phone keeps here: the title, the saved state, the stillness of the sky. */
  children?: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLOListElement>(null);
  const [painter] = useState(createPainter);
  const [drag, setDrag] = useState<Drag | null>(null);
  const hold = useRef<{ id: string; from: number; x: number; y: number; timer: number } | null>(null);
  const dragging = useRef<Drag | null>(null);
  /** A drag that ended must not also count as a press. */
  const swallow = useRef(false);
  /** Where the keyboard goes once a page has moved or gone. */
  const keep = useRef<{ pageId: string; action?: "earlier" | "later" } | null>(null);

  useLayoutEffect(() => {
    const made = dialog.current!;
    made.showModal();
    made.querySelector<HTMLElement>("[aria-current] ")?.focus();
    return () => made.close();
  }, []);
  useEffect(() => () => painter.stop(), [painter]);

  useLayoutEffect(() => {
    const kept = keep.current;
    if (!kept) return;
    keep.current = null;
    const tile = grid.current?.querySelector(`[data-page-id="${kept.pageId}"]`);
    const button = kept.action && tile?.querySelector<HTMLButtonElement>(`[data-action="${kept.action}"]`);
    // Back on the button that was pressed, or on the page where that is of no more use.
    (button && !button.disabled ? button : tile?.querySelector<HTMLElement>(".thumbnail"))?.focus();
  });

  // A finger that drags a page must not scroll the grid from under it.
  useEffect(() => {
    const list = grid.current!;
    const still = (event: TouchEvent) => void (dragging.current && event.preventDefault());
    list.addEventListener("touchmove", still, { passive: false });
    return () => list.removeEventListener("touchmove", still);
  }, []);

  const move = (pageId: string, to: number, action?: "earlier" | "later") => {
    if (to < 0 || to >= pages.length) return;
    keep.current = { pageId, action };
    onMove(pageId, to);
  };

  /** The keyboard is left on the page that takes its place. */
  const remove = (index: number) => {
    const next = pages[index + 1] ?? pages[index - 1];
    if (next) keep.current = { pageId: next.id };
    onRemove(pages[index].id);
  };

  const lift = (at: { id: string; from: number; x: number; y: number }, element: Element, pointer: number) => {
    element.setPointerCapture?.(pointer);
    dragging.current = { id: at.id, from: at.from, over: at.from, x: 0, y: 0 };
    setDrag(dragging.current);
  };

  const press = (event: PointerEvent<HTMLButtonElement>, id: string, from: number) => {
    if (event.button !== 0) return;
    swallow.current = false;
    const element = event.currentTarget;
    const pointer = event.pointerId;
    const at = { id, from, x: event.clientX, y: event.clientY, timer: 0 };
    if (event.pointerType !== "mouse") at.timer = window.setTimeout(() => lift(at, element, pointer), HELD);
    hold.current = at;
  };

  const follow = (event: PointerEvent<HTMLButtonElement>) => {
    const held = hold.current;
    if (!held) return;
    const [x, y] = [event.clientX - held.x, event.clientY - held.y];
    if (!dragging.current) {
      if (Math.hypot(x, y) < FAR) return;
      // A finger that moves before it has held is scrolling.
      if (event.pointerType !== "mouse") return cancel();
      lift(held, event.currentTarget, event.pointerId);
    }
    const under = document.elementFromPoint?.(event.clientX, event.clientY)?.closest<HTMLElement>("[data-slot]");
    const over = under ? Number(under.dataset.slot) : dragging.current!.over;
    dragging.current = { ...dragging.current!, over, x, y };
    setDrag(dragging.current);
  };

  const cancel = () => {
    window.clearTimeout(hold.current?.timer);
    hold.current = null;
    dragging.current = null;
    setDrag(null);
  };

  const drop = () => {
    const was = dragging.current;
    cancel();
    if (!was) return;
    swallow.current = true;
    if (was.over !== was.from) onMove(was.id, was.over);
  };

  return (
    <dialog
      ref={dialog}
      className="overview"
      aria-label="Pages"
      data-chrome
      data-controls
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="overview-head">
        <h2>Pages</h2>
        <Button className="gap-2 px-3" disabled={pages.length >= MAX_PAGES} onClick={onAdd}>
          <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
          Add a page
        </Button>
        <Button aria-label="Close pages" className="size-11" onClick={onClose}>
          <X size={20} strokeWidth={1.75} aria-hidden="true" />
        </Button>
      </div>
      {children && <div className="overview-book">{children}</div>}
      <ol ref={grid} className="overview-grid">
        {pages.map((page, index) => {
          const number = index + 1;
          const lifted = drag?.id === page.id;
          return (
            <li
              key={page.id}
              data-slot={index}
              data-page-id={page.id}
              data-over={(drag && !lifted && drag.over === index) || undefined}
              data-lifted={lifted || undefined}
              className="overview-page"
              style={lifted ? { translate: `${drag.x}px ${drag.y}px` } : undefined}
            >
              <button
                type="button"
                className="thumbnail"
                aria-label={`Go to page ${number}`}
                aria-current={current.includes(index) ? "page" : undefined}
                onPointerDown={(event) => press(event, page.id, index)}
                onPointerMove={follow}
                onPointerUp={drop}
                onPointerCancel={cancel}
                onContextMenu={(event) => event.preventDefault()}
                onClick={() => {
                  if (swallow.current) return void (swallow.current = false);
                  onGo(index);
                }}
                onKeyDown={(event) => {
                  const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
                  if (event.altKey && by) {
                    event.preventDefault();
                    move(page.id, index + by);
                  } else if (event.key === "Delete" && pages.length > 1) {
                    event.preventDefault();
                    remove(index);
                  }
                }}
              >
                <PageThumbnail page={page} painter={painter} />
              </button>
              <span className="thumbnail-number" aria-hidden="true">
                {number}
              </span>
              <div className="thumbnail-actions">
                <Button
                  aria-label={`Move page ${number} earlier`}
                  title="Move earlier"
                  data-action="earlier"
                  variant="quiet"
                  className="size-11"
                  disabled={index === 0}
                  onClick={() => move(page.id, index - 1, "earlier")}
                >
                  <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
                </Button>
                <Button
                  aria-label={`Remove page ${number}`}
                  title="Remove"
                  variant="quiet"
                  className="size-11"
                  disabled={pages.length === 1}
                  onClick={() => remove(index)}
                >
                  <Trash size={20} strokeWidth={1.75} aria-hidden="true" />
                </Button>
                <Button
                  aria-label={`Move page ${number} later`}
                  title="Move later"
                  data-action="later"
                  variant="quiet"
                  className="size-11"
                  disabled={index === pages.length - 1}
                  onClick={() => move(page.id, index + 1, "later")}
                >
                  <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      {removed !== null && (
        <div className="overview-notice">
          <Notice
            tone="warning"
            action={{ label: "Undo", name: "Undo removing the page", onPress: onUndoRemoval }}
            onDismiss={onDismissRemoval}
          >
            Page {removed} is removed.
          </Notice>
        </div>
      )}
    </dialog>
  );
}
