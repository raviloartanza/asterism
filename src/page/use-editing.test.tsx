// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { READY_STYLES } from "@/book/styles";
import { PAGE_WIDTH, type TextBox } from "@/book/types";
import { createBookStore } from "@/store/book-store";
import { LAST_RULE } from "./rules";
import { shownOn } from "./shown";
import { useEditing } from "./use-editing";

// A typeface that is slow to arrive: until it does, the words measure narrower.
const font = vi.hoisted(() => {
  const state = { there: false, arrive: () => {} };
  const waiting = new Promise<boolean>((resolve) => (state.arrive = () => resolve((state.there = true))));
  return { state, waiting };
});
/** Set by a test that says itself when a typeface arrives. */
const faces = vi.hoisted(() => ({ load: null as null | ((box: { typeface: string }) => Promise<boolean>) }));
vi.mock("./typefaces", () => ({
  fontOf: () => "44px serif",
  loadTypeface: (box: { typeface: string }) => faces.load?.(box) ?? font.waiting,
}));
// Every letter is 20 units wide, and words wrap where the next would pass the width. `late`
// makes a word a line, as letters wider than their stand-in do.
const measuring = vi.hoisted(() => ({ late: false }));
vi.mock("./measure-lines", () => ({
  layOut: (text: string, box: { width: number }) => {
    const lines = text.split("\n").flatMap((paragraph) => {
      if (measuring.late) return font.state.there ? paragraph.split(" ") : [paragraph];
      const made = [""];
      for (const word of paragraph.split(" ")) {
        const longer = made.at(-1) ? `${made.at(-1)} ${word}` : word;
        if (longer.length * 20 <= box.width || !made.at(-1)) made[made.length - 1] = longer;
        else made.push(word);
      }
      return made;
    });
    return { lines, widest: Math.max(0, ...lines.map((line) => line.length * 20)) };
  },
  measureLines: (text: string) => text.split("\n"),
}));

afterEach(cleanup);

describe("text written before its typeface is there", () => {
  it("is broken into lines again once the typeface arrives", async () => {
    let next = 0;
    const store = createBookStore();
    store.open(newBook({ title: "", now: 1, makeId: () => `id${next++}` }));
    const pageId = store.book()!.pages[0].id;
    const { result } = renderHook(() => useEditing(store));

    measuring.late = true;
    onTestFinished(() => void (measuring.late = false));
    act(() => result.current.write(pageId, { x: 100, y: 100 }));
    act(() => result.current.type("two words"));
    act(() => result.current.finish());
    const stored = () => store.book()!.pages[0].items[0] as TextBox;
    expect(stored().lines).toEqual(["two words"]);
    const short = stored().height;

    await act(async () => font.state.arrive());
    expect(stored().lines).toEqual(["two", "words"]);
    expect(stored().height).toBeGreaterThan(short);
  });
});

describe("what writing would change if it ended now", () => {
  const open = () => {
    let next = 0;
    const store = createBookStore();
    store.open(newBook({ title: "", now: 1, makeId: () => `id${next++}` }));
    const pageId = store.book()!.pages[0].id;
    const { result } = renderHook(() => useEditing(store));
    return { store, pageId, editing: () => result.current };
  };

  it("is nothing while nothing is written, or nothing differs", () => {
    const { editing, pageId } = open();
    expect(editing().pending()).toBeNull();
    act(() => editing().write(pageId, { x: 100, y: 100 }));
    expect(editing().pending()).toBeNull();
    act(() => editing().type("words"));
    act(() => editing().finish());
    const itemId = editing().current()?.itemId;
    expect(itemId).toBeUndefined();
  });

  it("is the command that ends it, while the book stays as it was", () => {
    const { store, editing, pageId } = open();
    act(() => editing().write(pageId, { x: 100, y: 100 }));
    act(() => editing().type("half a line "));
    expect(editing().pending()).toMatchObject({ type: "add-item", pageId, item: { text: "half a line" } });
    expect(store.book()!.pages[0].items).toEqual([]);

    act(() => editing().finish());
    const [box] = store.book()!.pages[0].items;
    act(() => editing().edit(pageId, box.id));
    expect(editing().pending()).toBeNull();
    act(() => editing().type("half a line more"));
    expect(editing().pending()).toMatchObject({ type: "change-item", item: { id: box.id, text: "half a line more" } });
    act(() => editing().type("  "));
    expect(editing().pending()).toEqual({ type: "remove-item", pageId, itemId: box.id });
  });
});

describe("a box and its words (DESIGN.md, Typography)", () => {
  const open = (...boxes: TextBox[]) => {
    let next = 0;
    const store = createBookStore();
    const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
    book.pages[0].items.push(...boxes);
    store.open(book);
    const pageId = book.pages[0].id;
    const { result } = renderHook(() => useEditing(store));
    const editing = () => result.current;
    const draft = () => editing().current()!.draft!;
    const type = (text: string) => act(() => editing().type(text));
    return { store, pageId, editing, draft, type };
  };
  const left = (box: TextBox) => box.x - box.width / 2;
  const right = (box: TextBox) => box.x + box.width / 2;

  it("is as wide as its words where a click began it, from the point that was clicked", () => {
    const { editing, pageId, draft, type } = open();
    act(() => editing().write(pageId, { x: 100, y: 100 }));
    expect(draft()).toMatchObject({ follows: true, width: 44 });
    expect(left(draft())).toBe(100);
    type("Sea air");
    expect(draft().width).toBe(141);
    expect(left(draft())).toBe(100);
    type("Sea");
    expect(draft().width).toBe(61);
    expect(left(draft())).toBe(100);
  });

  it("widens up to the margin of the page, and wraps from there on", () => {
    const { editing, pageId, draft, type } = open();
    act(() => editing().write(pageId, { x: 100, y: 100 }));
    type("the tide went out past the last of the boats and left them lying");
    expect(draft().lines.length).toBeGreaterThan(1);
    expect(right(draft())).toBeLessThanOrEqual(PAGE_WIDTH - 72);
    expect(left(draft())).toBe(100);
  });

  it("leaves a phrase's room to the margin where the click was close to it", () => {
    const { editing, pageId, draft, type } = open();
    act(() => editing().write(pageId, { x: 1000, y: 100 }));
    expect(left(draft())).toBe(PAGE_WIDTH - 72 - 240);
    type("Sea air at noon");
    expect(draft().lines).toEqual(["Sea air at", "noon"]);
  });

  const following = (given: Partial<TextBox>) =>
    newTextBox({ id: "t", x: 540, y: 300, width: 61, text: "Sea", lines: ["Sea"], follows: true, ...given });

  it.each([
    ["left", left],
    ["centre", (box: TextBox) => box.x],
    ["right", right],
  ] as const)("holds its %s where its words are set there", (align, held) => {
    const { editing, pageId, draft, type } = open(following({ align }));
    act(() => editing().edit(pageId, "t"));
    const was = held(draft());
    type("Sea air at noon");
    expect(held(draft())).toBeCloseTo(was);
    expect(draft().width).toBe(301);
  });

  it("holds that point on the tilted box itself", () => {
    const { editing, pageId, draft, type } = open(following({ tilt: 90 }));
    act(() => editing().edit(pageId, "t"));
    // Turned a quarter, its left is at the top.
    const top = draft().y - draft().width / 2;
    type("Sea air at noon");
    expect(draft().y - draft().width / 2).toBeCloseTo(top);
  });

  it("keeps the width it was dragged to", () => {
    const { editing, pageId, draft, type } = open();
    act(() => editing().write(pageId, { x: 100, y: 100 }, false, 500));
    type("Sea");
    expect(draft()).toMatchObject({ follows: false, width: 500 });
  });

  it.each(["narrower", "wider"] as const)("keeps the width a step %s gave it", (step) => {
    const { store, editing, pageId } = open(following({ width: 300 }));
    act(() => editing().arrange(pageId, "t", step));
    expect(store.book()!.pages[0].items[0]).toMatchObject({ follows: false, width: step === "wider" ? 308 : 292 });
  });

  it("follows its words still at another size", () => {
    const { store, editing, pageId } = open(following({}));
    act(() => editing().resize(pageId, "t", 8));
    expect(store.book()!.pages[0].items[0]).toMatchObject({ follows: true, size: 52, width: 61 });
  });
});

describe("another typeface for a box", () => {
  /** A book with one box, and each typeface asked for waiting until it is let through. */
  const open = (given: Partial<TextBox> = {}) => {
    let next = 0;
    const store = createBookStore();
    const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
    book.pages[0].items.push(
      newTextBox({ id: "t", x: 540, y: 300, width: 400, text: "Sea", lines: ["Sea"], ...given }),
    );
    store.open(book);
    const pageId = book.pages[0].id;
    const asked = new Map<string, (there: boolean) => void>();
    faces.load = ({ typeface }) =>
      typeface === (given.typeface ?? "caveat")
        ? Promise.resolve(true)
        : new Promise((resolve) => asked.set(typeface, resolve));
    onTestFinished(() => void (faces.load = null));
    const { result } = renderHook(() => useEditing(store));
    const box = () => store.book()!.pages[0].items[0] as TextBox;
    const arrive = (typeface: string, there = true) => act(async () => asked.get(typeface)!(there));
    return { store, pageId, editing: () => result.current, box, arrive };
  };

  it("lets the old one stand until the new one is there, in one step to take back", async () => {
    const { store, pageId, editing, box, arrive } = open();
    let done!: Promise<boolean>;
    act(() => void (done = editing().wear(pageId, "t", { typeface: "lora" })));
    expect(box().typeface).toBe("caveat");
    await arrive("lora");
    expect(box().typeface).toBe("lora");
    expect(await done).toBe(true);
    act(() => void store.undo());
    expect(box().typeface).toBe("caveat");
  });

  it("keeps the old one where the new one cannot be had, and says so", async () => {
    const { pageId, editing, box, arrive } = open();
    let done!: Promise<boolean>;
    act(() => void (done = editing().wear(pageId, "t", { typeface: "lora" })));
    await arrive("lora", false);
    expect(await done).toBe(false);
    expect(box().typeface).toBe("caveat");
  });

  it("takes the one asked for last, whichever arrives last", async () => {
    const { pageId, editing, box, arrive } = open();
    act(() => void editing().wear(pageId, "t", { typeface: "lora" }));
    act(() => void editing().wear(pageId, "t", { typeface: "rock-salt" }));
    await arrive("rock-salt");
    await arrive("lora");
    expect(box().typeface).toBe("rock-salt");
  });

  it("gives it a face the typeface has", async () => {
    const { pageId, editing, box, arrive } = open({ typeface: "courier-prime", weight: 700, italic: true });
    act(() => void editing().wear(pageId, "t", { typeface: "rock-salt" }));
    await arrive("rock-salt");
    expect(box()).toMatchObject({ weight: 400, italic: false });
  });

  it.each([
    ["cinzel", 400, 700],
    ["kalam", 300, 700],
    ["kalam", 700, 400],
    ["caveat", 600, 400],
  ] as const)("thickens and thins %s from %i to %i", (typeface, weight, to) => {
    const { pageId, editing, box } = open({ typeface, weight });
    act(() => editing().bold(pageId, "t"));
    expect(box().weight).toBe(to);
  });
});

describe("a ready style (DESIGN.md, Ready Styles)", () => {
  it("is put on in one step, once its typeface is there", async () => {
    let next = 0;
    const store = createBookStore();
    const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
    book.pages[0].items.push(newTextBox({ id: "t", x: 540, y: 300, width: 400, text: "Sea", lines: ["Sea"] }));
    store.open(book);
    const pageId = book.pages[0].id;
    let arrive!: (there: boolean) => void;
    faces.load = () => new Promise((resolve) => (arrive = resolve));
    onTestFinished(() => void (faces.load = null));
    const { result } = renderHook(() => useEditing(store));
    const box = () => store.book()!.pages[0].items[0] as TextBox;
    const [gold] = READY_STYLES;

    act(() => void result.current.wear(pageId, "t", gold.look));
    expect(box().size).toBe(44);
    await act(async () => arrive(true));
    expect(box()).toMatchObject({ typeface: "cinzel", size: 84, weight: 600, finish: "gold", letterSpacing: 0.04, lineSpacing: 1.1 });
    act(() => void store.undo());
    expect(box()).toMatchObject({ typeface: "caveat", size: 44, finish: "ink" });
  });
});

describe("a new box (PRD FR-12)", () => {
  const begin = () => {
    let next = 0;
    const store = createBookStore();
    const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
    book.pages[0].items.push(newTextBox({ id: "t", x: 540, y: 300, width: 400, text: "Sea", lines: ["Sea"] }));
    store.open(book);
    const { result } = renderHook(() => useEditing(store));
    const first = () => store.book()!.pages[0].items[0] as TextBox;
    return { pageId: book.pages[0].id, editing: () => result.current, first };
  };
  afterEach(() => localStorage.clear());

  it("begins in the look last used in this visit", async () => {
    const { pageId, editing } = begin();
    await act(async () => void (await editing().wear(pageId, "t", READY_STYLES[0].look)));
    act(() => void editing().look(pageId, "t", { align: "centre" }));
    act(() => editing().write(pageId, { x: 540, y: 900 }));
    expect(editing().selection!.draft).toMatchObject({ ...READY_STYLES[0].look, align: "centre", follows: true });
    expect(editing().recent()).toEqual(["cinzel"]);
  });

  it("is slanted only where its typeface has an italic", () => {
    const { pageId, editing, first } = begin();
    act(() => editing().italic(pageId, "t"));
    expect(first()).toMatchObject({ typeface: "caveat", italic: false });
  });
});

describe("the last line of lined paper (DESIGN.md, Typography)", () => {
  const lined = () => {
    let next = 0;
    const store = createBookStore();
    const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
    const [first] = book.pages;
    first.paper = { kind: "lined", tone: "white" };
    store.open(book);
    const { result } = renderHook(() => useEditing(store));
    return { store, pageId: first.id, editing: () => result.current, box: () => store.book()!.pages[0].items[0] as TextBox };
  };
  afterEach(() => localStorage.clear());

  /** Where the last line's rule is, as the box is shown. */
  const lastRule = (box: TextBox) => {
    const shown = shownOn(box, { kind: "lined", tone: "white" });
    const pace = shown.size * shown.lineSpacing;
    return shown.y - shown.height / 2 + shown.height - pace;
  };

  it("has no writing under it: what does not fit is offered to the next page", () => {
    const { pageId, editing, box } = lined();
    act(() => editing().write(pageId, { x: 300, y: 1430 }));
    act(() => editing().type("one"));
    act(() => editing().type("one\ntwo"));
    expect(editing().selection).toMatchObject({ overflow: "\ntwo" });
    act(() => editing().finish());
    expect(box().text).toBe("one");
    expect(lastRule(box())).toBeLessThan(LAST_RULE);
  });

  it("puts a copy of what stands on the last line above it, not over it", () => {
    const { pageId, editing, box, store } = lined();
    act(() => editing().write(pageId, { x: 300, y: 1430 }));
    act(() => editing().type("one"));
    act(() => editing().finish(true));
    act(() => editing().duplicate(pageId, box().id));
    const copy = store.book()!.pages[0].items[1] as TextBox;
    expect(lastRule(copy)).toBeLessThan(lastRule(box()));
  });

  it("moves writing that grows up by whole lines, until its last stands on the last", () => {
    const { pageId, editing, box } = lined();
    act(() => editing().write(pageId, { x: 300, y: 1430 }));
    act(() => editing().type("one"));
    act(() => editing().finish(true));
    const before = lastRule(box());
    act(() => editing().resize(pageId, box().id, 16));
    expect(box().size).toBe(60);
    expect(lastRule(box())).toBeLessThanOrEqual(before);
  });
});
