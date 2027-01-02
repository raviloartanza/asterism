"use client";

/**
 * What is selected or being written, across the open pages. While a text box is being
 * written it is a draft here; the book changes once, when writing ends.
 */
import { useMemo, useRef, useState } from "react";
import type { Command } from "@/book/commands";
import { recoloured, refinished, rewidened, shareWithin } from "@/book/drawing";
import { newTextBox, textHeight, TEXT_DEFAULTS } from "@/book/new";
import { newPhoto, replaced, type Measure, ratioOf, shaped, type Shape } from "@/book/photo";
import { landedSticker, pieceOf } from "@/book/sticker";
import { HANDWRITING, styleOf, type StyleId, type StyleLook } from "@/book/styles";
import { nearestFace } from "@/book/typefaces";
import { CUTOUT_NAME, DESCRIPTION, PAGE_HEIGHT, PAGE_WIDTH, SIZE, type Book, type Colour, type Cutout, type Drawing, type Finish, type Item, type Look, type Mount, type Paper, type Photo, type Sticker, type TextBox } from "@/book/types";
import { longestThatFits } from "./fit";
import { ACROSS, bounds, keptOnPage, MIN_WIDTH, moved, resized, ruledUnder, sizedFromTop, tilted, withinBottom, type Point } from "./geometry";
import { sized } from "./handles";
import { keptWithin, movedWithin, outerOf } from "./item-box";
import { layOut, measureLines } from "./measure-lines";
import { RULES } from "./rules";
import { keptFrom, passesLastLine, shownOn, stands } from "./shown";
import { loadTypeface } from "./typefaces";
import { visitOf } from "./visit";

export type Selection = {
  pageId: string;
  itemId: string;
  /** The box being written; null when it is only selected. */
  draft: TextBox | null;
  fresh: boolean;
  /** Where the caret goes after text that did not fit was left out. */
  caret: number | null;
  /** What did not fit at the bottom of the page: it can be carried on to the next. */
  overflow: string | null;
  /** The field takes the keyboard as it appears: writing begun from outside the page. */
  take?: boolean;
  /** The photo as it is being cropped, the size of its picture, and the frame's shape; the
      book changes at Done. */
  crop?: { item: Photo; natural: Measure; shape: Shape };
};

/** A kept photo, as much of it as putting it on a page needs. */
export type Pictured = { id: string } & Measure;
/** Several photos dropped at once lie this far from one another, across and down. */
const FAN = 32;

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export type Editing = ReturnType<typeof useEditing>;

/** What writing needs of the open book: to read it, and to change it by a command. */
type Changes = { book(): Book | null; apply(command: Command, hold?: object): unknown };

/** One step of a text box, by a key or a button: no dragging needed. */
export type Step = "left" | "right" | "up" | "down" | "narrower" | "wider" | "tilt-left" | "tilt-right";

/** A step: 8 page units, 1 when fine; for a tilt 1 degree, 5 while the step is held. */
const MOVE = 8;
const TILT = { once: 1, held: 5 };
/** How a step is taken: finely, as one of a button or key held down, and as part of which hold. */
export type How = { fine?: boolean; held?: boolean; hold?: object };

/** Room a box leaves to the page's edges, and the least a box that follows its words wraps at. */
const EDGE = 72;
const LEAST_ROOM = 240;
/** Between a copy and its original, in page units. */
const APART = 16;

/** Where a box begins when the page was not tapped: under what is there, or near its top. */
export function nextPlace(page: { items: readonly { y: number; height: number }[] }): Point {
  const lowest = Math.max(0, ...page.items.map((item) => item.y + item.height / 2));
  return { x: 144, y: lowest ? lowest + 56 : 200 };
}

const percent = (of: number, whole: number) => `${Math.round((100 * of) / whole)}%`;

/** What a step did, from the item as it was kept and as it is shown now. */
function saying(step: Step, before: Item, now: Item) {
  if (step.startsWith("tilt")) return `Tilt ${now.tilt}°`;
  if (step === "narrower" || step === "wider") return `Width ${percent(now.width, PAGE_WIDTH)} of the page`;
  if (now.x === before.x && now.y === before.y) return "At the edge of the page";
  return `Moved: ${percent(now.x, PAGE_WIDTH)} across, ${percent(now.y, PAGE_HEIGHT)} down`;
}

/** How a box's writing looks, without its words and its place. */
const lookOf = ({ typeface, size, weight, italic, underline, colour, finish, align, letterSpacing, lineSpacing }: Look): Look => ({
  typeface,
  size,
  weight,
  italic,
  underline,
  colour,
  finish,
  align,
  letterSpacing,
  lineSpacing,
});

/** Of a text cut off inside a word, the word goes on with what follows it. */
function cutAtWord(kept: string, rest: string) {
  const word = /\S+$/.exec(kept);
  if (!word || word.index === 0 || !/^\S/.test(rest)) return { kept, rest };
  return { kept: kept.slice(0, word.index), rest: word[0] + rest };
}

/** How wide a box that follows its words may grow before they wrap: to the margin of the page. */
function roomFor({ x, width, align }: TextBox) {
  const room = {
    left: PAGE_WIDTH - EDGE - (x - width / 2),
    centre: 2 * Math.min(x - EDGE, PAGE_WIDTH - EDGE - x),
    right: x + width / 2 - EDGE,
  }[align];
  return Math.max(room, width, LEAST_ROOM);
}

/**
 * The box with its lines as the browser breaks them now, grown downward to hold them, and, if
 * it follows its words, as wide as they are, held where their alignment holds them.
 */
function laidOut(box: TextBox, text: string): TextBox {
  const room = box.follows ? roomFor(box) : box.width;
  const { lines, widest } = layOut(text, { ...box, width: room });
  // Where the browser lays nothing out (a test) the box keeps its width.
  const width = box.follows && widest !== undefined ? Math.min(room, Math.max(box.size, Math.ceil(widest) + 1)) : box.width;
  const next = sizedFromTop({ ...box, text, lines }, width, textHeight({ ...box, lines }), ACROSS[box.align]);
  // Moved against an edge of the page, it grows away from it.
  return box.follows ? { ...next, x: keptOnPage(next).x } : next;
}

/** Within the page as its paper shows it, and within what a book may hold (src/book/schema.ts). */
const holds = (box: TextBox, paper: Paper) =>
  stands(box, paper) &&
  box.text.length <= 5000 &&
  box.lines.length <= 200 &&
  box.lines.every((line) => line.length <= 500);

export function useEditing(store: Changes) {
  const [selection, setSelection] = useState<Selection | null>(null);
  // Handlers ask for the latest selection, also twice in one event (blur, then click).
  const latest = useRef(selection);
  /** What the last key or button did to a box, for a screen reader: its size is said by the bar. */
  const [said, setSaid] = useState("");

  const actions = useMemo(() => {
    /** How often a typeface has been asked for. */
    let latestFace = 0;
    const visit = visitOf(store);
    const set = (next: Selection | null) => {
      if (next?.itemId !== latest.current?.itemId) setSaid("");
      latest.current = next;
      setSelection(next);
    };
    const boxOf = (pageId: string, itemId: string) =>
      store
        .book()
        ?.pages.find((page) => page.id === pageId)
        ?.items.find((item) => item.id === itemId);
    const paperOf = (pageId: string): Paper => store.book()!.pages.find((page) => page.id === pageId)!.paper;
    const textOf = (pageId: string, itemId: string) => {
      const item = boxOf(pageId, itemId);
      return item?.kind === "text" ? item : undefined;
    };
    const photoOf = (pageId: string, itemId: string) => {
      const item = boxOf(pageId, itemId);
      return item?.kind === "photo" ? item : undefined;
    };
    const drawingAt = (pageId: string, itemId: string) => {
      const item = boxOf(pageId, itemId);
      return item?.kind === "drawing" ? item : undefined;
    };
    /** The drawing as `made` has it, set back on its page should it now pass an edge. */
    const redraw = (pageId: string, itemId: string, made: (drawing: Drawing) => Drawing, hold?: object) => {
      const own = drawingAt(pageId, itemId);
      if (own) store.apply({ type: "change-item", pageId, item: keptWithin(made(own)) }, hold);
    };
    /** A photo, a sticker, or a drawing: what is sized by its width. */
    const pictureOf = (pageId: string, itemId: string) => {
      const item = boxOf(pageId, itemId);
      return item && item.kind !== "text" ? item : undefined;
    };
    const cutoutOf = (id: string) => store.book()?.cutouts.find((cutout) => cutout.id === id);
    /** A box as writing takes it up: kept where its paper shows it. */
    const asWritten = (pageId: string, box: TextBox) => keptFrom(shownOn(box, paperOf(pageId)), box);
    const only = (pageId: string, itemId: string): Selection => ({
      pageId,
      itemId,
      draft: null,
      fresh: false,
      caret: null,
      overflow: null,
    });

    /** Breaks the lines again once the typeface is there, should it have been late. */
    const settle = async (pageId: string, itemId: string, draft: TextBox) => {
      await loadTypeface(draft);
      const now = textOf(pageId, itemId);
      if (!now) return;
      const again = laidOut(now, now.text);
      if (again.width !== now.width || again.lines.join("\n") !== now.lines.join("\n")) {
        store.apply({ type: "change-item", pageId, item: again });
      }
    };

    /** The command that ends the writing with `box`; null where it would change nothing. */
    const ending = ({ pageId, itemId, fresh }: Selection, box: TextBox | null): Command | null => {
      if (!box) return fresh ? null : { type: "remove-item", pageId, itemId };
      if (fresh) return { type: "add-item", pageId, item: box };
      const before = textOf(pageId, itemId);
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

    /** Puts what was written or cropped into the book. With `keep`, the item stays selected. */
    const finish = (keep = false) => {
      const now = latest.current;
      if (!now) return;
      const { pageId, itemId, draft, crop } = now;
      if (crop && JSON.stringify(crop.item) !== JSON.stringify(boxOf(pageId, itemId))) {
        // A picture pulled over the edge of its page is set back on it.
        store.apply({ type: "change-item", pageId, item: keptWithin(crop.item) });
      }
      if (draft) {
        const text = trimmed(draft);
        const box = text ? laidOut(draft, text) : null;
        const command = ending(now, box);
        if (command) store.apply(command);
        if (box) void settle(pageId, itemId, box);
      }
      set(keep && boxOf(pageId, itemId) ? only(pageId, itemId) : null);
    };

    /**
     * The box at another width, which it keeps from then on; as it was where that is no other
     * width, or its text would pass the page's bottom.
     */
    const reflowed = (box: TextBox, width: number): TextBox => {
      const lines = measureLines(box.text, resized(box, width, box.height));
      const next = resized({ ...box, lines, follows: false }, width, textHeight({ ...box, lines }));
      if (next.width === box.width) return box;
      return next.width < box.width && !withinBottom(next) ? box : next;
    };

    /** An item as it stands now: as it is being written, or as the book has it. */
    const standing = (pageId: string, itemId: string): Item | undefined => {
      const draft = latest.current?.draft;
      return draft?.id === itemId ? draft : boxOf(pageId, itemId);
    };

    /** The page's middle, or the first place aside from it that no item's middle is near. */
    const middleAside = (pageId: string): Point => {
      const items = store.book()?.pages.find((page) => page.id === pageId)?.items ?? [];
      let { x, y } = { x: PAGE_WIDTH / 2, y: PAGE_HEIGHT / 2 };
      while (y < PAGE_HEIGHT - EDGE && items.some((item) => Math.abs(item.x - x) < FAN && Math.abs(item.y - y) < FAN)) {
        x += FAN * 2;
        y += FAN * 2;
      }
      return { x, y };
    };

    /** What is being written takes the change with it; else the book does. */
    const put = (pageId: string, box: Item, hold?: object) => {
      const now = latest.current;
      if (now?.draft?.id === box.id) set({ ...now, draft: box as TextBox });
      else store.apply({ type: "change-item", pageId, item: box }, hold);
    };

    /**
     * Another look for a box, its first corner where it was, or further up where it would
     * pass the page's bottom. What the page cannot hold changes nothing.
     */
    const restyle = (pageId: string, itemId: string, patch: (box: TextBox) => Partial<Look>, hold?: object) => {
      const own = standing(pageId, itemId);
      if (own?.kind !== "text") return;
      const paper = paperOf(pageId);
      const box = asWritten(pageId, own);
      let next = laidOut({ ...box, ...patch(box) }, box.text);
      const over = bounds(shownOn(next, paper, true)).bottom - PAGE_HEIGHT;
      if (over > 0) next = moved(next, 0, -over);
      // On lines, up by whole lines until its last stands on the paper's last.
      while (passesLastLine(next, paper) && next.y - next.height / 2 > 0) next = moved(next, 0, -RULES.pitch);
      if (!holds(next, paper)) return;
      put(pageId, next, hold);
      visit.use(lookOf(next));
    };

    /** A move, a tilt, a new width or size of an item, given as it is shown. */
    const change = (pageId: string, shown: Item, hold?: object) => {
      const before = standing(pageId, shown.id);
      if (!before) return;
      if (shown.kind !== "text" || before.kind !== "text") return put(pageId, keptWithin(shown), hold);
      let item = keptFrom(shown, before);
      // Other letters break their lines anew, and stay on the page.
      const resized = item.size !== before.size;
      if (resized) item = moved(laidOut(item, item.text), 0, 0);
      if (!resized || holds(item, paperOf(pageId))) put(pageId, item, hold);
    };

    const startWriting = (pageId: string, draft: TextBox, fresh: boolean, more: Partial<Selection> = {}) => {
      set({ pageId, itemId: draft.id, draft, fresh, caret: null, overflow: null, ...more });
      // Typing may get ahead of the typeface: what the stand-in measured is measured anew.
      void loadTypeface(draft).then(() => {
        const now = latest.current;
        if (now?.draft?.id !== draft.id) return;
        const again = laidOut(now.draft, now.draft.text);
        if (again.width !== now.draft.width || again.lines.join("\n") !== now.draft.lines.join("\n")) set({ ...now, draft: again });
      });
    };

    /** As much of `value` in the box as the page holds, and what is left over. */
    const fitted = (pageId: string, draft: TextBox, value: string) =>
      longestThatFits(draft.text, value, (text) => holds(laidOut(draft, text), paperOf(pageId)));

    /**
     * Another look, once its typeface is there: till then the box is as it was, and no word
     * jumps. False where the typeface cannot be fetched.
     */
    const wear = async (pageId: string, itemId: string, look: Partial<Look>): Promise<boolean> => {
      const own = standing(pageId, itemId);
      if (own?.kind !== "text") return false;
      const asked = ++latestFace;
      const worn = (box: TextBox) => {
        const typeface = look.typeface ?? box.typeface;
        return { ...look, ...nearestFace(typeface, look.weight ?? box.weight, look.italic ?? box.italic) };
      };
      const there = await loadTypeface({ ...own, ...worn(own) });
      // Another has been asked for meanwhile: that one has the say.
      if (asked !== latestFace) return true;
      if (there) restyle(pageId, itemId, worn);
      return there;
    };

    /** What is written from now on takes a ready style; its alignment stays as it was. */
    const chooseStyle = (style: StyleLook) => {
      visit.use({ ...style, align: visit.look().align ?? TEXT_DEFAULTS.align });
      // Its typeface is on the way before anything is typed in it. False where it cannot be had.
      return loadTypeface(style);
    };

    /** The middle of a page, or under the writing that stands there. */
    const middleFree = (pageId: string, { size, lineSpacing }: StyleLook): Point => {
      const line = size * lineSpacing;
      const writing = (store.book()?.pages.find((page) => page.id === pageId)?.items ?? []).filter((item) => item.kind === "text");
      const x = PAGE_WIDTH / 2;
      let y = PAGE_HEIGHT / 2;
      for (;;) {
        const there = writing.find((box) => Math.abs(box.x - x) < box.width / 2 + size && Math.abs(box.y - y) < (box.height + line) / 2);
        if (!there) return { x, y };
        y = there.y + (there.height + line) / 2 + APART;
        // No room under it: on the middle after all.
        if (y + line / 2 > PAGE_HEIGHT - EDGE / 2) return { x, y: PAGE_HEIGHT / 2 };
      }
    };

    /**
     * Starts a text box whose first line is where the page was tapped. A click begins one
     * that follows its words, held at that point by their alignment; a drag, one of the
     * width that was dragged out.
     */
    const write = (pageId: string, at: Point, take = false, dragged?: number, as?: Look) => {
      finish();
      // In the look asked for, else the one last used, with a face its typeface has.
      const last = { ...TEXT_DEFAULTS, ...visit.look(), ...as };
      const look = lookOf({ ...last, ...nearestFace(last.typeface, last.weight, last.italic) });
      const { size, lineSpacing, align } = look;
      const line = size * lineSpacing;
      const top = Math.min(Math.max(at.y - line / 2, EDGE / 2), PAGE_HEIGHT - EDGE / 2 - line);
      const follows = dragged === undefined;
      // How much of the box lies before the point it is held at: of a dragged one, none.
      const across = follows ? ACROSS[align] : 0;
      const before = across * LEAST_ROOM;
      const after = follows ? (1 - across) * LEAST_ROOM + EDGE : MIN_WIDTH + EDGE / 2;
      const held = Math.min(Math.max(at.x, EDGE / 2 + before), PAGE_WIDTH - after);
      const width = follows ? size : Math.min(PAGE_WIDTH - EDGE / 2 - held, Math.max(MIN_WIDTH, dragged));
      const draft = newTextBox({
        ...look,
        id: crypto.randomUUID(),
        x: held + (0.5 - across) * width,
        y: top + line / 2,
        width,
        follows,
        text: "",
        lines: [""],
      });
      startWriting(pageId, asWritten(pageId, draft), true, { take });
    };

    return {
      current: () => latest.current,
      wear,
      finish,
      pending,

      write,

      /**
       * Starts a text box in a ready style, about a point of the page: where its piece was let
       * go, or else the page's middle, under the writing that stands there. Writing goes on in
       * that style from now on.
       */
      writeIn(pageId: string, style: StyleLook, at?: Point) {
        finish();
        const there = chooseStyle(style);
        write(pageId, at ?? middleFree(pageId, style), true, undefined, { ...style, align: "centre" });
        return there;
      },

      /** The style of a piece pressed for the next text. */
      chooseStyle,

      /** The ready style the next text will be in, where it is one of them. */
      nextStyle(): StyleId | null {
        const next = { ...TEXT_DEFAULTS, ...visit.look() };
        // A text that nothing has been chosen for starts in Handwriting (DESIGN.md, Typography).
        return styleOf(next) ?? (styleOf({ ...next, weight: HANDWRITING.weight }) === "handwriting" ? "handwriting" : null);
      },

      edit(pageId: string, itemId: string) {
        const now = latest.current;
        if (now?.itemId === itemId && now.draft) return;
        finish();
        const box = textOf(pageId, itemId);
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
        const taken = composing ? { text: value, caret: null, rest: "" } : fitted(now.pageId, draft, value);
        // What was refused before is still waiting while nothing else has changed.
        const waiting = taken.rest && taken.text === draft.text ? (now.overflow ?? "") : "";
        set({
          ...now,
          draft: laidOut(draft, taken.text),
          caret: taken.text === value ? null : taken.caret,
          overflow: waiting + taken.rest || null,
        });
      },

      /**
       * Carries what did not fit to the top of another page, in the same style, with the
       * caret after it.
       */
      carryOn(toPageId: string) {
        const now = latest.current;
        if (!now?.draft || now.overflow === null) return;
        const { kept, rest } = cutAtWord(now.draft.text, now.overflow);
        const from = now.draft;
        set({ ...now, draft: laidOut(from, kept), overflow: null });
        finish();
        const { follows, width, x } = from;
        const empty = newTextBox({ ...lookOf(from), follows, width, x, id: crypto.randomUUID(), y: 0, text: "", lines: [""] });
        const top = { ...empty, y: EDGE + empty.height / 2 };
        const taken = fitted(toPageId, top, rest.replace(/^\s+/, ""));
        const draft = asWritten(toPageId, laidOut(top, taken.text));
        startWriting(toPageId, draft, true, { take: true, overflow: taken.rest || null });
      },

      /** A copy of an item, a little down and across from it, above it, and selected. */
      duplicate(pageId: string, itemId: string) {
        finish();
        const page = store.book()?.pages.find((one) => one.id === pageId);
        const index = page?.items.findIndex((item) => item.id === itemId) ?? -1;
        if (!page || index < 0) return;
        const box = page.items[index];
        const shown = shownOn(box, page.paper);
        // Just under its original, so that the two read as two: by whole lines where it stands
        // on lines, above it where there is no room under it, and aslant of it where neither is.
        const pace = box.kind === "text" && shown.kind === "text" && ruledUnder(box, page.paper) ? shown.size * shown.lineSpacing : 0;
        const high = outerOf(shown).height;
        const step = pace ? pace * Math.ceil(high / pace) : high + APART;
        const fits = (down: number) => {
          const there = outerOf({ ...shown, y: shown.y + down });
          return (
            there.y - there.height / 2 >= 0 &&
            withinBottom(there) &&
            (box.kind !== "text" || !passesLastLine(keptFrom(movedWithin(shown, 0, down), box) as TextBox, page.paper))
          );
        };
        const [across, down] = fits(step) ? [0, step] : fits(-step) ? [0, -step] : [APART * 2, APART * 2];
        // Each print is torn and taped in its own way (DESIGN.md, Photos and Mounts).
        const other = shown.kind === "photo" ? { ...shown, id: crypto.randomUUID(), seed: newSeed() } : { ...shown, id: crypto.randomUUID() };
        const copy = keptFrom(movedWithin(other, across, down), box);
        store.apply({ type: "add-item", pageId, item: copy, index: index + 1 });
        set(only(pageId, copy.id));
      },

      /**
       * Puts kept photos on a page, where they were let go or in its middle, as one step to
       * take back, and selects the last.
       */
      addPhotos(pageId: string, pictures: readonly Pictured[], at: Point = { x: PAGE_WIDTH / 2, y: PAGE_HEIGHT / 2 }) {
        finish();
        const mount = visit.mount();
        const items = pictures.map((picture, index) => {
          const place = { x: at.x + FAN * index, y: at.y + FAN * index };
          return keptWithin(newPhoto({ id: crypto.randomUUID(), photo: picture.id, natural: picture, mount, seed: newSeed(), ...place }));
        });
        const commands: Command[] = items.map((item) => ({ type: "add-item", pageId, item }));
        const last = items.at(-1);
        if (!last || !store.apply(commands.length === 1 ? commands[0] : { type: "batch", commands })) return [];
        set(only(pageId, last.id));
        setSaid(items.length === 1 ? "Photo put on the page" : `${items.length} photos put on the page`);
        return items.map((item) => item.id);
      },

      /** The piece cut from a photo takes its place, with its subject where it was: one step. */
      cut(pageId: string, itemId: string, cutout: Cutout) {
        finish(true);
        const item = photoOf(pageId, itemId);
        if (!item) return;
        const sticker: Sticker = { id: item.id, kind: "sticker", cutout: cutout.id, ...pieceOf(item, cutout.line) };
        const commands: Command[] = [
          { type: "set-cutout", cutout },
          { type: "change-item", pageId, item: keptWithin(sticker) },
        ];
        if (!store.apply({ type: "batch", commands })) return;
        set(only(pageId, itemId));
        setSaid("Cut out, and kept in My stickers");
      },

      /**
       * A sticker from "My stickers", where it was let go, or by a press in the page's middle,
       * aside from what already lies there; its id.
       */
      addSticker(pageId: string, cutoutId: string, at?: Point) {
        finish();
        const cutout = cutoutOf(cutoutId);
        if (!cutout) return;
        const made = landedSticker({ id: crypto.randomUUID(), cutout: cutoutId, line: cutout.line, ...(at ?? middleAside(pageId)) });
        const item = keptWithin(made);
        if (!store.apply({ type: "add-item", pageId, item })) return;
        set(only(pageId, item.id));
        setSaid("Sticker put on the page");
        return item.id;
      },

      /** The name of a cut-out, as it is typed. */
      rename(cutoutId: string, name: string, hold?: object) {
        const cutout = cutoutOf(cutoutId);
        if (cutout) store.apply({ type: "set-cutout", cutout: { ...cutout, name: name.slice(0, CUTOUT_NAME) } }, hold);
      },

      /** Into "My stickers", or out of it: no page changes. */
      keep(cutoutId: string, kept: boolean) {
        const cutout = cutoutOf(cutoutId);
        if (cutout) store.apply({ type: "set-cutout", cutout: { ...cutout, kept } });
      },

      /** Another mount, which new photos take from now on. */
      mount(pageId: string, itemId: string, mount: Mount) {
        finish(true);
        const item = photoOf(pageId, itemId);
        if (!item) return;
        if (item.mount !== mount) store.apply({ type: "change-item", pageId, item: { ...item, mount } });
        visit.useMount(mount);
      },

      /** What the picture or the drawing shows, for someone who cannot see it. */
      describe(pageId: string, itemId: string, description: string, hold?: object) {
        const item = photoOf(pageId, itemId) ?? drawingAt(pageId, itemId);
        if (item) store.apply({ type: "change-item", pageId, item: { ...item, description: description.slice(0, DESCRIPTION) } }, hold);
      },

      /** A drawing's pen and marker lines in another colour. */
      recolour(pageId: string, itemId: string, colour: Colour, hold?: object) {
        redraw(pageId, itemId, (drawing) => recoloured(drawing, colour), hold);
      },

      /** A drawing's pen lines in foil, or in ink. */
      refinish(pageId: string, itemId: string, finish: Finish) {
        redraw(pageId, itemId, (drawing) => refinished(drawing, finish));
      },

      /** All a drawing's lines wider or narrower by one share; nothing where there is no way left. */
      weigh(pageId: string, itemId: string, share: number, hold?: object) {
        const own = drawingAt(pageId, itemId);
        const within = own && shareWithin(own, share);
        if (within && within !== 1) redraw(pageId, itemId, (drawing) => rewidened(drawing, within), hold);
      },

      /** Another picture in the same print. */
      replacePhoto(pageId: string, itemId: string, picture: Pictured) {
        finish(true);
        const item = photoOf(pageId, itemId);
        if (item) store.apply({ type: "change-item", pageId, item: replaced(item, picture.id, picture) });
      },

      startCrop(pageId: string, itemId: string, natural: Measure) {
        if (latest.current?.crop && latest.current.itemId === itemId) return;
        finish();
        const item = photoOf(pageId, itemId);
        if (item) {
          set({ ...only(pageId, itemId), crop: { item, natural: { width: natural.width, height: natural.height }, shape: "free" } });
        }
      },

      /** The crop as it now stands. */
      cropTo(item: Photo) {
        const now = latest.current;
        if (now?.crop && now.itemId === item.id) set({ ...now, crop: { ...now.crop, item } });
      },

      /** A shape for the frame, over about the same of the picture; free leaves it as it is. */
      shapeCrop(shape: Shape) {
        const now = latest.current;
        if (!now?.crop) return;
        const ratio = ratioOf(shape, now.crop.natural);
        const item = ratio ? shaped(now.crop.item, now.crop.natural, ratio) : now.crop.item;
        set({ ...now, crop: { ...now.crop, shape, item } });
      },

      cancelCrop() {
        const now = latest.current;
        if (now?.crop) set(only(now.pageId, now.itemId));
      },

      /** One place forward in the drawing order, or back. */
      order(pageId: string, itemId: string, by: 1 | -1) {
        finish(true);
        const items = store.book()?.pages.find((one) => one.id === pageId)?.items ?? [];
        const index = items.findIndex((item) => item.id === itemId);
        if (index >= 0) store.apply({ type: "order-item", pageId, itemId, to: index + by });
      },

      change,
      reflowed,

      /** Larger or smaller, by so many units: writing in its letters, a picture on its longer side. */
      resize(pageId: string, itemId: string, by: number, hold?: object) {
        const picture = pictureOf(pageId, itemId);
        if (picture) {
          const long = Math.max(picture.width, picture.height);
          return change(pageId, sized(picture, (long + by) / long, picture), hold);
        }
        restyle(pageId, itemId, (box) => ({ size: Math.min(SIZE.max, Math.max(SIZE.min, box.size + by)) }), hold);
      },

      look(pageId: string, itemId: string, patch: Partial<Look>, hold?: object) {
        restyle(pageId, itemId, () => patch, hold);
      },

      /** The typefaces last used, the latest first. */
      recent: () => visit.recent(),

      bold(pageId: string, itemId: string) {
        restyle(pageId, itemId, (box) => ({ weight: nearestFace(box.typeface, box.weight >= 600 ? 400 : 700, box.italic).weight }));
      },

      italic(pageId: string, itemId: string) {
        restyle(pageId, itemId, (box) => ({ italic: nearestFace(box.typeface, box.weight, !box.italic).italic }));
      },

      arrange(pageId: string, itemId: string, step: Step, { fine, held, hold }: How = {}) {
        const own = standing(pageId, itemId);
        if (!own) return;
        const box = shownOn(own, paperOf(pageId));
        const by = fine ? 1 : MOVE;
        const turn = held ? TILT.held : TILT.once;
        // On lines, up and down go a line at a time: anything less would settle back.
        const down = own.kind === "text" && box.kind === "text" && ruledUnder(own, paperOf(pageId)) ? box.size * box.lineSpacing : by;
        const steps: Record<Step, () => Item> = {
          left: () => movedWithin(box, -by, 0),
          right: () => movedWithin(box, by, 0),
          up: () => movedWithin(box, 0, -down),
          down: () => movedWithin(box, 0, down),
          narrower: () => (box.kind === "text" ? reflowed(box, box.width - by) : box),
          wider: () => (box.kind === "text" ? reflowed(box, box.width + by) : box),
          "tilt-left": () => tilted(box, box.tilt - turn),
          "tilt-right": () => tilted(box, box.tilt + turn),
        };
        change(pageId, steps[step](), hold);
        const now = standing(pageId, itemId);
        if (now) setSaid(saying(step, own, shownOn(now, paperOf(pageId))));
      },

      /** A size or a tilt given as a figure; a picture's size is its width in hundredths of the page. */
      set(pageId: string, itemId: string, { size, tilt }: { size?: number; tilt?: number }) {
        const picture = pictureOf(pageId, itemId);
        if (size !== undefined && picture) change(pageId, sized(picture, (size / 100) * PAGE_WIDTH / picture.width, picture));
        else if (size !== undefined) {
          const within = Math.min(SIZE.max, Math.max(SIZE.min, Math.round(size)));
          restyle(pageId, itemId, () => ({ size: within }));
        }
        const own = tilt === undefined ? undefined : standing(pageId, itemId);
        if (own) change(pageId, tilted(shownOn(own, paperOf(pageId)), tilt!));
      },

      remove(pageId: string, itemId: string) {
        store.apply({ type: "remove-item", pageId, itemId });
        set(null);
      },
    };
  }, [store]);

  return { selection, said, ...actions };
}
