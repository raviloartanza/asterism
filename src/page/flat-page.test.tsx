// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import type { TextBox } from "@/book/types";
import { createBookStore, type BookStore } from "@/store/book-store";
import { FlatPage } from "./flat-page";
import { useEditing } from "./use-editing";

// next/font is a step of the build; here a family name is enough.
vi.mock("./typefaces", () => ({
  fontOf: (box: { size: number; weight: number }) => `${box.weight} ${box.size}px serif`,
  loadTypeface: async () => true,
}));

function Harness({ store }: { store: BookStore }) {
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
    />
  );
}

function open(...boxes: TextBox[]) {
  let next = 0;
  const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
  book.pages[0].items.push(...boxes);
  const store = createBookStore();
  store.open(book);
  render(<Harness store={store} />);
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
  it("starts a text box where the page is tapped, and keeps it when writing ends", async () => {
    const store = open();
    act(() => void fireEvent.click(page(), { clientX: 100, clientY: 200 }));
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

  it("starts one from the keyboard too", () => {
    open();
    page().focus();
    key(page(), "Enter");
    expect(document.activeElement).toBe(field());
  });

  it("leaves nothing behind when nothing was written", () => {
    const store = open();
    act(() => void fireEvent.click(page(), { clientX: 100, clientY: 200 }));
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

  it("grows and shrinks with + and -, and tilts with [ and ]", () => {
    const store = start();
    key(chosen(), "+");
    expect(items(store)[0].width).toBe(424);
    key(chosen(), "-");
    key(chosen(), "-");
    expect(items(store)[0].width).toBe(376);
    key(chosen(), "]");
    key(chosen(), "]");
    expect(items(store)[0].tilt).toBe(6);
    key(chosen(), "[");
    expect(items(store)[0].tilt).toBe(3);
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
    expect(screen.queryByRole("button", { name: "Tilt the text box" })).toBeNull();
  });

  it("is reached with Tab in reading order, whatever lies on top", () => {
    open(box("below", 540, 900), box("above", 540, 200), box("beside", 900, 200));
    const names = screen.getAllByRole("group").slice(1).map((element) => element.getAttribute("aria-label"));
    expect(names).toEqual(["above", "beside", "below"]);
    expect((screen.getByRole("group", { name: "below" }) as HTMLElement).style.zIndex).toBe("1");
    expect((screen.getByRole("group", { name: "above" }) as HTMLElement).style.zIndex).toBe("2");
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
