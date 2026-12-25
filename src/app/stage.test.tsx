// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { recordOf } from "@/book/record";
import { createMemoryStorage } from "@/storage/memory";
import { createMemoryLocks } from "@/store/memory-locks";
import { Stage } from "./stage";

vi.mock("@/page/typefaces", () => ({
  fontOf: () => "400 28px serif",
  loadTypeface: () => Promise.resolve(),
}));
/** A device that cannot draw the book (PRD NFR-09): there is something to see at once. */
vi.mock("./use-scene", () => ({ useScene: () => ({ scene: null, graphics: "none" }) }));

/** The browser this tab is in. */
let storage = createMemoryStorage();
let locks = createMemoryLocks();
vi.mock("@/storage/indexed-db", () => ({ createIndexedStorage: () => storage }));
vi.mock("@/store/locks", () => ({ createLocks: () => locks }));

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterAll(() => void vi.restoreAllMocks());
beforeEach(() => {
  storage = createMemoryStorage();
  locks = createMemoryLocks();
  window.history.replaceState(null, "");
});
afterEach(cleanup);

/** A book kept before this visit, left at its fifth page. */
async function kept(title: string) {
  let next = 0;
  const book = newBook({ title, now: 1, makeId: () => `id${next++}` });
  book.pages[4].items.push(newTextBox({ id: "t", x: 500, y: 300, width: 400, text: "Sea air", lines: ["Sea air"] }));
  await storage.saveBook({ ...recordOf(book), lastPage: 4 }, book.pages);
  storage.written.length = 0;
}

const openButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Open the book" });
const openBook = () => screen.queryByRole("region", { name: "Open book" });
const titleField = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Title" });

/** Presses the closed book, and waits for the open one to be the view. */
async function open() {
  fireEvent.click(openButton());
  await waitFor(() => expect(openBook()?.getAttribute("data-live")).toBe("true"));
}

/** The open book has faded away, as the browser tells once it has. */
async function faded() {
  await waitFor(() => expect(openBook()?.getAttribute("data-live")).toBe("false"));
  fireEvent.transitionEnd(openBook()!);
  await waitFor(() => expect(openBook()).toBeNull());
}

describe("whoever arrives", () => {
  it("sees the closed book, its title to be written below it, and ways to the mode and to us", async () => {
    render(<Stage />);
    expect(openButton()).toBeDefined();
    expect(titleField().value).toBe("");
    expect(screen.getByRole("heading", { level: 1, name: "Asterism" })).toBeDefined();
    // Behind one button on a phone, and in sight on wider screens: the styles say which.
    expect(screen.getByRole("button", { name: "More" })).toBeDefined();
    expect(screen.getByRole("group", { name: "Theme mode", hidden: true })).toBeDefined();
    expect(screen.getByRole("link", { name: "Report a problem", hidden: true }).getAttribute("href")).toBe("https://piloo.site/#contacts");
    expect(storage.stores.books.size).toBe(0);
  });

  it("sees the title of the book that was kept, on it and below it", async () => {
    await kept("Summer");
    render(<Stage />);
    await waitFor(() => expect(titleField().value).toBe("Summer"));
    expect(openButton().textContent).toBe("Summer");
  });
});

describe("the closed book", () => {
  it("opens at the page last left, as a step Back leads out of", async () => {
    await kept("Summer");
    render(<Stage />);
    await open();
    expect(screen.getByRole("status").getAttribute("aria-label")).toBe("Page 5–6 of 12");
    expect(window.history.state?.asterism).toBe("book");
    expect(document.querySelector("main")!.hasAttribute("inert")).toBe(true);
  });

  it("is closed again by the close button, with the keyboard back on it", async () => {
    render(<Stage />);
    await open();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close the book" })));
    await faded();
    expect(document.activeElement).toBe(openButton());
    expect(document.querySelector("main")!.hasAttribute("inert")).toBe(false);
  });

  it("is closed again by the browser's Back button, with what was being written kept", async () => {
    render(<Stage />);
    await open();
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "Sea air" } });
    act(() => window.history.back());
    await faded();
    await waitFor(async () => {
      const loaded = await storage.loadBook();
      expect(loaded.ok && loaded.value?.pages[0].items.map((item) => item.text)).toEqual(["Sea air"]);
    });
  });

  it("is where a reload with the book open lands, with no empty step behind it", async () => {
    window.history.pushState({ asterism: "book" }, "");
    render(<Stage />);
    await waitFor(() => expect(window.history.state?.asterism).not.toBe("book"));
    expect(openBook()).toBeNull();
  });

  it("stays closed, and says so, when another tab has the book", async () => {
    await locks.take("asterism.book");
    render(<Stage />);
    fireEvent.click(openButton());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Your book is open in another tab. Fill it there."));
    expect(openBook()).toBeNull();
    await waitFor(() => expect(window.history.state?.asterism).not.toBe("book"));
  });
});

describe("the title below the closed book", () => {
  it("is kept once written, and shows on the book", async () => {
    render(<Stage />);
    fireEvent.focus(titleField());
    fireEvent.change(titleField(), { target: { value: "Winter" } });
    await waitFor(() => expect(openButton().textContent).toBe("Winter"));
    fireEvent.blur(titleField());
    await waitFor(async () => {
      const loaded = await storage.loadBook();
      expect(loaded.ok && loaded.value?.title).toBe("Winter");
    });
  });
});

describe("a book that cannot be read", () => {
  it("is said, takes no title, and gives way to a new one when asked", async () => {
    await kept("Summer");
    storage.stores.books.set("id0", { id: "id0", title: 7 } as never);
    render(<Stage />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Your book can't be read. Nothing was deleted."));
    expect(titleField().disabled).toBe(true);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Start a new one" })));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(titleField().disabled).toBe(false);
  });
});
