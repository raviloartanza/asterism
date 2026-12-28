// @vitest-environment jsdom
/**
 * The one dock (DESIGN.md, Layout: the dock): what it holds before each thing the visitor may
 * have before them, where the keyboard goes as it changes, and the title typed on the cover.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { constellationOf, NO_FIGURE, step } from "@/book/constellation";
import { newBook } from "@/book/new";
import { recordOf } from "@/book/record";
import { createMemoryStorage } from "@/storage/memory";
import { createMemoryLocks } from "@/store/memory-locks";
import { Stage } from "./stage";

vi.mock("@/page/typefaces", () => ({
  fontOf: () => "400 28px serif",
  loadTypeface: () => Promise.resolve(),
}));
vi.mock("./use-scene", () => ({ useScene: () => ({ scene: null, graphics: "none" }) }));

let storage = createMemoryStorage();
let locks = createMemoryLocks();
vi.mock("@/storage/indexed-db", () => ({ createIndexedStorage: () => storage }));
vi.mock("@/store/locks", () => ({ createLocks: () => locks }));
const sky = { show: vi.fn(), light: vi.fn(), hold: vi.fn(), dim: vi.fn(), busy: vi.fn(), wave: vi.fn(), dispose: vi.fn() };
vi.mock("@/sky/sky", () => ({ createSky: () => sky }));

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  // jsdom has the dialog and not what makes it modal.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
});
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
beforeEach(() => {
  storage = createMemoryStorage();
  locks = createMemoryLocks();
  window.history.replaceState(null, "");
  localStorage.clear();
  delete document.documentElement.dataset.figure;
  document.documentElement.removeAttribute("data-sky-still");
});
afterEach(cleanup);

const figure = constellationOf([0, 4, 7].reduce(step, NO_FIGURE));

async function kept(title = "Summer") {
  let next = 0;
  const book = newBook({ title, now: 1, makeId: () => `id${next++}` });
  book.constellation = figure;
  book.mostFilledPages = 1;
  await storage.saveBook({ ...recordOf(book), lastPage: 0 }, book.pages);
}

const dock = () => screen.getByRole("toolbar", { name: "Tools" });
/** The names of the pieces in the dock, as a screen reader hears them, in their order. */
const pieces = () =>
  [...within(dock()).queryAllByRole("button"), ...within(dock()).queryAllByRole("link")]
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .map((piece) => piece.getAttribute("aria-label") ?? piece.textContent);
const piece = (name: string) => within(dock()).getByRole<HTMLButtonElement>("button", { name });
const star = (number: number) =>
  screen.getByRole("button", { name: (name) => name.startsWith(`Star ${number},`) });
const join = (...numbers: number[]) => numbers.forEach((number) => fireEvent.click(star(number)));
const onCover = () => document.querySelector(".closed-book-title")!.textContent;
const openBook = () => screen.queryByRole("region", { name: "Open book" });
const press = async (name: string) => {
  const found = piece(name);
  found.focus();
  await act(async () => fireEvent.click(found));
};
const gold = async (title = "Summer") => {
  await kept(title);
  render(<Stage />);
  await waitFor(() => expect(piece("Title")).toBeDefined());
};
const open = async () => {
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Open the book" })));
  await waitFor(() => expect(openBook()?.getAttribute("data-live")).toBe("true"));
};
const unread = () => waitFor(() => expect(within(dock()).queryByRole("button", { name: "Title" })).toBeNull());

describe("the dock", () => {
  it("holds, for a book never opened, the way to a figure, the sky, the theme, and the report", async () => {
    render(<Stage />);
    await unread();
    expect(pieces()).toEqual(["Draw one for me", "Hold the sky still", "Theme", "Report a problem"]);
  });

  it("holds Take back from the first star joined by hand, and Open the book from the third", async () => {
    render(<Stage />);
    await unread();
    join(1);
    expect(pieces()).toEqual(["Take back", "Hold the sky still", "Theme", "Report a problem"]);
    join(5, 8);
    expect(pieces()).toEqual(["Take back", "Open the book", "Hold the sky still", "Theme", "Report a problem"]);
    expect(piece("Open the book").dataset.variant).toBe("primary");
  });

  it("holds, for a closed book with its gold, its title, a new book, and the rest", async () => {
    await gold();
    expect(pieces()).toEqual(["Title", "New book", "Hold the sky still", "Theme", "Report a problem"]);
    // The title is on the cover, and no field stands under the book.
    expect(onCover()).toBe("Summer");
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
  });

  it("holds, for an open book, the tools that work, the page buttons, and the sky", async () => {
    await gold();
    await open();
    await waitFor(() => expect(pieces()).toContain("Write"));
    expect(pieces()).toEqual(["Write", "Paper", "Pages", "Previous page", "Next page", "Hold the sky still"]);
    expect(within(dock()).getByRole("status").textContent).toMatch(/of 12/);
  });

  it("goes back to the closed book's pieces as the book is closed", async () => {
    await gold();
    await open();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close the book" })));
    await waitFor(() => expect(pieces()).toEqual(["Title", "New book", "Hold the sky still", "Theme", "Report a problem"]));
  });

  it("holds the sky still and lets it go", async () => {
    render(<Stage />);
    await unread();
    await press("Hold the sky still");
    expect(document.documentElement.hasAttribute("data-sky-still")).toBe(true);
    expect(piece("Let the sky move")).toBeDefined();
  });

  it("opens the three theme modes from Theme, and applies the one taken", async () => {
    render(<Stage />);
    await unread();
    await press("Theme");
    const modes = screen.getByRole("group", { name: "Theme mode", hidden: true });
    expect(within(modes).getAllByRole("radio", { hidden: true })).toHaveLength(3);
    await act(async () => fireEvent.click(within(modes).getByRole("radio", { name: "Light", hidden: true })));
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("leads to us by its report", async () => {
    render(<Stage />);
    await unread();
    const report = within(dock()).getByRole("link", { name: "Report a problem" });
    expect(report.getAttribute("href")).toBe("https://piloo.site/#contacts");
    expect(report.textContent).toBe("Report");
  });

  it("asks before a new book takes this one's place", async () => {
    await gold();
    await press("New book");
    expect(screen.getByRole("heading", { name: "Start a new book?" })).toBeDefined();
  });

  /**
   * A layout of its own, which jsdom has not: the plate and what lies on it are as wide as the
   * pieces to be seen in the dock. Gives what was animated, and takes itself away.
   */
  const laidOut = () => {
    const eased: Keyframe[][] = [];
    const slid: Keyframe[][] = [];
    const timed: unknown[] = [];
    const seen = (part: Element) =>
      !part.closest("[hidden]") && !(document.documentElement.dataset.sky === "none" && part.matches(".sky-hold"));
    const wide = function (this: HTMLElement) {
      const body = this.matches(".dock-body, .dock-plate") ? this.parentElement!.querySelector(".dock-body")! : null;
      return body ? 100 * [...body.querySelectorAll("[data-piece]")].filter(seen).length : 0;
    };
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth")!;
    Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: wide });
    HTMLElement.prototype.checkVisibility = function (this: HTMLElement) {
      return seen(this);
    };
    HTMLElement.prototype.getAnimations = () => [];
    HTMLElement.prototype.animate = function (this: HTMLElement, frames, how) {
      if (this.matches(".dock-plate")) {
        eased.push(frames as Keyframe[]);
        timed.push(how);
      } else if ((frames as Keyframe[]).some((frame) => frame.translate)) slid.push(frames as Keyframe[]);
      return { finished: Promise.resolve(), cancel: () => {} } as unknown as Animation;
    };
    const restore = () => {
      cleanup();
      delete document.documentElement.dataset.sky;
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", width);
      delete (HTMLElement.prototype as Partial<HTMLElement>).checkVisibility;
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
      delete (HTMLElement.prototype as Partial<HTMLElement>).getAnimations;
    };
    return { eased, slid, timed, restore };
  };
  const bodyWidth = () => document.querySelector<HTMLElement>(".dock-body")!.offsetWidth;

  it("eases its plate from the width it had to the width it takes", async () => {
    const { eased, slid, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      join(1, 5);
      const had = bodyWidth();
      join(8);
      const takes = bodyWidth();
      expect(takes).toBeGreaterThan(had);
      await waitFor(() => expect(eased.length).toBeGreaterThan(0));
      expect(eased.at(-1)!.map((frame) => frame.width)).toEqual([`${had}px`, `${takes}px`]);
      expect(slid.length).toBeGreaterThan(0);
    } finally {
      restore();
    }
  });

  // A piece on its way from its old place would reach past a dock that lies in the page, and a
  // phone zooms out to hold whatever reaches past it.
  it("slides nothing where it lies after the page", async () => {
    const { eased, slid, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      join(1, 5);
      dock().setAttribute("data-flows", "");
      slid.length = 0;
      eased.length = 0;
      join(8);
      await waitFor(() => expect(eased.length).toBeGreaterThan(0));
      expect(slid).toEqual([]);
    } finally {
      restore();
    }
  });

  // The built page writes a token's "400ms" as ".4s".
  it.each(["400ms", ".4s"])("takes its time and curve from the tokens, written %s", async (written) => {
    const { timed, restore } = laidOut();
    const tokens = document.documentElement.style;
    tokens.setProperty("--duration-panel-open", written);
    tokens.setProperty("--ease-panel-open", "linear");
    try {
      render(<Stage />);
      await unread();
      join(1, 5);
      await waitFor(() => expect(timed.length).toBeGreaterThan(0));
      expect(timed.at(-1)).toEqual({ duration: 400, easing: "linear" });
    } finally {
      tokens.removeProperty("--duration-panel-open");
      tokens.removeProperty("--ease-panel-open");
      restore();
    }
  });

  // A sky gives up on a device with no frame to spare: the dock is not moved through that, and
  // the next change starts from where the pieces then stand.
  it("eases nothing as the sky gives up, and starts the next change from where it stands then", async () => {
    const { eased, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      const frame = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
      join(1, 5);
      // The dock hears of a change just after it: let that of the stars pass first.
      await frame();
      eased.length = 0;
      document.documentElement.dataset.sky = "none";
      await frame();
      expect(eased).toEqual([]);
      const had = bodyWidth();
      join(8);
      await waitFor(() => expect(eased.length).toBeGreaterThan(0));
      expect(eased.at(-1)!.map((frame) => frame.width)).toEqual([`${had}px`, `${bodyWidth()}px`]);
    } finally {
      restore();
    }
  });

  it("goes along its pieces by the arrows", async () => {
    await gold();
    piece("Title").focus();
    fireEvent.keyDown(piece("Title"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(piece("New book"));
    fireEvent.keyDown(piece("New book"), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(piece("Title"));
    fireEvent.keyDown(piece("Title"), { key: "End" });
    expect(document.activeElement).toBe(within(dock()).getByRole("link", { name: "Report a problem" }));
  });
});

describe("the keyboard", () => {
  it("turns the page by the arrows on the page buttons, and stays on them", async () => {
    await gold();
    await open();
    await waitFor(() => expect(piece("Next page")).toBeDefined());
    const where = () => within(dock()).getByRole("status").getAttribute("aria-label");
    await press("Next page");
    const second = where();
    await act(async () => fireEvent.keyDown(piece("Next page"), { key: "ArrowRight" }));
    await waitFor(() => expect(where()).not.toBe(second));
    expect(document.activeElement).toBe(piece("Next page"));
  });

  it("goes to a neighbour when its piece disables itself", async () => {
    await gold();
    await open();
    await waitFor(() => expect(piece("Next page")).toBeDefined());
    // To the last pair of pages: nothing is left to turn to.
    for (let turn = 0; turn < 8 && !piece("Next page").disabled; turn++) await press("Next page");
    await waitFor(() => expect(piece("Next page").disabled).toBe(true));
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
    await waitFor(() => expect(document.activeElement).not.toBe(piece("Next page")));
    expect(dock().contains(document.activeElement)).toBe(true);
  });

  it("goes to a neighbour when Open the book has no figure left to open", async () => {
    render(<Stage />);
    await unread();
    join(1, 5, 8);
    piece("Open the book").focus();
    fireEvent.keyDown(piece("Open the book"), { key: "Backspace" });
    await waitFor(() => expect(piece("Open the book").disabled).toBe(true));
    await waitFor(() => expect(dock().contains(document.activeElement)).toBe(true));
    expect(document.activeElement).not.toBe(piece("Open the book"));
  });
});

describe("the title typed on the cover", () => {
  const field = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Title" });
  const typing = () => screen.queryByRole("textbox", { name: "Title" });

  it("is opened by Title, with only Done in the dock", async () => {
    await gold();
    await press("Title");
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("Summer");
    expect(field().maxLength).toBe(60);
    expect(pieces()).toEqual(["Done"]);
  });

  it("stands on the cover as it is typed, and is kept", async () => {
    await gold();
    await press("Title");
    await act(async () => fireEvent.change(field(), { target: { value: "Winter in Kyoto" } }));
    await waitFor(() => expect(onCover()).toBe("Winter in Kyoto"));
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(typing()).toBeNull();
    await waitFor(async () => {
      const loaded = await storage.loadBook();
      expect(loaded.ok && loaded.value?.title).toBe("Winter in Kyoto");
    });
    cleanup();
    render(<Stage />);
    await waitFor(() => expect(onCover()).toBe("Winter in Kyoto"));
  });

  it.each(["Enter", "Escape"])("ends at %s, and the keyboard goes back to Title", async (key) => {
    await gold();
    await press("Title");
    await act(async () => fireEvent.keyDown(field(), { key }));
    expect(typing()).toBeNull();
    expect(document.activeElement).toBe(piece("Title"));
  });

  it("ends at Done", async () => {
    await gold();
    await press("Title");
    await press("Done");
    expect(typing()).toBeNull();
    expect(document.activeElement).toBe(piece("Title"));
  });

  it("ends at a press elsewhere, which does nothing else", async () => {
    await gold();
    await press("Title");
    await act(async () => fireEvent.pointerDown(document.body));
    expect(typing()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open the book" }));
    expect(openBook()).toBeNull();
    // The press is over: the next click is the visitor's again.
    fireEvent.pointerUp(document.body);
    await act(() => new Promise((next) => setTimeout(next)));
  });

  it("takes no line break, also from what is pasted", async () => {
    await gold();
    await press("Title");
    await act(async () => fireEvent.change(field(), { target: { value: "Sea\nair" } }));
    expect(field().value).toBe("Sea air");
  });
});

describe("every control", () => {
  it("has a name", async () => {
    await gold();
    await open();
    await waitFor(() => expect(pieces()).toContain("Write"));
    for (const control of document.querySelectorAll("button, a[href], input, textarea")) {
      const name =
        control.getAttribute("aria-label") ||
        control.textContent?.trim() ||
        control.closest("label")?.textContent?.trim();
      expect(name, control.outerHTML).toBeTruthy();
    }
  });
});
