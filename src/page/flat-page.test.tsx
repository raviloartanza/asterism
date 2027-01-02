// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { drawingOf } from "@/book/drawing";
import { newBook, newTextBox } from "@/book/new";
import { newPhoto } from "@/book/photo";
import type { Item, Photo, TextBox } from "@/book/types";
import { createBookStore, type BookStore } from "@/store/book-store";
import { Cropper } from "./cropper";
import { FlatPage } from "./flat-page";
import { useEditing } from "./use-editing";

// next/font is a step of the build; here a family name is enough.
/** Whether a typeface can be had, as a test says. */
const loading = vi.hoisted(() => ({ there: true as boolean }));
// No picture is decoded here; its size is what the crop asks for.
vi.mock("./photos", async (original) => ({ ...(await original<typeof import("./photos")>()), naturalSize: async () => ({ width: 2048, height: 1536 }) }));
vi.mock("./typefaces", () => ({
  fontOf: (box: { size: number; weight: number }) => `${box.weight} ${box.size}px serif`,
  loadTypeface: async () => loading.there,
}));

function Harness({ store, tool = false }: { store: BookStore; tool?: boolean }) {
  const book = useSyncExternalStore(store.subscribe, store.book);
  const editing = useEditing(store);
  return (
    <FlatPage
      page={book!.pages[0]}
      number={1}
      rect={{ x: 0, y: 0, width: 540, height: 720 }}
      pixels={{ width: 540, height: 720 }}
      spine="left"
      editing={editing}
      tool={tool}
      Cropper={Cropper}
    />
  );
}

function open(...boxes: Item[]) {
  return openWith(false, ...boxes);
}

/** The same page, with the Write tool in use or not. */
function openWith(tool: boolean, ...boxes: Item[]) {
  let next = 0;
  const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
  book.pages[0].items.push(...boxes);
  const store = createBookStore();
  store.open(book);
  render(<Harness store={store} tool={tool} />);
  return store;
}

const items = (store: BookStore) => store.book()!.pages[0].items as TextBox[];
const box = (id: string, x: number, y: number, text = id) =>
  newTextBox({ id, x, y, width: 400, text, lines: [text] });
const page = () => screen.getByRole("group", { name: /^Page 1/ });
const field = () => screen.getByRole("textbox") as HTMLTextAreaElement;
const key = (element: Element, name: string, more: object = {}) =>
  act(() => void fireEvent.keyDown(element, { key: name, ...more }));

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("writing on a page", () => {
  const click = (x = 100, y = 200) => act(() => void fireEvent.click(page(), { clientX: x, clientY: y }));
  const twice = (x = 100, y = 200) => {
    click(x, y);
    click(x, y);
  };

  it("starts a text box by a double click or tap on an empty place, and keeps it when writing ends", () => {
    const store = open();
    twice();
    expect(document.activeElement).toBe(field());
    act(() => void fireEvent.change(field(), { target: { value: "Dear diary,\nhello" } }));
    expect(items(store)).toHaveLength(0);
    act(() => field().blur());
    expect(items(store)).toHaveLength(1);
    expect(items(store)[0]).toMatchObject({
      kind: "text",
      text: "Dear diary,\nhello",
      lines: ["Dear diary,", "hello"],
      typeface: "caveat",
      size: 44,
    });
    // The tap at (100, 200) on a page shown at half size: 200 and 400 units.
    const written = items(store)[0];
    expect(written.x - written.width / 2).toBeCloseTo(200);
    expect(written.y - written.height / 2).toBeCloseTo(400 - (44 * 1.25) / 2);
  });

  it("only lets go of what is selected by a single click, and writes nothing", () => {
    open(box("a", 540, 300));
    act(() => screen.getByRole("group", { name: "a" }).focus());
    click();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.querySelector("[data-grip]")).toBeNull();
    // Two clicks far apart are two clicks.
    click(400, 600);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("starts one by a single click while Write is in use", () => {
    openWith(true);
    click();
    expect(document.activeElement).toBe(field());
  });

  it("gives a box the width that was dragged out while Write is in use", () => {
    const store = openWith(true);
    act(() => {
      fireEvent.pointerDown(page(), { pointerId: 1, button: 0, isPrimary: true, clientX: 100, clientY: 200 });
      fireEvent.pointerMove(page(), { pointerId: 1, clientX: 300, clientY: 204 });
      fireEvent.pointerUp(page(), { pointerId: 1, clientX: 300, clientY: 204 });
      fireEvent.click(page(), { clientX: 300, clientY: 204 });
    });
    act(() => void fireEvent.change(field(), { target: { value: "wide" } }));
    act(() => field().blur());
    // From 100 to 300 on a page at half size: 400 units from 200.
    expect(items(store)[0].width).toBe(400);
    expect(items(store)[0].x - items(store)[0].width / 2).toBeCloseTo(200);
  });

  it("starts one from the keyboard too", () => {
    open();
    page().focus();
    key(page(), "Enter");
    expect(document.activeElement).toBe(field());
  });

  it("leaves nothing behind when nothing was written", () => {
    const store = open();
    twice();
    act(() => field().blur());
    expect(items(store)).toHaveLength(0);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("removes a box whose text was taken away", () => {
    const store = open(box("a", 540, 300));
    screen.getByRole("group", { name: "a" }).focus();
    key(screen.getByRole("group", { name: "a" }), "Enter");
    act(() => void fireEvent.change(field(), { target: { value: "  " } }));
    act(() => field().blur());
    expect(items(store)).toHaveLength(0);
  });

  // Chromium sets words typed into a field a hair wider than the page measures them. A box that
  // follows its words is as wide as that measure: without room to spare its last word goes under.
  // A box of a set width keeps its own, so that its lines break where the drawing's do.
  it("spares a field room on the side its words grow to, only where the box follows them", () => {
    const boxes = (["left", "centre", "right", "set"] as const).map((name, at) => ({
      ...box(name, 540, 300 + 150 * at),
      follows: name !== "set",
      align: name === "set" ? ("left" as const) : name,
    }));
    open(...boxes);
    const spare = boxes.map(({ text }) => {
      const group = screen.getByRole("group", { name: text });
      group.focus();
      key(group, "Enter");
      const sides = [field().style.paddingLeft, field().style.paddingRight];
      key(field(), "Escape");
      return sides;
    });
    // Round the words, the field's own room: the type's size, here 44 px.
    expect(spare).toEqual([
      ["44px", "33px"],
      ["38.5px", "38.5px"],
      ["33px", "44px"],
      ["44px", "44px"],
    ]);
  });

  it("changes the text of a box that is there, in one step to undo", () => {
    const store = open(box("a", 540, 300, "first"));
    screen.getByRole("group", { name: "first" }).focus();
    key(screen.getByRole("group", { name: "first" }), "Enter");
    act(() => void fireEvent.change(field(), { target: { value: "firs" } }));
    act(() => void fireEvent.change(field(), { target: { value: "firsthand" } }));
    key(field(), "Escape");
    expect(items(store)[0].text).toBe("firsthand");
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "firsthand" }));
    act(() => store.undo());
    expect(items(store)[0].text).toBe("first");
  });
});

describe("a text box by keyboard (DESIGN.md, Accessibility)", () => {
  const chosen = () => screen.getByRole("group", { name: "a" });
  const start = () => {
    const store = open(box("a", 540, 300));
    act(() => chosen().focus());
    return store;
  };

  it("moves by 8 units with the arrows, by 1 with Alt", () => {
    const store = start();
    key(chosen(), "ArrowRight");
    key(chosen(), "ArrowDown", { altKey: true });
    expect(items(store)[0]).toMatchObject({ x: 548, y: 301 });
  });

  it("tilts with [ and ]", () => {
    const store = start();
    key(chosen(), "]");
    key(chosen(), "]");
    expect(items(store)[0].tilt).toBe(2);
    key(chosen(), "[");
    expect(items(store)[0].tilt).toBe(1);
  });

  it("is removed with Delete, and the page takes the focus", () => {
    const store = start();
    key(chosen(), "Delete");
    expect(items(store)).toHaveLength(0);
    expect(document.activeElement).toBe(page());
  });

  it("lets go with Escape", () => {
    start();
    key(chosen(), "Escape");
    expect(document.activeElement).toBe(page());
    expect(document.querySelector("[data-grip]")).toBeNull();
  });

  it("is reached with Tab in reading order, whatever lies on top", () => {
    open(box("below", 540, 900), box("above", 540, 200), box("beside", 900, 200));
    const names = screen.getAllByRole("group").slice(1).map((element) => element.getAttribute("aria-label"));
    expect(names).toEqual(["above", "beside", "below"]);
    expect((screen.getByRole("group", { name: "below" }) as HTMLElement).style.zIndex).toBe("2");
    expect((screen.getByRole("group", { name: "above" }) as HTMLElement).style.zIndex).toBe("4");
  });
});

/** A page of lined, black paper, with what is given on it. */
function openRuled(...boxes: TextBox[]) {
  let next = 0;
  const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
  book.pages[0] = { ...book.pages[0], paper: { kind: "lined", tone: "black" }, items: boxes };
  const store = createBookStore();
  store.open(book);
  render(<Harness store={store} />);
  return store;
}

const onALine = (element: HTMLElement) => {
  const top = parseFloat(element.style.top);
  // Without a canvas the usual shape of a font stands in: its baseline lies 0.8 of the size down.
  const baseline = top + Math.floor((55 - 44) / 2) + 44 * 0.8;
  const lines = (baseline + 6 - 180) / 55;
  return Math.abs(lines - Math.round(lines)) < 1e-6;
};

describe("writing on lined and black paper", () => {
  it("is white, and stands on the lines while it is typed and at rest", () => {
    openRuled();
    fireEvent.click(page(), { clientX: 100, clientY: 200 });
    fireEvent.click(page(), { clientX: 100, clientY: 200 });
    const element = field();
    expect(element.style.color).toBe("white");
    expect(element.style.lineHeight).toBe("55px");
    expect(onALine(element.closest<HTMLElement>("[data-item]")!)).toBe(true);
    fireEvent.change(element, { target: { value: "Low water" } });
    fireEvent.keyDown(element, { key: "Escape" });
    const rest = screen.getByRole("group", { name: "Low water" });
    expect(onALine(rest)).toBe(true);
    expect(rest.querySelector("g")!.getAttribute("fill")).toBe("white");
  });

  it("moves a line at a time up and down, and is kept with its own spacing and ink", () => {
    const store = openRuled(box("tide", 540, 402));
    const shown = () => parseFloat(screen.getByRole("group", { name: "tide" }).style.top);
    const first = shown();
    act(() => screen.getByRole("group", { name: "tide" }).focus());
    key(screen.getByRole("group", { name: "tide" }), "ArrowDown");
    expect(shown() - first).toBeCloseTo(55, 6);
    key(screen.getByRole("group", { name: "tide" }), "ArrowUp", { altKey: true });
    expect(shown()).toBeCloseTo(first, 6);
    expect(items(store)[0]).toMatchObject({ lineSpacing: 1.25, colour: "paper-ink", height: 55 });
  });
});

describe("the selection frame and its handles (DESIGN.md, Selection frame)", () => {
  const grip = (name: string) => document.querySelector<HTMLElement>(`[data-grip="${name}"]`)!;
  const one = () => items(store!)[0];
  let store: BookStore | undefined;
  /** A box 400 units wide about (540, 300), on a page shown at half size, selected. */
  const select = () => {
    store = open(box("a", 540, 300));
    act(() => screen.getByRole("group", { name: "a" }).focus());
    return one();
  };
  const finger = { pointerType: "touch", button: 0 };
  const drag = (element: Element, from: [number, number], to: [number, number]) =>
    act(() => {
      fireEvent.pointerDown(element, { pointerId: 1, button: 0, isPrimary: true, clientX: from[0], clientY: from[1] });
      fireEvent.pointerMove(element, { pointerId: 1, clientX: to[0], clientY: to[1] });
      fireEvent.pointerUp(element, { pointerId: 1, clientX: to[0], clientY: to[1] });
    });

  // The bars sit on the frame's edge and reach 3 px inward of it: the frame of writing is that
  // much wider, so that no bar lies on a letter.
  it("stands wider than writing by the reach of the bars at its sides", () => {
    select();
    const across = Number(/scale\(([\d.]+) /.exec(document.querySelector(".grip-gold")!.getAttribute("transform")!)![1]);
    // 400 units at half size, 3 px clear of it on each side, and 3 px more for the bars.
    expect(across).toBeCloseTo(200 + 6 + 6);
  });

  it("has four corners, a handle at each side for the width, and a round one above to tilt", () => {
    select();
    expect([...document.querySelectorAll("[data-grip]")].map((each) => each.getAttribute("data-grip"))).toEqual([
      "nw",
      "ne",
      "se",
      "sw",
      "west",
      "east",
      "tilt",
    ]);
  });

  it("sizes the letters by a corner, the corner across standing still, in one step", () => {
    const was = select();
    // Out along the diagonal by a tenth of it.
    drag(grip("se"), [370, 178], [370 + 20, 178 + was.height / 20]);
    expect(one().size).toBeGreaterThan(44);
    expect(one().x - one().width / 2).toBeCloseTo(was.x - was.width / 2);
    expect(one().y - one().height / 2).toBeCloseTo(was.y - was.height / 2);
    act(() => store!.undo());
    expect(one()).toEqual(was);
  });

  it("widens by the handle at a side", () => {
    const was = select();
    drag(grip("east"), [370, 150], [320, 150]);
    expect(one().width).toBeCloseTo(was.width - 100);
    expect(one().x - one().width / 2).toBeCloseTo(was.x - was.width / 2);
  });

  it("tilts by the round handle", () => {
    select();
    // Over the box's middle at (270, 150), then out to the right of it.
    drag(grip("tilt"), [270, 130], [400, 150]);
    expect(one().tilt).toBe(90);
  });

  it("moves by the item itself, which follows while it is dragged", () => {
    const was = select();
    const item = screen.getByRole("group", { name: "a" });
    act(() => {
      fireEvent.pointerDown(item, { pointerId: 1, button: 0, isPrimary: true, clientX: 270, clientY: 150 });
      fireEvent.pointerMove(item, { pointerId: 1, clientX: 300, clientY: 190 });
    });
    expect(item.style.transform).toBe("translate(60px, 80px) rotate(0deg) scale(1)");
    expect(page().getAttribute("data-gesture")).toBe("move");
    act(() => void fireEvent.pointerUp(item, { pointerId: 1 }));
    expect(page().hasAttribute("data-gesture")).toBe(false);
    expect([one().x, one().y]).toEqual([was.x + 60, was.y + 80]);
  });

  it("is sized and tilted by two fingers", () => {
    select();
    const item = screen.getByRole("group", { name: "a" });
    act(() => {
      fireEvent.pointerDown(item, { ...finger, pointerId: 1, isPrimary: true, clientX: 220, clientY: 150 });
      fireEvent.pointerDown(page(), { ...finger, pointerId: 2, isPrimary: false, clientX: 320, clientY: 150 });
      fireEvent.pointerMove(page(), { ...finger, pointerId: 2, clientX: 420, clientY: 150 });
      fireEvent.pointerUp(page(), { ...finger, pointerId: 2 });
      fireEvent.pointerUp(item, { ...finger, pointerId: 1 });
    });
    expect([one().size, one().tilt]).toEqual([88, 0]);
  });

  it("changes its size by + and -, by 1 with Alt", () => {
    select();
    const item = () => screen.getByRole("group", { name: "a" });
    key(item(), "+");
    expect(one().size).toBe(52);
    key(item(), "-", { altKey: true });
    expect(one().size).toBe(51);
  });
});

describe("guide lines while an item is dragged (DESIGN.md, Effects: Guide line)", () => {
  const line = (axis: "x" | "y") => document.querySelector<HTMLElement>(`[data-guide="${axis}"]`)!;
  const item = () => screen.getByRole("group", { name: "a" });
  /** Takes the box by its middle, at (250, 200) px, and moves it by so much. */
  const take = (dx: number, dy: number, more: object = {}) => {
    act(() => item().focus());
    act(() => {
      fireEvent.pointerDown(item(), { pointerId: 1, button: 0, isPrimary: true, clientX: 250, clientY: 200 });
      fireEvent.pointerMove(item(), { pointerId: 1, clientX: 250 + dx, clientY: 200 + dy, ...more });
    });
  };
  const let_ = () => act(() => void fireEvent.pointerUp(item(), { pointerId: 1 }));

  it("holds the box at the page's middle and says so, until it is let go", () => {
    const store = open(box("a", 500, 400));
    // 36 units of the way to the middle of the page, 4 short of it.
    take(18, 0);
    expect(line("x").hasAttribute("data-on")).toBe(true);
    expect(line("x").style.transform).toBe("translateX(270px)");
    expect(line("y").hasAttribute("data-on")).toBe(false);
    let_();
    expect(items(store)[0].x).toBe(540);
    expect(line("x").hasAttribute("data-on")).toBe(false);
  });

  it("is set aside by Alt", () => {
    const store = open(box("a", 500, 400));
    take(18, 0, { altKey: true });
    expect(line("x").hasAttribute("data-on")).toBe(false);
    let_();
    expect(items(store)[0].x).toBe(536);
  });
});

describe("words whose typeface is not there yet (DESIGN.md, Typography)", () => {
  /** The browser's faces, of which none has arrived. */
  const faces = () => {
    const there = Object.assign(new EventTarget(), { check: (): boolean => false, load: async () => [] });
    Object.defineProperty(document, "fonts", { value: there, configurable: true });
    onTestFinished(() => void Reflect.deleteProperty(document, "fonts"));
    return there;
  };
  const words = () => document.querySelector("[data-item] svg")!;

  it("are not shown in another, and appear once it has arrived", async () => {
    const browser = faces();
    open(box("a", 540, 300));
    expect(words().getAttribute("visibility")).toBe("hidden");
    browser.check = () => true;
    await act(async () => void browser.dispatchEvent(new Event("loadingdone")));
    expect(words().getAttribute("visibility")).toBeNull();
  });

  it("are shown in the stand-in where the typeface cannot be had at all", async () => {
    faces();
    loading.there = false;
    onTestFinished(() => void (loading.there = true));
    await act(async () => void open(box("b", 540, 300)));
    expect(words().getAttribute("visibility")).toBeNull();
  });
});

describe("writing in foil (DESIGN.md, Foil)", () => {
  it("is shown as a picture, not as letters, and typed with letters that are clear", () => {
    const store = open(newTextBox({ id: "g", x: 540, y: 300, width: 400, text: "Sea", lines: ["Sea"], finish: "gold" }));
    const item = () => document.querySelector<HTMLElement>('[data-item="g"]')!;
    expect(item().querySelector("canvas.page-foil")).not.toBeNull();
    expect(item().querySelector("text")).toBeNull();
    act(() => void fireEvent.click(item()));
    key(item(), "Enter");
    expect(field().style.color).toBe("transparent");
    expect(field().style.caretColor).not.toBe("transparent");
    expect(item().querySelector("canvas.page-foil")).not.toBeNull();
    expect(items(store)).toHaveLength(1);
  });
});

describe("bold, italic, and underline by their usual keys", () => {
  afterEach(() => localStorage.clear());

  it("act on the whole box while it is written, and on one that is selected", () => {
    const store = open(newTextBox({ id: "k", x: 540, y: 300, width: 400, text: "Sea", lines: ["Sea"], typeface: "lora" }));
    const item = () => document.querySelector<HTMLElement>('[data-item="k"]')!;
    act(() => void fireEvent.click(item()));
    key(item(), "b", { ctrlKey: true });
    key(item(), "u", { metaKey: true });
    expect(items(store)[0]).toMatchObject({ weight: 700, underline: true });
    key(item(), "Enter");
    key(field(), "i", { ctrlKey: true });
    key(field(), "B", { ctrlKey: true });
    key(field(), "Escape");
    expect(items(store)[0]).toMatchObject({ italic: true, weight: 400, underline: true, text: "Sea" });
  });
});

describe("two taps on a photo (DESIGN.md, Photos and Mounts, Cropping)", () => {
  const photo = () => screen.getByRole("group", { name: "Photo" });
  const tap = () =>
    act(async () => {
      fireEvent.pointerDown(photo(), { button: 0, pointerId: 1 });
      fireEvent.pointerUp(photo(), { button: 0, pointerId: 1 });
      fireEvent.click(photo());
    });
  const cropping = () => screen.queryByRole("group", { name: /^Crop\./ });
  const start = () => openWith(false, newPhoto({ id: "p", photo: "f", natural: { width: 2048, height: 1536 }, x: 540, y: 720, mount: "border", seed: 1 }));

  it("crop it", async () => {
    start();
    await tap();
    await tap();
    expect(cropping()).not.toBeNull();
  });

  // Let go of, or removed and brought back, it is a first tap again.
  it("are not one where it was let go of in between", async () => {
    start();
    await tap();
    key(photo(), "Escape");
    await tap();
    expect(cropping()).toBeNull();
  });

  it("leave two fingers to the crop: they enlarge the picture, and the photo under it stays", async () => {
    const store = start();
    await tap();
    await tap();
    const was = items(store)[0];
    const wide = () => parseFloat(cropping()!.querySelector<HTMLElement>(".crop-shown")!.style.width);
    const before = wide();
    // jsdom knows no finger but the events made here.
    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
    const finger = (type: "pointerDown" | "pointerMove" | "pointerUp", pointerId: number, clientX: number) =>
      act(() => void fireEvent[type](cropping()!, { pointerId, pointerType: "touch", isPrimary: pointerId === 7, button: 0, clientX, clientY: 360 }));
    finger("pointerDown", 7, 250);
    finger("pointerDown", 8, 290);
    finger("pointerMove", 7, 230);
    finger("pointerMove", 8, 310);
    finger("pointerUp", 7, 230);
    finger("pointerUp", 8, 310);
    // One finger lifted after the other is no press beside the photo: the crop goes on.
    expect(wide()).toBeCloseTo(before * 2);
    expect(items(store)[0]).toEqual(was);
    // And "Done" keeps what the fingers did.
    key(cropping()!, "Enter");
    const now = items(store)[0] as unknown as Photo;
    expect(now.crop.width).toBeCloseTo((was as unknown as Photo).crop.width / 2);
  });

  it("do not end the crop when a second finger lands beside the picture", async () => {
    start();
    await tap();
    await tap();
    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
    const scrim = document.querySelector("[data-crop-scrim]")!;
    act(() => void fireEvent.pointerDown(cropping()!, { pointerId: 7, pointerType: "touch", button: 0, clientX: 250, clientY: 360 }));
    act(() => void fireEvent.pointerDown(scrim, { pointerId: 8, pointerType: "touch", button: 0, clientX: 20, clientY: 20 }));
    expect(cropping()).not.toBeNull();
    act(() => void fireEvent.pointerMove(cropping()!, { pointerId: 7, pointerType: "touch", clientX: 280, clientY: 360 }));
    act(() => void fireEvent.pointerUp(cropping()!, { pointerId: 7, pointerType: "touch", clientX: 280, clientY: 360 }));
    // With no finger on the picture, the press beside it is "Done" as ever.
    act(() => void fireEvent.pointerDown(document.querySelector("[data-crop-scrim]")!, { pointerId: 9, pointerType: "touch", button: 0 }));
    expect(cropping()).toBeNull();
  });
});

describe("a drawing on a page", () => {
  const drawing = (description = "") => ({
    ...drawingOf("d", [
      { tool: "pen" as const, width: 8, colour: "black" as const, finish: "ink" as const, points: [1000, 1000, 50, 3000, 1000, 50] },
      { tool: "marker" as const, width: 40, colour: "ochre" as const, points: [1000, 2000, 3000, 2000] },
    ]),
    description,
  });
  const shape = (name = "Drawing") => screen.getByRole("group", { name });

  it("is an item of its own, named by what it shows", () => {
    open(drawing());
    expect(shape().dataset.item).toBe("d");
    expect(shape().getAttribute("aria-roledescription")).toBe("drawing");
    cleanup();
    open(drawing("A map of the harbour"));
    expect(shape("Drawing: A map of the harbour")).toBeTruthy();
  });

  it("has a sheet for the marker beside it and one for the rest in it", () => {
    open(drawing());
    const under = document.querySelector<HTMLElement>('[data-under="d"]')!;
    expect(under.querySelector('canvas[data-sheet="marker"]')).toBeTruthy();
    expect(under.hasAttribute("data-soaks")).toBe(true);
    expect(under.nextElementSibling).toBe(shape());
    expect(shape().querySelector('canvas[data-sheet="ink"]')).toBeTruthy();
    // The sheet under it darkens the paper only if the paper is in the same layer.
    expect(under.parentElement!.firstElementChild!.tagName).toBe("CANVAS");
  });

  it("is taken on its lines alone", () => {
    open(drawing());
    expect(shape().hasAttribute("data-drawing")).toBe(true);
    const paths = [...shape().querySelectorAll("svg.drawing-hit path")];
    expect(paths.length).toBeGreaterThan(0);
    // A thin line is pressed as one of 24 units across.
    expect(Math.min(...paths.map((path) => Number(path.getAttribute("stroke-width"))))).toBeGreaterThanOrEqual(24);
  });
});
