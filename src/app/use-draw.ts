"use client";

/**
 * What the drawing tools do (PRD FR-15; DESIGN.md, Drawing), apart from how they are shown:
 * each tool's settings, which drawing of a page the next stroke joins, and the change each
 * stroke makes, a command of the book store.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { drawnOn, nearlyFull, rubbedOut } from "@/book/drawing";
import { readDrawSettings, strokeStart, widthOf, withColour, withWidth, type DrawSettings } from "@/book/draw-settings";
import type { Colour, DrawTool, Drawing, Metal, Stroke } from "@/book/types";
import type { BookStore } from "@/store/book-store";

export type DrawingPlace = { pageId: string; itemId: string };

export function useDraw({ store, kept, keep }: { store: BookStore; kept: unknown; keep: (settings: DrawSettings) => void }) {
  const [settings, setSettings] = useState(() => readDrawSettings(kept));
  /** A page that can hold no more drawing was drawn on. */
  const [full, setFull] = useState(false);
  /** The drawing of each page that the next stroke joins. */
  const open = useRef(new Map<string, string>());
  /** The id the next new drawing takes: a line is painted under it before it is kept. */
  const next = useRef<string | null>(null);
  /** The drawing last drawn in. */
  const last = useRef<DrawingPlace | null>(null);
  /** A stylus has touched: the hand that rests and its fingers draw nothing until "Done". */
  const stylus = useRef(false);

  const change = useCallback(
    (to: (settings: DrawSettings) => DrawSettings) => {
      setSettings((now) => {
        const made = to(now);
        keep(made);
        return made;
      });
    },
    [keep],
  );

  const ends = useMemo(() => {
    const itemAt = ({ pageId, itemId }: DrawingPlace) => {
      const item = store.book()?.pages.find((page) => page.id === pageId)?.items.find((one) => one.id === itemId);
      return item?.kind === "drawing" ? item : null;
    };
    const fresh = () => (next.current ??= crypto.randomUUID());
    /** The drawing of this page the next stroke joins; none where it begins one. */
    const target = (pageId: string): Drawing | null => {
      const itemId = open.current.get(pageId);
      const item = itemId ? itemAt({ pageId, itemId }) : null;
      return item && !nearlyFull(item) ? item : null;
    };
    return {
      target,
      /** The id of the drawing the next stroke of this page is kept in. */
      idFor: (pageId: string) => target(pageId)?.id ?? fresh(),
      /**
       * Puts the lines of one going down of the hand into the book, one step to take back:
       * false where the page can hold no more.
       */
      commit(pageId: string, strokes: Stroke[]) {
        const page = store.book()?.pages.find((one) => one.id === pageId);
        if (!page || !strokes.length) return true;
        if (strokes[0].tool === "eraser") {
          const command = rubbedOut(page, strokes);
          const done = !command || store.apply(command);
          setFull(!done);
          return done;
        }
        const id = fresh();
        const made = drawnOn(page, open.current.get(pageId), strokes, () => id);
        if (!store.apply(made.command)) {
          setFull(true);
          return false;
        }
        setFull(false);
        if (made.id === id) next.current = null;
        open.current.set(pageId, made.id);
        last.current = { pageId, itemId: made.id };
        return true;
      },
      /** What is being drawn is over: the next stroke begins another drawing. */
      end() {
        open.current.clear();
        setFull(false);
      },
      /** Takes the drawing up again. */
      resume(pageId: string, itemId: string) {
        open.current.clear();
        open.current.set(pageId, itemId);
        last.current = { pageId, itemId };
      },
      /** The drawing last drawn in, if it is still there. */
      made: () => (last.current && itemAt(last.current) ? last.current : null),
      /** Nothing has been drawn since Draw was taken up. */
      begin() {
        open.current.clear();
        last.current = null;
        stylus.current = false;
        setFull(false);
      },
    };
  }, [store]);

  return {
    ...ends,
    stylus,
    settings,
    full,
    /** The width of the tool in use. */
    width: widthOf(settings),
    start: () => strokeStart(settings),
    pick: (tool: DrawTool) => change((now) => ({ ...now, tool })),
    setWidth: (width: number) => change((now) => withWidth(now, now.tool, width)),
    setColour: (colour: Colour | Metal) => change((now) => withColour(now, colour)),
  };
}

export type Draw = ReturnType<typeof useDraw>;
