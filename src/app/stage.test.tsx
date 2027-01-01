// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { constellationOf, NO_FIGURE, step } from "@/book/constellation";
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
/** What the sky was asked to do. */
const sky = { hold: vi.fn(), dim: vi.fn(), busy: vi.fn(), vacate: vi.fn(), wave: vi.fn(), waves: vi.fn(), dispose: vi.fn() };
vi.mock("@/sky/sky", () => ({ createSky: () => sky }));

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
  localStorage.clear();
  Object.values(sky).forEach((asked) => asked.mockClear());
  delete document.documentElement.dataset.figure;
});
afterEach(cleanup);

const figure = constellationOf([0, 4, 7].reduce(step, NO_FIGURE));

/** A book kept before this visit, its figure joined, left at its fifth page. */
async function kept(title: string, lastPage = 4) {
  let next = 0;
  const book = newBook({ title, now: 1, makeId: () => `id${next++}` });
  book.constellation = figure;
  book.pages[4].items.push(newTextBox({ id: "t", x: 500, y: 300, width: 400, text: "Sea air", lines: ["Sea air"] }));
  await storage.saveBook({ ...recordOf(book), lastPage }, book.pages);
  storage.written.length = 0;
}

const button = (name: string | RegExp | ((name: string) => boolean)) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
/** What opens the book: the cover once it has gold, else the dock's "Open". */
const openButton = () => screen.getAllByRole<HTMLButtonElement>("button", { name: "Open the book" })[0];
const inDock = (name: string) => within(screen.getByRole("toolbar", { name: "Tools" })).queryByRole<HTMLButtonElement>("button", { name });
const star = (number: number) => button((name) => name.startsWith(`Star ${number},`));
const join = (...numbers: number[]) => numbers.forEach((number) => fireEvent.click(star(number)));
const count = () => screen.getByRole("status").textContent;
const onCover = () => document.querySelector(".closed-book-title")!.textContent;
/** The book has been read: the cover knows whether it has a figure. */
const read = () => waitFor(() => expect(inDock("Start a new book")).toBeNull());
const openBook = () => screen.queryByRole("region", { name: "Open book" });

/** Presses the closed book, and waits for the open one to be the view. */
async function open() {
  await waitFor(() => expect(openButton()).toBeDefined());
  fireEvent.click(openButton());
  await waitFor(() => expect(openBook()?.getAttribute("data-live")).toBe("true"));
}

/** The open book has faded away: at once here, where no fade runs. */
const faded = () => waitFor(() => expect(openBook()).toBeNull());

describe("whoever arrives", () => {
  it("sees the unopened book with its stars, what to do, and ways to the mode and to us", async () => {
    render(<Stage />);
    await read();
    expect(screen.getAllByRole("button", { name: /^Star / })).toHaveLength(16);
    expect(screen.getByText("Join the stars to open it.")).toBeDefined();
    // Nothing draws a figure for the visitor.
    expect(screen.queryByRole("button", { name: /draw/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Open the book" })).toBeNull();
    // The name is what the page is headed by, and it is in sight: not for a screen reader alone.
    const heading = screen.getByRole("heading", { level: 1, name: "Asterism" });
    expect(heading.classList.contains("sr-only")).toBe(false);
    expect(heading.querySelectorAll(".sky-logo")).toHaveLength(2);
    expect(button("Theme")).toBeDefined();
    expect(screen.getByRole("link", { name: "Report a problem", hidden: true }).getAttribute("href")).toBe("https://piloo.site/#contacts");
    expect(storage.stores.books.size).toBe(0);
  });

  it("finds their figure in gold on the cover with its title, and the ways to open it", async () => {
    await kept("Summer");
    render(<Stage />);
    await waitFor(() => expect(inDock("Start a new book")).not.toBeNull());
    expect(onCover()).toBe("Summer");
    expect(document.documentElement.dataset.figure).toBe("gold");
    expect(document.querySelectorAll("[data-gold] .gold-star")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /^Star / })).toBeNull();
    // Cover and dock say the same, and both say which book.
    for (const open of screen.getAllByRole("button", { name: "Open the book" })) {
      expect(document.getElementById(open.getAttribute("aria-describedby")!)!.textContent).toBe("Summer");
    }
    expect(inDock("Open the book")!.textContent).toBe("Open");
    // The title is typed in the open book alone.
    expect(screen.queryByRole("button", { name: "Title" })).toBeNull();
    // Kept beside the book for the next first paint, as numbers only.
    expect(JSON.parse(localStorage.getItem("asterism.figure")!)).toEqual([
      figure.stars.flatMap(({ x, y }) => [x, y]),
      [0, 1, 1, 2],
    ]);
  });

  it("is shown the stars when the database holds no figure, whatever else was kept", async () => {
    localStorage.setItem("asterism.figure", "[[1,2,3,4,5,6],[0,1,1,2]]");
    document.documentElement.dataset.figure = "gold";
    render(<Stage />);
    await waitFor(() => expect(localStorage.getItem("asterism.figure")).toBeNull());
    expect(document.documentElement.dataset.figure).toBeUndefined();
    expect(screen.getAllByRole("button", { name: /^Star / })).toHaveLength(16);
  });
});

describe("joining the stars", () => {
  it("counts them, and offers to open the book from the third", async () => {
    render(<Stage />);
    await read();
    expect(count()).toBe("");
    join(1);
    expect(count()).toBe("1 star joined.");
    expect(screen.getByText("Two more stars.")).toBeDefined();
    expect(button("Take back")).toBeDefined();
    join(5);
    expect(screen.getByText("One more star.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Open the book" })).toBeNull();
    join(8);
    expect(count()).toBe("3 stars joined.");
    expect(openButton()).toBeDefined();
    expect(screen.queryByText("One more star.")).toBeNull();
  });

  it("takes the last step back by its button and by Backspace", async () => {
    render(<Stage />);
    await read();
    join(1, 5, 8);
    fireEvent.click(button("Take back"));
    expect(count()).toBe("2 stars joined.");
    fireEvent.keyDown(star(1), { key: "Backspace" });
    fireEvent.keyDown(star(1), { key: "Backspace" });
    expect(count()).toBe("No star joined.");
    expect(screen.getByText("Join the stars to open it.")).toBeDefined();
    expect(inDock("Take back")).toBeNull();
  });

  it("opens the book with the figure finished, which is kept from then on", async () => {
    render(<Stage />);
    await read();
    join(1, 5, 8);
    fireEvent.click(openButton());
    await waitFor(() => expect(openBook()?.getAttribute("data-live")).toBe("true"));
    await waitFor(async () => {
      const loaded = await storage.loadBook();
      expect(loaded.ok && loaded.value?.constellation).toEqual(figure);
      expect(loaded.ok && loaded.value?.pages).toHaveLength(12);
    });
    expect(localStorage.getItem("asterism.figure")).not.toBeNull();
    await act(async () => fireEvent.click(button("Close the book")));
    await faded();
    // Gold, and the one button now: the book is opened by it from here on.
    expect(document.documentElement.dataset.figure).toBe("gold");
    // The focus is moved by an effect, which may run after the open book is out of the page.
    await waitFor(() => expect(document.activeElement).toBe(openButton()));
    expect(inDock("Start a new book")).not.toBeNull();
    // The dock opens it as the cover does.
    await act(async () => fireEvent.click(inDock("Open the book")!));
    await waitFor(() => expect(openBook()?.getAttribute("data-live")).toBe("true"));
  });

  it("keeps a figure that was finished when Back is taken during the wave", async () => {
    document.documentElement.style.setProperty("--duration-gilding", ".3s");
    render(<Stage />);
    await read();
    join(1, 5, 8);
    fireEvent.click(openButton());
    act(() => window.history.back());
    await waitFor(() => expect(document.documentElement.dataset.figure).toBe("gold"));
    await waitFor(async () => {
      const loaded = await storage.loadBook();
      expect(loaded.ok && loaded.value?.constellation).toEqual(figure);
    });
    // The wave's end finds the way back taken: the book stays closed.
    await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
    expect(openBook()).toBeNull();
    document.documentElement.style.removeProperty("--duration-gilding");
  });

  it("leaves the figure as thread when another tab takes the book in between", async () => {
    render(<Stage />);
    await read();
    const release = await locks.take("asterism.book");
    join(1, 5, 8);
    fireEvent.click(openButton());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Your book is open in another tab. Fill it there."));
    expect(openBook()).toBeNull();
    // The wave ends, and the gold goes with it: the thread is as it was.
    await waitFor(() => expect(document.documentElement.dataset.figure).toBeUndefined());
    expect(count()).toBe("3 stars joined.");
    expect(localStorage.getItem("asterism.figure")).toBeNull();
    await waitFor(() => expect(window.history.state?.asterism).not.toBe("book"));
    // The other tab closes: the view goes by itself, and the figure can be taken up again.
    await act(async () => release!());
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(openButton()).toBeDefined();
  });
});

describe("the closed book", () => {
  it("opens at the page last left, as a step Back leads out of", async () => {
    await kept("Summer");
    render(<Stage />);
    await open();
    expect(screen.getByRole("status", { name: /^Page/ }).getAttribute("aria-label")).toBe("Page 5–6 of 12");
    expect(window.history.state?.asterism).toBe("book");
    expect(document.querySelector("main")!.hasAttribute("inert")).toBe(true);
  });

  it("is closed again by the close button, with the keyboard back on it", async () => {
    await kept("");
    render(<Stage />);
    await open();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close the book" })));
    await faded();
    await waitFor(() => expect(document.activeElement).toBe(openButton()));
    expect(document.querySelector("main")!.hasAttribute("inert")).toBe(false);
  });

  it("is closed again by the browser's Back button, with what was being written kept", async () => {
    await kept("", 0);
    render(<Stage />);
    await open();
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox", { name: "Text" }), { target: { value: "Sea air" } });
    act(() => window.history.back());
    await faded();
    await waitFor(async () => {
      const loaded = await storage.loadBook();
      expect(loaded.ok && loaded.value?.pages[0].items.map((item) => item.kind === "text" && item.text)).toEqual(["Sea air"]);
    });
  });

  it("is where a reload with the book open lands, with no empty step behind it", async () => {
    window.history.pushState({ asterism: "book" }, "");
    render(<Stage />);
    await waitFor(() => expect(window.history.state?.asterism).not.toBe("book"));
    expect(openBook()).toBeNull();
  });
});

describe("a book open in another tab", () => {
  it("is said under the closed book, with nothing to press on it, and gives way by itself", async () => {
    await kept("Summer");
    const release = await locks.take("asterism.book");
    render(<Stage />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Your book is open in another tab. Fill it there."));
    // The book stays in view, out of reach, and the dock offers nothing that would be refused.
    expect(onCover()).toBe("Summer");
    expect(document.querySelector(".closed-book")!.hasAttribute("inert")).toBe(true);
    expect(inDock("Open the book")).toBeNull();
    expect(inDock("Start a new book")).toBeNull();
    await act(async () => release!());
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(document.querySelector(".closed-book")!.hasAttribute("inert")).toBe(false);
    await open();
  });
});

describe("the sky round the closed book", () => {
  it("says nothing of how full the book is, and removes the count once kept for that", async () => {
    localStorage.setItem("asterism.stars", "3");
    await kept("");
    render(<Stage />);
    await waitFor(() => expect(openButton()).toBeDefined());
    expect(screen.queryByText(/filled page/)).toBeNull();
    expect(localStorage.getItem("asterism.stars")).toBeNull();
    expect(document.querySelector("script")).toBeNull();
  });

  it("holds still while stars are joined, and goes on when they are taken back", async () => {
    render(<Stage />);
    await read();
    expect(sky.hold).toHaveBeenLastCalledWith(false);
    join(1);
    expect(sky.hold).toHaveBeenLastCalledWith(true);
    fireEvent.click(button("Take back"));
    expect(sky.hold).toHaveBeenLastCalledWith(false);
  });
});

describe("a book that cannot be read", () => {
  it("is said, offers nothing to open, and gives way to a new one when asked", async () => {
    await kept("Summer");
    storage.stores.books.set("id0", { id: "id0", title: 7 } as never);
    render(<Stage />);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Your book can't be read. Nothing was deleted."));
    expect(inDock("Open the book")).toBeNull();
    expect(document.querySelector(".closed-book")!.hasAttribute("inert")).toBe(true);
    // Said in the view, which cannot be put away and leave the visitor with nothing to do.
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();
    expect(storage.stores.books.size).toBe(1);
    await act(async () => fireEvent.click(inDock("Start a new one")!));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    // An unopened book: it has its stars, and the keyboard is on them. The old record stays.
    expect(screen.getAllByRole("button", { name: /^Star / })).toHaveLength(16);
    await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^Star /));
    expect(storage.stores.books.get("id0")).toEqual({ id: "id0", title: 7 });
  });
});
