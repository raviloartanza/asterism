"use client";

/**
 * What is selected or being written, across the open pages. While a text box is being
 * written it is a draft here; the book changes once, when writing ends.
 */
import { useMemo, useRef, useState } from "react";
import type { Command } from "@/book/commands";
import { newTextBox, textHeight, TEXT_DEFAULTS } from "@/book/new";
import { PAGE_HEIGHT, PAGE_WIDTH, type Book, type Paper, type TextBox } from "@/book/types";
import { longestThatFits } from "./fit";
import { grownFromTop, moved, resized, ruledUnder, tilted, withinBottom, type Point } from "./geometry";
import { measureLines } from "./measure-lines";
import { keptFrom, shownOn } from "./shown";
import { loadTypeface } from "./typefaces";

export type Selection = {
  pageId: string;
  itemId: string;
  /** The box being written; null when it is only selected. */
  draft: TextBox | null;
  fresh: boolean;
  /** Where the caret goes after text that did not fit was left out. */
  caret: number | null;
};

export type Editing = ReturnType<typeof useEditing>;

/** What writing needs of the open book: to read it, and to change it by a command. */
type Changes = { book(): Book | null; apply(command: Command): unknown };

/** One step of a text box, by a key or a button: no dragging needed. */
export type Step = "left" | "right" | "up" | "down" | "narrower" | "wider" | "tilt-left" | "tilt-right";

/** A step's size: page units, and degrees for a tilt. `fine` moves by one unit. */
const MOVE = 8;
const WIDEN = 24;
const TILT = 3;

/** Room a new box leaves to the page's edges, and the narrowest one a tap starts. */
const EDGE = 72;
const NARROWEST_NEW = 360;

/** The box with its lines as the browser breaks them now, grown downward to hold them. */
function laidOut(box: TextBox, text: string): TextBox {
  const lines = measureLines(text, box);
  return grownFromTop({ ...box, text, lines }, textHeight({ ...box, lines }));
}

/** Within the page as its paper shows it, and within what a book may hold (src/book/schema.ts). */
const holds = (box: TextBox, paper: Paper) =>
  withinBottom(shownOn(box, paper, true)) &&
  box.text.length <= 5000 &&
  box.lines.length <= 200 &&
  box.lines.every((line) => line.length <= 500);

export function useEditing(store: Changes) {
  const [selection, setSelection] = useState<Selection | null>(null);
  // Handlers ask for the latest selection, also twice in one event (blur, then click).
  const latest = useRef(selection);

  const actions = useMemo(() => {
    const set = (next: Selection | null) => {
      latest.current = next;
      setSelection(next);
    };
    const boxOf = (pageId: string, itemId: string) =>
      store
        .book()
        ?.pages.find((page) => page.id === pageId)
        ?.items.find((item) => item.id === itemId);
    const paperOf = (pageId: string): Paper => store.book()!.pages.find((page) => page.id === pageId)!.paper;
    /** A box as writing takes it up: kept where its paper shows it. */
    const asWritten = (pageId: string, box: TextBox) => keptFrom(shownOn(box, paperOf(pageId)), box);
    const only = (pageId: string, itemId: string): Selection => ({
      pageId,
      itemId,
      draft: null,
      fresh: false,
      caret: null,
    });

    /** Breaks the lines again once the typeface is there, should it have been late. */
    const settle = async (pageId: string, itemId: string, draft: TextBox) => {
      await loadTypeface(draft);
      const now = boxOf(pageId, itemId);
      if (!now) return;
      const again = laidOut(now, now.text);
      if (again.lines.join("\n") !== now.lines.join("\n")) store.apply({ type: "change-item", pageId, item: again });
    };

    /** The command that ends the writing with `box`; null where it would change nothing. */
    const ending = ({ pageId, itemId, fresh }: Selection, box: TextBox | null): Command | null => {
      if (!box) return fresh ? null : { type: "remove-item", pageId, itemId };
      if (fresh) return { type: "add-item", pageId, item: box };
      const before = boxOf(pageId, itemId);
      // Taking writing up where its paper shows it is no change to it.
      const same = before && [before, asWritten(pageId, before)].some((as) => JSON.stringify(box) === JSON.stringify(as));
      return same ? null : { type: "change-item", pageId, item: box };
    };

    const trimmed = (draft: TextBox) => draft.text.replace(/\s+$/, "");

    /** What ending the writing now would change: saved as it is typed, while the book stays. */
    const pending = (): Command | null => {
      const now = latest.current;
      if (!now?.draft) return null;
      const text = trimmed(now.draft);
      const box = !text ? null : text === now.draft.text ? now.draft : laidOut(now.draft, text);
      return ending(now, box);
    };

    /** Puts what was written into the book. With `keep`, the box stays selected. */
    const finish = (keep = false) => {
      const now = latest.current;
      if (!now) return;
      const { pageId, itemId, draft } = now;
      if (draft) {
        const text = trimmed(draft);
        const box = text ? laidOut(draft, text) : null;
        const command = ending(now, box);
        if (command) store.apply(command);
        if (box) void settle(pageId, itemId, box);
      }
      set(keep && boxOf(pageId, itemId) ? only(pageId, itemId) : null);
    };

    /** The box at another width, or as it was if its text would pass the page's bottom. */
    const reflowed = (box: TextBox, width: number): TextBox => {
      const lines = measureLines(box.text, resized(box, width, box.height));
      const next = resized({ ...box, lines }, width, textHeight({ ...box, lines }));
      return next.width < box.width && !withinBottom(next) ? box : next;
    };

    /** A move, a tilt, or a new width of a box that is in the book, given as it is shown. */
    const change = (pageId: string, shown: TextBox) => {
      const before = boxOf(pageId, shown.id);
      if (!before) return;
      const item = keptFrom(shown, before);
      store.apply({ type: "change-item", pageId, item });
      const now = latest.current;
      if (now?.draft && now.itemId === item.id) set({ ...now, draft: item });
    };

    const startWriting = (pageId: string, draft: TextBox, fresh: boolean) => {
      void loadTypeface(draft);
      set({ pageId, itemId: draft.id, draft, fresh, caret: null });
    };

    return {
      current: () => latest.current,
      finish,
      pending,

      /** Starts a text box whose first line is where the page was tapped. */
      write(pageId: string, at: Point) {
        finish();
        const line = TEXT_DEFAULTS.size * TEXT_DEFAULTS.lineSpacing;
        const left = Math.min(Math.max(at.x, EDGE / 2), PAGE_WIDTH - EDGE / 2 - NARROWEST_NEW);
        const top = Math.min(Math.max(at.y - line / 2, EDGE / 2), PAGE_HEIGHT - EDGE / 2 - line);
        const width = PAGE_WIDTH - EDGE - left;
        const draft = newTextBox({
          id: crypto.randomUUID(),
          x: left + width / 2,
          y: top + line / 2,
          width,
          text: "",
          lines: [""],
        });
        startWriting(pageId, asWritten(pageId, draft), true);
      },

      edit(pageId: string, itemId: string) {
        const now = latest.current;
        if (now?.itemId === itemId && now.draft) return;
        finish();
        const box = boxOf(pageId, itemId);
        if (box) startWriting(pageId, asWritten(pageId, box), false);
      },

      select(pageId: string, itemId: string) {
        if (latest.current?.itemId === itemId) return;
        finish();
        set(only(pageId, itemId));
      },

      /** Text from the field. `composing` is an input method still putting a letter together. */
      type(value: string, composing = false) {
        const now = latest.current;
        if (!now?.draft) return;
        const draft = now.draft;
        const taken = composing
          ? { text: value, caret: null }
          : longestThatFits(draft.text, value, (text) => holds(laidOut(draft, text), paperOf(now.pageId)));
        set({
          ...now,
          draft: laidOut(draft, taken.text),
          caret: taken.text === value ? null : taken.caret,
        });
      },

      change,
      reflowed,

      arrange(pageId: string, itemId: string, step: Step, fine = false) {
        const own = boxOf(pageId, itemId);
        if (!own) return;
        const box = shownOn(own, paperOf(pageId));
        const by = fine ? 1 : MOVE;
        // On lines, up and down go a line at a time: anything less would settle back.
        const down = ruledUnder(own, paperOf(pageId)) ? box.size * box.lineSpacing : by;
        const steps: Record<Step, () => TextBox> = {
          left: () => moved(box, -by, 0),
          right: () => moved(box, by, 0),
          up: () => moved(box, 0, -down),
          down: () => moved(box, 0, down),
          narrower: () => reflowed(box, box.width - WIDEN),
          wider: () => reflowed(box, box.width + WIDEN),
          "tilt-left": () => tilted(box, box.tilt - TILT),
          "tilt-right": () => tilted(box, box.tilt + TILT),
        };
        change(pageId, steps[step]());
      },

      remove(pageId: string, itemId: string) {
        store.apply({ type: "remove-item", pageId, itemId });
        set(null);
      },
    };
  }, [store]);

  return { selection, ...actions };
}
