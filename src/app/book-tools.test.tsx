// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeEach, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { MAX_PAGES, type Book, type TextBox } from "@/book/types";
import { createBookStore } from "@/store/book-store";
import { shownOn } from "@/page/shown";
import type { Session } from "@/store/visitor-book";
import { BookView } from "./book-view";
// Fetched ahead: in the view they come when first asked for.
import "./panels";

vi.mock("@/page/typefaces", () => ({ fontOf: () => "400 28px serif", loadTypeface: () => Promise.resolve() }));
/** What the turning was told, render by render: whether to leave the invitation off the sheets. */
const quiet = vi.hoisted(() => [] as boolean[]);
vi.mock("./use-turning", async (original) => {
  const real = await original<typeof import("./use-turning")>();
  return {
    ...real,
    useTurning: (props: Parameters<typeof real.useTurning>[0]) => {
      quiet.push(!!props.quiet);
      return real.useTurning(props);
    },
  };
});

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterAll(() => void vi.restoreAllMocks());
/** The open book's part of the dock, which the stage gives it. */
const dock = document.createElement("div");
beforeEach(() => void document.body.append(dock));
afterEach(() => {
  cleanup();
  dock.remove();
  // Which panels stood is remembered: each test opens its book for the first time.
  localStorage.clear();
});

function open(change: (book: Book) => void = () => {}) {
  const store = createBookStore();
  let next = 0;
  const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
  change(book);
  store.open(book);
  const session = {
    store,
    photos: { add: vi.fn<Session["photos"]["add"]>(), list: vi.fn(async () => []), get: vi.fn(async () => null) },
    saver: { state: () => "saved" as const, subscribe: () => () => {} },
    opened: vi.fn(),
    writing: undefined,
    keepWriting: vi.fn<Session["keepWriting"]>(),
    tools: undefined,
    keepTools: () => {},
    see: vi.fn<Session["see"]>(),
    sketch: vi.fn<Session["sketch"]>(),
    close: vi.fn(async () => {}),
  } satisfies Session;
  render(<BookView scene={null} graphics="none" session={session} live onReady={() => {}} onClose={() => {}} dock={dock} />);
  return { store, pages: () => store.book()!.pages, items: (page: number) => store.book()!.pages[page].items as TextBox[] };
}

const words = (id: string, x: number, y: number) =>
  newTextBox({ id, x, y, width: 400, text: id, lines: [id] });

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const press = (name: string | RegExp) => act(async () => fireEvent.click(button(name)));
const key = (name: string, more: object = {}, on: Element = document.body) =>
  act(async () => void fireEvent.keyDown(on, { key: name, ...more }));
const turnedTo = () => screen.getByRole("status", { name: /^Page/ }).getAttribute("aria-label");
const page = (number: number) => screen.getByRole("group", { name: `Page ${number}. Press Enter to write.` });
/** Write by the keyboard: the tool, then Enter on the page it hands the keyboard to. */
const writeByKeys = async () => {
  await press("Write");
  await key("Enter", {}, document.activeElement!);
};
const INVITATION = "Write, stick, draw. It's yours.";

describe("the editor (DESIGN.md, Layout and Spacing)", () => {
  const named = (within_: HTMLElement) =>
    within(within_)
      .getAllByRole("button")
      .map((tool) => tool.getAttribute("aria-label") ?? tool.textContent);

  it("holds the tools of the hand and the page buttons in the dock, and the sections in the rail", () => {
    open();
    expect(named(dock)).toEqual(["Select", "Write", "Draw", "Previous page", "Next page"]);
    expect(named(screen.getByRole("toolbar", { name: "Sections" }))).toEqual([
      "Close the book",
      "Stickers",
      "Photos",
      "Styles",
      "Paper",
      "Pages",
      "Hold the sky still",
    ]);
  });

  it("has the left panel open at Stickers at the first opening, with the title, undo, and redo at its head", () => {
    open();
    const left = screen.getByRole("complementary", { name: "Stickers" });
    expect(within(left).getByRole("textbox", { name: "Title" })).toBeDefined();
    expect(within(left).getByRole("button", { name: "Undo" })).toBeDefined();
    expect(button("Stickers").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("complementary", { name: "Properties" })).toBeNull();
    expect(button("Select").getAttribute("aria-pressed")).toBe("true");
  });

  it("folds the panel by its button or by its piece, and stands undo and redo in the rail", async () => {
    open();
    await press("Close stickers");
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(document.activeElement).toBe(button("Stickers"));
    const rail = within(screen.getByRole("toolbar", { name: "Sections" }));
    expect(rail.getByRole("button", { name: "Undo" })).toBeDefined();
    expect(rail.getByText("Saved")).toBeDefined();
    await press("Paper");
    expect(screen.getByRole("complementary", { name: "Paper" })).toBeDefined();
    await press("Paper");
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("opens the properties panel by its button, with one sentence while nothing is selected", async () => {
    open();
    await press("Open properties");
    const right = screen.getByRole("complementary", { name: "Properties" });
    expect(right.textContent).toContain("Click something on the page to change how it looks.");
    expect(screen.queryByRole("button", { name: "Open properties" })).toBeNull();
    // Both stand at 1440 px.
    expect(screen.getByRole("complementary", { name: "Stickers" })).toBeDefined();
    await press("Close properties");
    expect(document.activeElement).toBe(button("Open properties"));
  });

  it("sends the keyboard back to what opened the properties, with an item selected too", async () => {
    open((book) => void book.pages[0].items.push(words("one", 540, 300)));
    await act(async () => screen.getByRole("group", { name: "one" }).focus());
    await press("Open properties");
    await press("Close writing");
    expect(document.activeElement).toBe(button("Open properties"));
  });

  it("remembers the panels for the next opening", async () => {
    open();
    await press("Pages");
    await press("Open properties");
    cleanup();
    open();
    expect(screen.getAllByRole("complementary").map((panel) => panel.getAttribute("aria-label"))).toEqual(["Pages", "Properties"]);
    expect(document.activeElement).not.toBe(screen.getByRole("complementary", { name: "Pages" }));
  });

  it("stands one panel at a time below 1280 px: opening one folds the other", async () => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1100);
    onTestFinished(() => void width.mockReturnValue(1440));
    open();
    expect(screen.queryByRole("complementary")).toBeNull();
    await press("Paper");
    await press("Open properties");
    expect(screen.getAllByRole("complementary").map((panel) => panel.getAttribute("aria-label"))).toEqual(["Properties"]);
    await press("Pages");
    expect(screen.getAllByRole("complementary").map((panel) => panel.getAttribute("aria-label"))).toEqual(["Pages"]);
  });
});

describe("the ready styles (PRD FR-44, DESIGN.md, Ready Styles)", () => {
  const NAMES = ["Gold title", "Chapter", "Map note", "Handwriting", "Letter", "Typed", "Marker", "Plain"];
  const pieces = () => within(screen.getByRole("group", { name: "Ready styles" })).getAllByRole("button");
  const typed = (words_: string) => act(async () => void fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: words_ } }));
  const openStyles = async () => {
    await press("Styles");
    await act(async () => {});
  };

  it("stand in the left panel, eight pieces in their order", async () => {
    open();
    await openStyles();
    expect(screen.getByRole("complementary", { name: "Styles" })).toBeDefined();
    expect(pieces().map((piece) => piece.getAttribute("aria-label"))).toEqual(NAMES);
  });

  it("put a box in that style in the middle of the page last used and start writing, one step to take back", async () => {
    const { store, items } = open();
    await openStyles();
    await press("Gold title");
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Text" }));
    await typed("Summer");
    await key("Escape", {}, screen.getByRole("textbox", { name: "Text" }));
    expect(items(0)).toHaveLength(1);
    expect(items(0)[0]).toMatchObject({ typeface: "cinzel", weight: 600, size: 84, finish: "gold", align: "centre", x: 540, y: 720, text: "Summer" });
    act(() => void store.undo());
    expect(items(0)).toHaveLength(0);
    expect(store.canUndo()).toBe(false);
  });

  it("leave nothing behind where the box is left empty", async () => {
    const { store, items } = open();
    await openStyles();
    await press("Typed");
    await key("Escape", {}, screen.getByRole("textbox", { name: "Text" }));
    expect(items(0)).toHaveLength(0);
    expect(store.canUndo()).toBe(false);
  });

  it("set a second box under writing that stands in the middle already", async () => {
    const { items } = open((book) => void book.pages[0].items.push(words("there", 540, 720)));
    await openStyles();
    await press("Plain");
    await typed("Second");
    await key("Escape", {}, screen.getByRole("textbox", { name: "Text" }));
    const [first, second] = items(0);
    expect(second.x).toBe(540);
    expect(second.y - second.height / 2).toBeGreaterThanOrEqual(first.y + first.height / 2);
  });

  it("put a box where a piece is let go on a page, and none where it is let go elsewhere", async () => {
    const { items } = open();
    await openStyles();
    const sheet = page(1);
    vi.spyOn(sheet, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ x: 400, y: 100, width: 540, height: 720 }));
    let under: Element | null = sheet;
    document.elementFromPoint = () => under;
    onTestFinished(() => void delete (document as Partial<Document>).elementFromPoint);
    const point = (target: EventTarget, type: string, x: number, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
      Object.defineProperties(event, { pointerType: { value: "mouse" }, pointerId: { value: 7 } });
      return act(async () => void target.dispatchEvent(event));
    };
    const drag = async (name: string, x: number, y: number) => {
      const piece = button(name);
      // Where the pointer has the piece, jsdom has nothing: its ghost is as large as nothing, at the pointer.
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        if (this === sheet) return DOMRect.fromRect({ x: 400, y: 100, width: 540, height: 720 });
        const [dx = "0", dy = "0"] = (this.style.translate || "0px 0px").split(" ");
        return DOMRect.fromRect({ x: parseFloat(this.style.left || "0") + parseFloat(dx), y: parseFloat(this.style.top || "0") + parseFloat(dy) });
      });
      await point(piece, "pointerdown", 0, 0);
      await point(window, "pointermove", x, y);
      await point(window, "pointerup", x, y);
    };
    under = document.body;
    await drag("Marker", 50, 50);
    expect(screen.queryByRole("textbox", { name: "Text" })).toBeNull();
    under = sheet;
    // A quarter across and a quarter down the page.
    await drag("Marker", 535, 280);
    await typed("Here");
    await key("Escape", {}, screen.getByRole("textbox", { name: "Text" }));
    expect(items(0)).toHaveLength(1);
    expect(items(0)[0]).toMatchObject({ typeface: "permanent-marker", x: 270, y: 360 });
  });

  describe("on a phone, while Write is in use", () => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(844);
    });
    afterEach(() => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
    });
    const row = () => screen.queryByRole("group", { name: "Ready styles" });
    const marked = () => pieces().filter((piece) => piece.getAttribute("aria-pressed") === "true").map((piece) => piece.getAttribute("aria-label"));

    it("have no piece in the bar, and stand in a row that goes with Write", async () => {
      open();
      expect(within(dock).queryByRole("button", { name: "Styles" })).toBeNull();
      expect(row()).toBeNull();
      await press("Write");
      await act(async () => {});
      expect(pieces()).toHaveLength(8);
      // The one a new text starts in.
      expect(marked()).toEqual(["Handwriting"]);
      await press("Write");
      expect(row()).toBeNull();
    });

    it("take the style pressed for the next text, which is marked", async () => {
      const { items } = open();
      await press("Write");
      await act(async () => {});
      await press("Letter");
      expect(marked()).toEqual(["Letter"]);
      expect(screen.queryByRole("textbox", { name: "Text" })).toBeNull();
      await key("Enter", {}, page(1));
      // Writing has begun: Write has let go of itself, and the row with it.
      expect(row()).toBeNull();
      await typed("To you");
      await key("Escape", {}, screen.getByRole("textbox", { name: "Text" }));
      expect(items(0)[0]).toMatchObject({ typeface: "homemade-apple", size: 34, colour: "dusk" });
    });
  });
});

describe("Write, a tool (DESIGN.md, The three places of an open book)", () => {
  const LINE = "Click where you want to write.";
  const click = () => act(async () => fireEvent.click(button("Write"), { detail: 1 }));
  const line = () => screen.queryByText(/where you want to write\.|Press Enter to write on this page\./);
  afterEach(() => localStorage.clear());

  it("is gold while in use, says what it waits for, and is put away by a second press or Escape", async () => {
    open();
    await click();
    expect(button("Write").getAttribute("aria-pressed")).toBe("true");
    expect(line()!.textContent).toBe(LINE);
    expect(screen.queryByRole("textbox", { name: "Text" })).toBeNull();
    expect(page(1).hasAttribute("data-writes")).toBe(true);
    await click();
    expect(button("Write").getAttribute("aria-pressed")).toBe("false");
    expect(line()).toBeNull();
    await click();
    await key("Escape");
    expect(button("Write").getAttribute("aria-pressed")).toBe("false");
  });

  it("starts a box where the page is clicked, lets go of itself, and never says its line again", async () => {
    const { items } = open();
    await click();
    await act(async () => fireEvent.click(page(1), { clientX: 100, clientY: 200 }));
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
    expect(document.activeElement).toBe(field);
    expect(button("Write").getAttribute("aria-pressed")).toBe("false");
    fireEvent.change(field, { target: { value: "Sea air" } });
    await key("Escape", {}, field);
    expect(items(0)[0].text).toBe("Sea air");
    await click();
    expect(line()).toBeNull();
  });

  it("goes by the keyboard: Enter on Write, then Enter on the page", async () => {
    const { pages } = open();
    await press("Write");
    expect(document.activeElement).toBe(page(1));
    expect(line()!.textContent).toBe("Press Enter to write on this page.");
    await key("Enter", {}, page(1));
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
    expect(document.activeElement).toBe(field);
    expect(button("Write").getAttribute("aria-pressed")).toBe("false");
    fireEvent.change(field, { target: { value: "Sea air" } });
    await key("Escape", {}, field);
    expect(pages()[0].items).toHaveLength(1);
  });

  it("is put away where the pages are opened", async () => {
    open();
    await click();
    await press("Pages");
    await press("Close pages");
    expect(button("Write").getAttribute("aria-pressed")).toBe("false");
  });
});

describe("the Paper panel (PRD FR-16)", () => {
  const panel = () => within(screen.getByRole("complementary", { name: "Paper" }));

  it("opens and closes from the dock, and by Escape, which gives the keyboard back", async () => {
    open();
    await press("Paper");
    expect(button("Paper").getAttribute("aria-pressed")).toBe("true");
    await key("Escape", {}, screen.getByRole("complementary", { name: "Paper" }));
    expect(screen.queryByRole("complementary", { name: "Paper" })).toBeNull();
    expect(document.activeElement).toBe(button("Paper"));
  });

  it("changes the paper and colour of one page, named at its top, and of all of them in one step", async () => {
    const { store, pages } = open();
    await press("Paper");
    await press("Lined paper");
    await press("Black colour");
    expect(pages()[0].paper).toEqual({ kind: "lined", tone: "black" });
    expect(button("Lined paper").getAttribute("aria-pressed")).toBe("true");
    expect(pages()[1].paper).toEqual({ kind: "plain", tone: "white" });
    await press("Page 2");
    await press("Cream colour");
    expect(pages()[1].paper).toEqual({ kind: "plain", tone: "cream" });
    await press("Use for all pages");
    expect(pages().every((each) => each.paper.tone === "cream" && each.paper.kind === "plain")).toBe(true);
    act(() => void store.undo());
    expect(pages()[0].paper).toEqual({ kind: "lined", tone: "black" });
    expect(pages()[5].paper).toEqual({ kind: "plain", tone: "white" });
    expect(panel().getByRole("heading").textContent).toBe("Paper");
  });
});

describe("the properties panel (DESIGN.md, Layout: the three places)", () => {
  const panel = (name: string) => screen.queryByRole("complementary", { name });
  const letGo = () =>
    act(async () => {
      fireEvent.pointerDown(page(1));
      page(1).focus();
      fireEvent.click(page(1));
    });
  const inDock = () => within(dock).getAllByRole("button").map((one) => one.textContent);

  it("stands at the right, and opens with Details, never by itself", async () => {
    two();
    await select("one");
    expect(panel("Writing")).toBeNull();
    expect(screen.getAllByRole("complementary").map((one) => one.getAttribute("aria-label"))).toEqual(["Stickers"]);
    await press("Details");
    expect(panel("Writing")!.getAttribute("data-side")).toBe("right");
    expect(within(panel("Writing")!).getByRole("heading", { name: "Place" })).toBeDefined();
    expect(button("Details").getAttribute("aria-pressed")).toBe("true");
    await press("Details");
    expect(panel("Writing")).toBeNull();
  });

  it("changes what it holds with the selection, and stays until it is closed", async () => {
    two();
    await select("one");
    await press("Details");
    await select("two");
    expect(panel("Writing")).not.toBeNull();
    await letGo();
    expect(panel("Writing")).toBeNull();
    expect(panel("Properties")!.textContent).toContain("Click something on the page to change how it looks.");
    await select("two");
    await press("Close writing");
    expect(panel("Writing")).toBeNull();
  });

  it("keeps the item selected while a section of the left panel is opened", async () => {
    two();
    await select("one");
    await press("Paper");
    expect(panel("Paper")).not.toBeNull();
    expect(screen.getByRole("toolbar", { name: "Writing: one" })).toBeDefined();
  });

  it("stays beside the left panel as that one changes its section", async () => {
    two();
    await select("one");
    await press("Details");
    await press("Pages");
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    expect(screen.getAllByRole("complementary").map((panel) => panel.getAttribute("aria-label"))).toEqual(["Pages", "Writing"]);
  });

  it("leaves the dock as it is, whatever is selected", async () => {
    two();
    const before = inDock();
    await select("one");
    expect(inDock()).toEqual(before);
  });

  it("comes from below on a phone, over a bar that keeps the page buttons and in the item bar's place", async () => {
    const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
    const height = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(844);
    onTestFinished(() => {
      width.mockReturnValue(1440);
      height.mockReturnValue(900);
    });
    two();
    expect(within(dock).getAllByRole("button").map((one) => one.textContent || one.getAttribute("aria-label"))).toEqual([
      "Previous page",
      "Next page",
      "Write",
      "Draw",
      "Stickers",
      "Photos",
      "Paper",
      "Pages",
    ]);
    await select("one");
    await press("Details");
    expect(panel("Writing")!.getAttribute("data-side")).toBe("bottom");
    expect(within(panel("Writing")!).queryByRole("button", { name: "Next page" })).toBeNull();
    expect(within(dock).getByRole("button", { name: "Next page" })).toBeDefined();
    expect(screen.queryByRole("toolbar", { name: /^Writing/ })).toBeNull();
  });
});

describe("undo and redo (PRD FR-20)", () => {
  it("has two buttons, out of reach while there is nothing to do, and their keys", async () => {
    const { pages } = open();
    expect(button("Undo").disabled).toBe(true);
    expect(button("Redo").disabled).toBe(true);
    await press("Paper");
    await press("Grey colour");
    expect(button("Undo").disabled).toBe(false);
    await key("z", { ctrlKey: true });
    expect(pages()[0].paper.tone).toBe("white");
    await key("Z", { metaKey: true, shiftKey: true });
    expect(pages()[0].paper.tone).toBe("grey");
    await press("Undo");
    await key("y", { ctrlKey: true });
    expect(pages()[0].paper.tone).toBe("grey");
  });

  it("leaves the field its own undo while a text box is being typed in", async () => {
    const { pages } = open((book) => void book.pages[0].items.push(words("tide", 540, 400)));
    await press("Paper");
    await press("Grey colour");
    await writeByKeys();
    await key("z", { ctrlKey: true }, screen.getByRole("textbox", { name: "Text" }));
    expect(pages()[0].paper.tone).toBe("grey");
  });

  it("goes to the page it changes where that page is out of sight", async () => {
    const { pages } = open();
    await press("Paper");
    await press("Grey colour");
    await press("Paper");
    await press("Next page");
    await press("Next page");
    expect(turnedTo()).toBe("Page 5–6 of 12");
    await press("Undo");
    expect(pages()[0].paper.tone).toBe("white");
    expect(turnedTo()).toBe("Page 1–2 of 12");
  });
});

const select = (name: string) => act(async () => screen.getByRole("group", { name }).focus());
const bar = (name: string) => within(screen.getByRole("toolbar", { name: `Writing: ${name}` }));
const inPanel = () => within(screen.getByRole("complementary", { name: "Writing" }));
const inPlace = (name: string) => act(async () => fireEvent.click(inPanel().getByRole("button", { name })));
const two = () => open((book) => void book.pages[0].items.push(words("one", 540, 300), words("two", 540, 600)));

describe("the bar of a selected item (PRD FR-19)", () => {
  const names = (of: string) =>
    bar(of)
      .getAllByRole("button")
      .map((one) => one.getAttribute("aria-label"));
  const inBar = (name: string, more: object = {}) =>
    act(async () => fireEvent.click(bar("one").getByRole("button", { name }), more));

  it("is a toolbar named after the item: typeface, size, colour, bold, remove, and Details", async () => {
    two();
    await select("one");
    // Caveat, the typeface a box starts with, has no italic.
    expect(names("one")).toEqual([
      "Typeface: Caveat",
      "Smaller",
      "Larger",
      "Colour: The paper’s own ink",
      "Bold",
      "Remove",
      "Details",
    ]);
    expect(bar("one").getByRole("status").textContent).toBe("44");
  });

  it("steps the size by 8 units, by 1 with Alt, each one step to take back", async () => {
    const { store, items } = two();
    await select("one");
    await inBar("Larger");
    expect(items(0)[0].size).toBe(52);
    await inBar("Larger", { altKey: true });
    expect(items(0)[0].size).toBe(53);
    await inBar("Smaller");
    expect(items(0)[0].size).toBe(45);
    act(() => void store.undo());
    act(() => void store.undo());
    expect(items(0)[0].size).toBe(52);
  });

  it("steps again and again while a button is held, and takes all of it back at once", async () => {
    const { store, items } = two();
    await select("one");
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    const larger = bar("one").getByRole("button", { name: "Larger" });
    act(() => void fireEvent.pointerDown(larger, { button: 0 }));
    // The press, one step after 400 ms, and one for each 80 ms after that.
    act(() => void vi.advanceTimersByTime(400 + 3 * 80));
    act(() => void fireEvent.pointerUp(larger));
    act(() => void fireEvent.click(larger, { detail: 1 }));
    act(() => void vi.advanceTimersByTime(1000));
    expect(items(0)[0].size).toBe(44 + 5 * 8);
    act(() => void store.undo());
    expect(items(0)[0].size).toBe(44);
  });

  it("steps nothing for a key that was down before the button had the keyboard", async () => {
    const { items } = two();
    await select("one");
    // As where the button beside it has just stepped to its end, and handed the keyboard on.
    await key("Enter", { repeat: true }, bar("one").getByRole("button", { name: "Larger" }));
    expect(items(0)[0].size).toBe(44);
  });

  it("keeps the first corner where it was, and moves writing up that would pass the bottom", async () => {
    const { items } = open((book) => void book.pages[0].items.push(words("one", 540, 300), words("low", 540, 1400)));
    const corner = (box: TextBox) => [box.x - box.width / 2, box.y - box.height / 2];
    await select("one");
    const was = corner(items(0)[0]);
    await inBar("Larger");
    expect(corner(items(0)[0])).toEqual(was);
    await select("low");
    for (let step = 0; step < 6; step++)
      await act(async () => fireEvent.click(bar("low").getByRole("button", { name: "Larger" })));
    const low = items(0)[1];
    expect(low.y + low.height / 2).toBeLessThanOrEqual(1440);
    expect(low.size).toBe(92);
  });

  it("makes writing bold and light again", async () => {
    const { items } = two();
    await select("one");
    await inBar("Bold");
    expect(items(0)[0].weight).toBe(700);
    expect(bar("one").getByRole("button", { name: "Bold" }).getAttribute("aria-pressed")).toBe("true");
    await inBar("Bold");
    expect(items(0)[0].weight).toBe(400);
  });

  it("changes what is being written, which goes on being written", async () => {
    const { items } = open();
    await writeByKeys();
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
    fireEvent.change(field, { target: { value: "Sea air" } });
    await act(async () => fireEvent.click(bar("Sea air").getByRole("button", { name: "Larger" })));
    expect(document.activeElement).toBe(field);
    await key("Escape", {}, field);
    expect(items(0)[0].size).toBe(52);
  });

  it("is reached from the item with Tab, gone along with the arrows, and left again", async () => {
    two();
    await select("one");
    const item = screen.getByRole("group", { name: "one" });
    await key("Tab", {}, item);
    const first = bar("one").getByRole("button", { name: "Typeface: Caveat" });
    expect(document.activeElement).toBe(first);
    // One stop for Tab; the arrows go along it.
    expect(bar("one").getAllByRole("button").filter((one) => one.tabIndex === 0)).toEqual([first]);
    await key("ArrowRight", {}, first);
    expect(document.activeElement).toBe(bar("one").getByRole("button", { name: "Smaller" }));
    await key("End", {}, document.activeElement!);
    expect(document.activeElement).toBe(bar("one").getByRole("button", { name: "Details" }));
    await key("Tab", { shiftKey: true }, document.activeElement!);
    expect(document.activeElement).toBe(item);
  });
});

describe("Place (DESIGN.md, Layout)", () => {
  it("brings forward, sends back, copies, and removes, each a step for undo", async () => {
    const { store, items } = two();
    const order = () => items(0).map((item) => item.text);
    await select("one");
    await press("Details");
    await inPlace("Bring forward");
    expect(order()).toEqual(["two", "one"]);
    await inPlace("Send back");
    expect(order()).toEqual(["one", "two"]);
    expect(inPanel().getByRole<HTMLButtonElement>("button", { name: "Send back" }).disabled).toBe(true);
    await inPlace("Duplicate");
    expect(order()).toEqual(["one", "one", "two"]);
    const [first, copy] = items(0);
    expect(copy.id).not.toBe(first.id);
    // Just under its original, so that the two read as two.
    expect([copy.x - first.x, copy.y - first.y]).toEqual([0, first.height + 16]);
    await inPlace("Remove");
    expect(order()).toEqual(["one", "two"]);
    act(() => void store.undo());
    expect(order()).toEqual(["one", "one", "two"]);
  });
});

describe("Place, by figures and by steps", () => {
  const start = async () => {
    const opened = two();
    await select("one");
    await press("Details");
    return opened;
  };
  const field = (name: string) => inPanel().getByRole<HTMLInputElement>("textbox", { name });
  const type = async (name: string, value: string, end = "Enter") => {
    fireEvent.focus(field(name));
    fireEvent.change(field(name), { target: { value } });
    await key(end, {}, field(name));
  };

  it("says the size and the tilt, and takes them as they are typed", async () => {
    const { store, items } = await start();
    expect([field("Size").value, field("Tilt").value]).toEqual(["44", "0°"]);
    await type("Size", "60");
    expect([items(0)[0].size, field("Size").value]).toEqual([60, "60"]);
    await type("Tilt", "-15");
    expect([items(0)[0].tilt, field("Tilt").value]).toEqual([-15, "-15°"]);
    act(() => void store.undo());
    expect(items(0)[0].tilt).toBe(0);
  });

  it("keeps the figure within what a box may be, and drops what is no figure", async () => {
    const { items } = await start();
    await type("Size", "9000");
    expect(items(0)[0].size).toBeLessThanOrEqual(400);
    const now = items(0)[0].size;
    await type("Size", "big");
    expect([items(0)[0].size, field("Size").value]).toEqual([now, String(now)]);
    await type("Tilt", "90", "Escape");
    expect(items(0)[0].tilt).toBe(0);
    expect(screen.queryByRole("complementary", { name: "Writing" })).not.toBeNull();
  });

  it("steps by 8 units, by 1 with Alt, and tilts by 1 degree, by 5 while held", async () => {
    const { store, items } = await start();
    const was = items(0)[0];
    await inPlace("Move right");
    await act(async () => fireEvent.click(inPanel().getByRole("button", { name: "Move right" }), { altKey: true }));
    expect(items(0)[0].x).toBe(was.x + 9);
    await inPlace("Narrower");
    expect(items(0)[0].width).toBe(was.width - 8);
    await inPlace("Larger");
    expect(items(0)[0].size).toBe(52);
    vi.useFakeTimers();
    onTestFinished(() => void vi.useRealTimers());
    const tilt = inPanel().getByRole("button", { name: "Tilt right" });
    act(() => void fireEvent.pointerDown(tilt, { button: 0 }));
    act(() => void vi.advanceTimersByTime(400 + 80));
    act(() => void fireEvent.pointerUp(tilt));
    expect(items(0)[0].tilt).toBe(1 + 5 + 5);
    act(() => void store.undo());
    expect(items(0)[0].tilt).toBe(0);
  });

  it("takes the steps of a held arrow key back at once", async () => {
    const { store, items } = two();
    await select("one");
    const item = screen.getByRole("group", { name: "one" });
    const was = items(0)[0].x;
    await key("ArrowRight", {}, item);
    await key("ArrowRight", { repeat: true }, item);
    await key("ArrowRight", { repeat: true }, item);
    expect(items(0)[0].x).toBe(was + 24);
    act(() => void store.undo());
    expect(items(0)[0].x).toBe(was);
  });
});

describe("what keys do to a box, said for a screen reader as its size is", () => {
  const said = () => screen.getByRole("status", { name: "Item" }).textContent;

  it("says where it has been moved, how far it is tilted, and that it can go no further", async () => {
    open((book) => void book.pages[0].items.push(words("one", 540, 300)));
    await select("one");
    const item = screen.getByRole("group", { name: "one" });
    expect(said()).toBe("");
    await key("ArrowRight", {}, item);
    expect(said()).toMatch(/^Moved: 51% across, \d+% down$/);
    await key("]", {}, item);
    expect(said()).toBe("Tilt 1°");
    for (let step = 0; step < 80; step++) await key("ArrowLeft", {}, item);
    expect(said()).toBe("At the edge of the page");
  });
});

describe("undo, while something is chosen", () => {
  it("leaves it chosen, and lets go of what it takes back", async () => {
    const { items } = two();
    await select("one");
    await act(async () => fireEvent.click(bar("one").getByRole("button", { name: "Larger" })));
    await press("Undo");
    expect(items(0)[0].size).toBe(44);
    expect(bar("one").getByRole("status", { name: "Size 44" })).toBeTruthy();
    await press("Redo");
    expect(bar("one").getByRole("status", { name: "Size 52" })).toBeTruthy();
    // A copy is chosen as it is made; taken back, there is nothing left to be chosen.
    await press("Details");
    await act(async () => fireEvent.click(inPanel().getByRole("button", { name: "Duplicate" })));
    expect(items(0)).toHaveLength(3);
    await press("Undo");
    expect(items(0)).toHaveLength(2);
    expect(screen.queryByRole("toolbar", { name: /^Writing/ })).toBeNull();
    expect(screen.queryByRole("complementary", { name: "Properties" })).not.toBeNull();
  });
});

describe("a copy of a text box", () => {
  const copyOf = async (name: string) => {
    await select(name);
    await press("Details");
    await inPlace("Duplicate");
  };

  it("goes above its original where there is no room under it", async () => {
    const { items } = open((book) => void book.pages[0].items.push(words("low", 540, 1400)));
    await copyOf("low");
    const [first, copy] = items(0);
    expect([copy.x - first.x, copy.y - first.y]).toEqual([0, -(first.height + 16)]);
  });

  it("goes whole lines down on lined paper, and so stays on them", async () => {
    const { items } = open((book) => {
      book.pages[0] = { ...book.pages[0], paper: { kind: "lined", tone: "white" } };
      book.pages[0].items.push({ ...words("one", 540, 300), height: 110, lines: ["one", "two"] });
    });
    await copyOf("one");
    const [first, copy] = items(0).map((box) => shownOn(box, { kind: "lined", tone: "white" }));
    expect(copy.y - first.y).toBeCloseTo(110, 5);
  });
});

describe("the page overview (PRD FR-17)", () => {
  const overview = () => within(screen.getByRole("complementary", { name: "Pages" }));
  const hit = (name: string) => act(async () => void (button(name).focus(), fireEvent.click(button(name))));

  it("takes the pointer as a mouse presses, so that a quick drag cannot leave the page behind", async () => {
    open();
    await press("Pages");
    const capture = vi.fn();
    const pressed = button("Go to page 2");
    pressed.setPointerCapture = capture;
    // Before it has gone anywhere: the next move may already be over another page.
    act(() => void fireEvent.pointerDown(pressed, { button: 0, pointerType: "mouse", pointerId: 7 }));
    expect(capture).toHaveBeenCalledWith(7);
    act(() => void fireEvent.pointerUp(pressed, { button: 0, pointerType: "mouse", pointerId: 7 }));
  });

  it("stands as a catalogue beside the book, with the keyboard on the page in use", async () => {
    open((book) => {
      book.lastPage = 4;
    });
    await press("Pages");
    expect(overview().getAllByRole("button", { name: /^Go to page/ })).toHaveLength(12);
    expect(screen.getByRole("complementary", { name: "Pages" }).getAttribute("data-side")).toBe("left");
    expect(document.activeElement).toBe(button("Go to page 5"));
    // Both pages that lie open are marked; one stop for Tab.
    expect(overview().getAllByRole("button", { current: "page" }).map((one) => one.getAttribute("aria-label"))).toEqual([
      "Go to page 5",
      "Go to page 6",
    ]);
    expect(overview().getAllByRole("button", { name: /^Go to page/ }).filter((one) => one.tabIndex === 0)).toEqual([
      button("Go to page 5"),
    ]);
  });

  it("turns the book to a page that is pressed, and stays", async () => {
    open();
    await press("Pages");
    await press("Go to page 7");
    expect(turnedTo()).toBe("Page 7–8 of 12");
    expect(overview().getByRole("group", { name: "Page 7 of 12" })).toBeDefined();
    await press("Close pages");
    expect(document.activeElement).toBe(button("Pages"));
  });

  it("goes from page to page by the arrow keys without turning the book", async () => {
    open();
    await press("Pages");
    await key("ArrowRight", {}, button("Go to page 1"));
    expect(document.activeElement).toBe(button("Go to page 2"));
    await key("End", {}, button("Go to page 2"));
    expect(document.activeElement).toBe(button("Go to page 12"));
    expect(turnedTo()).toBe("Page 1–2 of 12");
    // The buttons under the list are for the page that has the keyboard.
    expect(overview().getByRole("group", { name: "Page 12 of 12" })).toBeDefined();
  });

  it("follows the book where it is turned by the page buttons", async () => {
    open();
    await press("Pages");
    await press("Next page");
    expect(overview().getByRole("group", { name: "Page 3 of 12" })).toBeDefined();
  });

  it("adds, moves, and removes pages by buttons and keys, and says a removed one can come back", async () => {
    const { pages } = open((book) => {
      book.pages[2] = { ...book.pages[2], paper: { kind: "lined", tone: "cream" } };
    });
    const ids = () => pages().map((each) => each.id);
    const [a, b, c] = ids().slice(0, 3);
    await press("Pages");
    await press("Move page 1 later");
    expect(ids().slice(0, 3)).toEqual([b, a, c]);
    await key("ArrowLeft", { altKey: true }, button("Go to page 2"));
    expect(ids().slice(0, 3)).toEqual([a, b, c]);
    expect(button("Move page 1 earlier").disabled).toBe(true);
    await key("Delete", {}, button("Go to page 2"));
    await key("ArrowRight", {}, button("Go to page 1"));
    expect(pages()).toHaveLength(11);
    expect(screen.getByRole("alert").textContent).toBe("Page 2 is removed.");
    await press("Undo removing the page");
    expect(ids().slice(0, 3)).toEqual([a, b, c]);
    expect(document.activeElement).toBe(button("Go to page 2"));
    // An added page goes after the page in use and takes its paper, and the book turns to it.
    await press("Go to page 3");
    await press("Add a page");
    expect(pages()).toHaveLength(13);
    expect(pages()[3].paper).toEqual({ kind: "lined", tone: "cream" });
    expect(turnedTo()).toBe("Page 3–4 of 13");
    expect(overview().getByRole("group", { name: "Page 4 of 13" })).toBeDefined();
  });

  it("keeps the keyboard where it was working when a page moves or goes", async () => {
    open();
    await press("Pages");
    // The button stays with the page it moves.
    await hit("Move page 1 later");
    expect(document.activeElement).toBe(button("Move page 2 later"));
    // At the end its own button is of no more use: the page itself has the keyboard.
    await hit("Move page 2 earlier");
    expect(document.activeElement).toBe(button("Go to page 1"));
    // A page that goes leaves the keyboard on the one that takes its place.
    await key("ArrowRight", {}, button("Go to page 1"));
    await hit("Remove page 2");
    expect(document.activeElement).toBe(button("Go to page 2"));
    await key("End", {}, button("Go to page 2"));
    await hit("Remove page 11");
    expect(document.activeElement).toBe(button("Go to page 10"));
  });

  it("keeps a book at one page at least", async () => {
    open((book) => {
      book.pages = book.pages.slice(0, 1);
    });
    await press("Pages");
    expect(button("Remove page 1").disabled).toBe(true);
  });

  it("keeps a book at 60 pages at most, and says so", async () => {
    const { pages } = open((book) => {
      while (book.pages.length < MAX_PAGES - 1) book.pages.push({ ...book.pages[0], id: `more${book.pages.length}` });
    });
    await press("Pages");
    await press("Add a page");
    expect(pages()).toHaveLength(MAX_PAGES);
    expect(button("Add a page").disabled).toBe(true);
    expect(overview().getByText("A book holds 60 pages.")).toBeDefined();
  });
});

describe("text that does not fit (PRD FR-11)", () => {
  it("stops at the bottom, offers to continue, and takes the rest to the top of the next page", async () => {
    const { pages, items } = open();
    await writeByKeys();
    const pasted = Array.from({ length: 40 }, (_, i) => `line ${i}`).join("\n");
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: pasted } });
    const kept = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" }).value;
    expect(kept.length).toBeLessThan(pasted.length);
    await press("Continue on the next page");
    const next = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });
    expect(document.activeElement).toBe(next);
    // Cut between words, nothing lost and nothing twice.
    const left = items(0)[0].text;
    expect(pasted.startsWith(left)).toBe(true);
    expect(pasted.slice(left.length).trimStart().startsWith(next.value)).toBe(true);
    expect(next.value.startsWith("line")).toBe(true);
    expect(next.closest("[data-page]")!.getAttribute("data-page")).toBe(pages()[1].id);
    expect(parseFloat(next.closest<HTMLElement>("[data-item]")!.style.top)).toBeLessThan(100);
  });

  it("adds a page after the last one", async () => {
    const { pages } = open((book) => {
      book.pages = book.pages.slice(0, 1);
    });
    await writeByKeys();
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "x\n".repeat(60) } });
    await press("Continue on the next page");
    expect(pages()).toHaveLength(2);
    expect(screen.getByRole("textbox", { name: "Text" }).closest("[data-page]")!.getAttribute("data-page")).toBe(pages()[1].id);
  });
});

describe("a page added at the end of the book", () => {
  /** Lies open at pages 11 and 12, with a box begun on page 12. */
  async function atTheEnd() {
    const opened = open((book) => {
      book.lastPage = 11;
    });
    await key("Enter", {}, page(12));
    return opened;
  }
  const field = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Text" });

  it("comes into view when text is carried on to it", async () => {
    const { pages } = await atTheEnd();
    fireEvent.change(field(), { target: { value: "x\n".repeat(60) } });
    await press("Continue on the next page");
    expect(turnedTo()).toBe("Page 13 of 13");
    expect(field().closest("[data-page]")!.getAttribute("data-page")).toBe(pages()[12].id);
  });

  it("comes into view when it is added in the overview", async () => {
    await atTheEnd();
    fireEvent.change(field(), { target: { value: "the last" } });
    await key("Escape", {}, field());
    await press("Pages");
    await press("Add a page");
    await press("Close pages");
    expect(turnedTo()).toBe("Page 13 of 13");
    // And again where undo takes it away and redo brings it back.
    await key("z", { ctrlKey: true });
    expect(turnedTo()).toBe("Page 11–12 of 12");
    await key("z", { ctrlKey: true, shiftKey: true });
    expect(turnedTo()).toBe("Page 13 of 13");
  });
});

describe("the invitation (PRD FR-10)", () => {
  it("is on the first page of a book without any item, and goes with a tool in use or a first item", async () => {
    open();
    expect(within(page(1)).getByText(INVITATION)).toBeDefined();
    expect(within(page(2)).queryByText(INVITATION)).toBeNull();
    // A panel beside the book is no tool in use.
    await press("Paper");
    expect(screen.getByText(INVITATION)).toBeDefined();
    await writeByKeys();
    expect(screen.queryByText(INVITATION)).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "Sea air" } });
    await key("Escape", {}, screen.getByRole("textbox", { name: "Text" }));
    await waitFor(() => expect(screen.queryByText(INVITATION)).toBeNull());
  });

  it("is not on a book that has an item anywhere", () => {
    open((book) => void book.pages[5].items.push(words("tide", 540, 400)));
    expect(screen.queryByText(INVITATION)).toBeNull();
  });
});
it("leaves the invitation off a turning page while a tool is in use", async () => {
  open();
  expect(quiet.at(-1)).toBe(false);
  await press("Write");
  expect(quiet.at(-1)).toBe(true);
  await press("Write");
  expect(quiet.at(-1)).toBe(false);
});

