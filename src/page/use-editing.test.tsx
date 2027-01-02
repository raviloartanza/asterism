// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { drawingOf } from "@/book/drawing";
import { newBook, newTextBox } from "@/book/new";
import { newPhoto } from "@/book/photo";
import { READY_STYLES } from "@/book/styles";
import { PAGE_WIDTH, type Drawing, type Photo, type Stroke, type TextBox } from "@/book/types";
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

  // A ready style is pressed and written in at once: its typeface may be on the way still.
  it("is broken into lines again while it is still being written", async () => {
    let next = 0;
    const store = createBookStore();
    store.open(newBook({ title: "", now: 1, makeId: () => `id${next++}` }));
    const pageId = store.book()!.pages[0].id;
    let arrive = () => {};
    faces.load = () => new Promise<boolean>((resolve) => (arrive = () => resolve(true)));
    font.state.there = false;
    measuring.late = true;
    onTestFinished(() => void ((faces.load = null), (measuring.late = false)));
    const { result } = renderHook(() => useEditing(store));

    act(() => result.current.write(pageId, { x: 100, y: 100 }));
    act(() => result.current.type("two words"));
    expect(result.current.selection!.draft!.lines).toEqual(["two words"]);

    font.state.there = true;
    await act(async () => arrive());
    expect(result.current.selection!.draft!.lines).toEqual(["two", "words"]);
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

describe("photos on a page (DESIGN.md, Photos and Mounts)", () => {
  const picture = (id: string, width = 2048, height = 1536) => ({ id, width, height });
  function setup() {
    let next = 0;
    const store = createBookStore();
    store.open(newBook({ title: "", now: 1, makeId: () => `id${next++}` }));
    const pageId = store.book()!.pages[0].id;
    const { result } = renderHook(() => useEditing(store));
    const items = () => store.book()!.pages[0].items as Photo[];
    const add = (photos = [picture("f")], at?: { x: number; y: number }) => act(() => void result.current.addPhotos(pageId, photos, at));
    return { store, pageId, result, items, add };
  }

  it("lands in the middle of the page at 560 units, in a white border, selected", () => {
    const { result, items, add, pageId } = setup();
    add();
    expect(items()).toMatchObject([{ kind: "photo", photo: "f", x: 540, y: 720, width: 560, height: 420, mount: "border", tilt: 0 }]);
    expect(result.current.selection).toMatchObject({ pageId, itemId: items()[0].id, draft: null });
  });

  it("lies where it was let go, several fanned by 32 units, as one step to take back", () => {
    const { store, items, add } = setup();
    add([picture("f"), picture("g")], { x: 400, y: 400 });
    expect(items().map(({ x, y }) => [x, y])).toEqual([
      [400, 400],
      [432, 432],
    ]);
    act(() => void store.undo());
    expect(items()).toEqual([]);
  });

  it("stays on the page, however near its edge it is let go", () => {
    const { items, add } = setup();
    add([picture("f")], { x: 4, y: 1439 });
    // By its outer edge: the white border is on the page too.
    expect(items()[0].x).toBeCloseTo(280 + 25.2);
    expect(items()[0].y).toBeCloseTo(1440 - 210 - 25.2);
  });

  it("is said to a screen reader as it is put there", () => {
    const { result, add } = setup();
    add();
    expect(result.current.said).toBe("Photo put on the page");
    add([picture("g"), picture("h")]);
    expect(result.current.said).toBe("2 photos put on the page");
  });

  it("takes the mount that was picked last", () => {
    const { result, items, add, pageId } = setup();
    add();
    act(() => result.current.mount(pageId, items()[0].id, "taped"));
    add([picture("g")]);
    expect(items().map((item) => item.mount)).toEqual(["taped", "taped"]);
  });

  it("moves, tilts, and changes size by keys, its shape kept", () => {
    const { result, items, add, pageId } = setup();
    add();
    const id = () => items()[0].id;
    act(() => result.current.arrange(pageId, id(), "right"));
    act(() => result.current.arrange(pageId, id(), "tilt-right"));
    expect(items()[0]).toMatchObject({ x: 548, tilt: 1 });
    act(() => result.current.resize(pageId, id(), 8));
    expect(items()[0]).toMatchObject({ width: 568, height: 426 });
    act(() => result.current.set(pageId, id(), { size: 50 }));
    expect(items()[0]).toMatchObject({ width: 540, height: 405 });
    // A photo has no lines to break: narrower and wider say nothing to it.
    act(() => result.current.arrange(pageId, id(), "wider"));
    expect(items()[0].width).toBe(540);
  });

  it("is copied with the same picture and another tear, just under itself", () => {
    const { result, items, add, pageId } = setup();
    add([picture("f", 300, 200)]);
    act(() => result.current.duplicate(pageId, items()[0].id));
    const [one, two] = items();
    expect(two).toMatchObject({ photo: "f", width: 300, height: 200, x: 540 });
    // Below its white border, 16 units clear.
    expect(two.y - one.y).toBeCloseTo(200 + 2 * 16 + 16);
    expect(two.seed).not.toBe(one.seed);
    expect(result.current.selection?.itemId).toBe(two.id);
  });

  it("takes another picture in its place, and a description", () => {
    const { result, items, add, pageId } = setup();
    add();
    const id = items()[0].id;
    act(() => result.current.describe(pageId, id, "A lake"));
    expect(items()[0].description).toBe("A lake");
    act(() => result.current.replacePhoto(pageId, id, picture("g", 900, 1800)));
    expect(items()[0]).toMatchObject({ photo: "g", width: 560, height: 420, description: "" });
  });

  it("is cropped as a draft, which one step takes into the book or nothing does", () => {
    const { store, result, items, add, pageId } = setup();
    add();
    const id = items()[0].id;
    const whole = items()[0].crop;
    act(() => result.current.startCrop(pageId, id, picture("f")));
    const draft = () => result.current.selection!.crop!.item;
    expect(draft()).toEqual(items()[0]);
    act(() => result.current.cropTo({ ...draft(), crop: { x: 0, y: 0, width: 1000, height: 750 } }));
    act(() => result.current.cropTo({ ...draft(), crop: { x: 10, y: 0, width: 1000, height: 750 } }));
    expect(items()[0].crop).toEqual(whole);
    act(() => result.current.finish(true));
    expect(items()[0].crop).toEqual({ x: 10, y: 0, width: 1000, height: 750 });
    expect(result.current.selection).toMatchObject({ itemId: id });
    expect(result.current.selection!.crop).toBeUndefined();
    act(() => void store.undo());
    expect(items()[0].crop).toEqual(whole);

    act(() => result.current.startCrop(pageId, id, picture("f")));
    act(() => result.current.cropTo({ ...draft(), crop: { x: 5, y: 5, width: 100, height: 75 } }));
    act(() => result.current.cancelCrop());
    expect(items()[0].crop).toEqual(whole);
    expect(result.current.selection!.crop).toBeUndefined();
  });

  it("gives the frame a shape as it is cropped, over about the same of the picture", () => {
    const { result, add, items, pageId } = setup();
    add();
    const id = items()[0].id;
    act(() => result.current.startCrop(pageId, id, picture("f")));
    expect(result.current.selection!.crop!.shape).toBe("free");
    act(() => result.current.shapeCrop("square"));
    const draft = result.current.selection!.crop!;
    expect(draft.shape).toBe("square");
    expect(draft.item.crop.width).toBe(draft.item.crop.height);
    // Free again leaves the frame as it is.
    act(() => result.current.shapeCrop("free"));
    expect(result.current.selection!.crop!.item).toEqual(draft.item);
  });
});

describe("a cut-out on a page", () => {
  const cutout = { id: "c", bookId: "id0", photo: "f", line: [[0, 0], [200, 0], [200, 200]] as [number, number][], name: "Cut-out 1", kept: true, added: 1 };

  const open = () => {
    let next = 0;
    const store = createBookStore();
    const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
    const photo = newPhoto({ id: "p", photo: "f", x: 500, y: 500, mount: "none", seed: 1, natural: { width: 800, height: 600 } });
    book.pages[0].items.push({ ...photo, width: 400, height: 300 });
    store.open(book);
    const { result } = renderHook(() => useEditing(store));
    return { store, result, pageId: book.pages[0].id, items: () => store.book()!.pages[0].items };
  };

  it("takes the photo's place, where its subject was, and one step brings the photo back", () => {
    const { store, result, pageId, items } = open();
    act(() => result.current.cut(pageId, "p", cutout));
    expect(items()).toEqual([{ id: "p", kind: "sticker", cutout: "c", x: 350, y: 400, width: 100, height: 100, tilt: 0 }]);
    expect(store.book()!.cutouts).toEqual([cutout]);
    expect(result.current.selection).toMatchObject({ pageId, itemId: "p" });
    act(() => void store.undo());
    expect(items()[0].kind).toBe("photo");
    expect(store.book()!.cutouts).toEqual([]);
  });

  it("is put on a page from My stickers, and selected", () => {
    const { result, pageId, items, store } = open();
    act(() => void store.apply({ type: "set-cutout", cutout }));
    let id: string | undefined;
    act(() => void (id = result.current.addSticker(pageId, "c")));
    expect(items()[1]).toMatchObject({ id, kind: "sticker", cutout: "c", x: 540, y: 720, width: 360, height: 360 });
    expect(result.current.selection).toMatchObject({ itemId: id });
    act(() => void (id = result.current.addSticker(pageId, "gone")));
    expect(id).toBeUndefined();
    expect(items()).toHaveLength(2);
  });

  it("never lies exactly on another when it is put by a press, so that it is seen to come", () => {
    const { result, pageId, items, store } = open();
    act(() => void store.apply({ type: "set-cutout", cutout }));
    for (let round = 0; round < 3; round++) act(() => void result.current.addSticker(pageId, "c"));
    const [, first, second, third] = items();
    expect([first, second, third].map((item) => [item.x, item.y])).toEqual([
      [540, 720],
      [604, 784],
      [668, 848],
    ]);
    // Where it is let go, it lies where it was let go.
    act(() => void result.current.addSticker(pageId, "c", { x: 540, y: 720 }));
    expect(items()[4]).toMatchObject({ x: 540, y: 720 });
  });

  it("is sized as a photo is, by a step and by a figure", () => {
    const { result, pageId, items } = open();
    act(() => result.current.cut(pageId, "p", cutout));
    act(() => result.current.resize(pageId, "p", 50));
    expect(items()[0]).toMatchObject({ width: 150, height: 150 });
    act(() => result.current.set(pageId, "p", { size: 50 }));
    expect(items()[0]).toMatchObject({ width: 540, height: 540 });
  });

  it("is renamed, and taken out of My stickers, with no page changed", () => {
    const { result, pageId, items, store } = open();
    act(() => result.current.cut(pageId, "p", cutout));
    const before = store.book()!.pages;
    const hold = {};
    act(() => result.current.rename("c", "Her", hold));
    act(() => result.current.rename("c", "Heron", hold));
    expect(store.book()!.cutouts[0].name).toBe("Heron");
    act(() => result.current.keep("c", false));
    expect(store.book()!.cutouts[0].kept).toBe(false);
    expect(store.book()!.pages).toBe(before);
    // The typing was one step.
    act(() => void store.undo());
    act(() => void store.undo());
    expect(store.book()!.cutouts[0].name).toBe("Cut-out 1");
    expect(items()).toHaveLength(1);
  });

  it("keeps a name to what a name may hold", () => {
    const { result, pageId, store } = open();
    act(() => result.current.cut(pageId, "p", cutout));
    act(() => result.current.rename("c", "x".repeat(200)));
    expect(store.book()!.cutouts[0].name).toHaveLength(60);
  });
});

describe("a drawing, set from the bar and the panel", () => {
  const pen: Stroke = { tool: "pen", width: 8, colour: "paper-ink", finish: "ink", points: [1000, 1000, 50, 3000, 1000, 50] };

  const open = () => {
    let next = 0;
    const store = createBookStore();
    const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
    book.pages[0].items.push(drawingOf("d", [pen]));
    store.open(book);
    const pageId = book.pages[0].id;
    const { result } = renderHook(() => useEditing(store));
    const drawing = () => store.book()!.pages[0].items[0] as Drawing;
    return { store, pageId, drawing, editing: () => result.current };
  };

  it("takes a colour and a finish for its pen lines", () => {
    const { pageId, drawing, editing } = open();
    act(() => editing().recolour(pageId, "d", "black"));
    expect(drawing().strokes[0]).toMatchObject({ colour: "black" });
    act(() => editing().refinish(pageId, "d", "gold"));
    expect(drawing().strokes[0]).toMatchObject({ finish: "gold" });
  });

  it("is made wider or narrower as one step for one hold, within what a line may be", () => {
    const { store, pageId, drawing, editing } = open();
    const hold = {};
    act(() => editing().weigh(pageId, "d", 1.25, hold));
    act(() => editing().weigh(pageId, "d", 1.25, hold));
    expect(drawing().strokes[0].width).toBeCloseTo(12.5);
    act(() => void store.undo());
    expect(drawing().strokes[0].width).toBe(8);
    for (let step = 0; step < 40; step++) act(() => editing().weigh(pageId, "d", 1.25));
    expect(drawing().strokes[0].width).toBeCloseTo(240);
  });

  it("is described, sized with its strokes, and copied", () => {
    const { store, pageId, drawing, editing } = open();
    act(() => editing().describe(pageId, "d", "A line"));
    expect(drawing().description).toBe("A line");
    const { width } = drawing();
    act(() => editing().set(pageId, "d", { size: 50 }));
    expect(drawing().width).toBeCloseTo(540);
    expect(drawing().width).toBeGreaterThan(width);
    // Its strokes lie as they were made: the box shows them larger.
    expect(drawing().strokes[0].points).toEqual(pen.points);
    act(() => editing().duplicate(pageId, "d"));
    expect(store.book()!.pages[0].items).toHaveLength(2);
  });
});
