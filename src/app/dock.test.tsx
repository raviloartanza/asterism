// @vitest-environment jsdom
/**
 * The one dock (DESIGN.md, Layout: the dock): what it holds before each thing the visitor may
 * have before them, and where the keyboard goes as it changes.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { constellationOf, NO_FIGURE, step } from "@/book/constellation";
import { newBook } from "@/book/new";
import { recordOf } from "@/book/record";
import { createMemoryStorage } from "@/storage/memory";
import { createMemoryLocks } from "@/store/memory-locks";
import { Dock } from "@/ui/dock";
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
const sky = { hold: vi.fn(), dim: vi.fn(), busy: vi.fn(), vacate: vi.fn(), wave: vi.fn(), waves: vi.fn(), dispose: vi.fn() };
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
/** The hairlines and the pieces to be seen, in their order: "|" for a line. */
const laid = () =>
  [...dock().querySelectorAll<HTMLElement>("[data-piece]")]
    .filter((part) => !part.closest("[hidden]"))
    .map((part) => (part.matches(".groove") ? "|" : part.textContent))
    .join(" ");
const openBook = () => screen.queryByRole("region", { name: "Open book" });
const press = async (name: string) => {
  const found = piece(name);
  found.focus();
  await act(async () => fireEvent.click(found));
};
const gold = async (title = "Summer") => {
  await kept(title);
  render(<Stage />);
  await waitFor(() => expect(piece("Start a new book")).toBeDefined());
};
const open = async () => {
  await act(async () => fireEvent.click(piece("Open the book")));
  await waitFor(() => expect(openBook()?.getAttribute("data-live")).toBe("true"));
};
const unread = () => waitFor(() => expect(within(dock()).queryByRole("button", { name: "Start a new book" })).toBeNull());

describe("the dock", () => {
  it("holds, for a book never opened, only the sky, the theme, and the report", async () => {
    render(<Stage />);
    await unread();
    expect(pieces()).toEqual(["Hold the sky still", "Theme", "Report a problem"]);
    // No line stands at an end of the dock.
    expect(laid()).toBe("Sky Theme Report");
  });

  it("holds Take back from the first star joined, and Open before it from the third", async () => {
    render(<Stage />);
    await unread();
    join(1);
    expect(pieces()).toEqual(["Take back", "Hold the sky still", "Theme", "Report a problem"]);
    expect(laid()).toBe("Take back | Sky Theme Report");
    join(5, 8);
    expect(pieces()).toEqual(["Open the book", "Take back", "Hold the sky still", "Theme", "Report a problem"]);
    expect(laid()).toBe("Open Take back | Sky Theme Report");
    expect(piece("Open the book").dataset.variant).toBe("primary");
    // Two stars are no figure: it goes, not waits.
    await press("Take back");
    expect(within(dock()).queryByRole("button", { name: "Open the book" })).toBeNull();
  });

  it("holds, for a closed book with its gold, Open, a new book, and the rest", async () => {
    await gold();
    expect(pieces()).toEqual(["Open the book", "Start a new book", "Hold the sky still", "Theme", "Report a problem"]);
    expect(laid()).toBe("Open | New | Sky Theme Report");
    expect(piece("Open the book").dataset.variant).toBe("primary");
    expect(onCover()).toBe("Summer");
    // The title is typed above the open book, and only there.
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
    await open();
  });

  it("holds, for an open book, the tools of the hand and the page buttons; Sky is at the foot of the rail", async () => {
    await gold();
    await open();
    await waitFor(() => expect(pieces()).toContain("Write"));
    expect(pieces()).toEqual(["Select", "Write", "Draw", "Previous page", "Next page"]);
    expect(within(dock()).getByRole("status").textContent).toMatch(/of 12/);
    expect(within(screen.getByRole("toolbar", { name: "Sections" })).getByRole("button", { name: "Hold the sky still" })).toBeDefined();
  });

  it("is one stop for the Tab key, at the piece in use", async () => {
    await gold();
    await open();
    await waitFor(() => expect(pieces()).toContain("Write"));
    const stops = () => within(dock()).getAllByRole("button").filter((one) => one.tabIndex === 0);
    await waitFor(() => expect(stops()).toEqual([piece("Select")]));
  });

  it("reaches each piece of the closed book by the Tab key, also after the book was open", async () => {
    await gold();
    const stops = () => within(dock()).getAllByRole("button").map((one) => one.tabIndex);
    await waitFor(() => expect(stops().length).toBeGreaterThan(1));
    expect(new Set(stops())).toEqual(new Set([0]));
    await open();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close the book" })));
    await waitFor(() => expect(pieces()).toContain("Open the book"));
    expect(new Set(stops())).toEqual(new Set([0]));
  });

  it("goes back to the closed book's pieces as the book is closed", async () => {
    await gold();
    await open();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close the book" })));
    await waitFor(() =>
      expect(pieces()).toEqual(["Open the book", "Start a new book", "Hold the sky still", "Theme", "Report a problem"]),
    );
  });

  it("holds the sky still and lets it go", async () => {
    render(<Stage />);
    await unread();
    await press("Hold the sky still");
    expect(document.documentElement.hasAttribute("data-sky-still")).toBe(true);
    expect(piece("Let the sky move")).toBeDefined();
  });

  const modes = () => screen.getByRole("group", { name: "Theme mode" });
  const mode = (name: string) => within(modes()).getByRole<HTMLInputElement>("radio", { name });
  const chosen = () => screen.queryByRole("group", { name: "Theme mode" });
  /** The time the dock stays after a mode is taken: tokens.css, which jsdom does not load. */
  const withChoice = async (run: () => Promise<void>) => {
    const tokens = document.documentElement.style;
    tokens.setProperty("--duration-choice", "400ms");
    try {
      await run();
    } finally {
      tokens.removeProperty("--duration-choice");
    }
  };
  const theming = async () => {
    render(<Stage />);
    await unread();
    await press("Theme");
  };

  it("becomes the three theme modes at Theme, the keyboard on the one in use", async () => {
    await theming();
    expect(within(modes()).getAllByRole("radio")).toHaveLength(3);
    expect(document.activeElement).toBe(mode("Dark"));
    // They are pieces of the dock itself, in its own change, and nothing opens over it.
    expect(dock().contains(modes())).toBe(true);
    expect(modes().querySelectorAll("[data-piece]")).toHaveLength(3);
    expect(document.querySelector("[popover]:not(.tip)")).toBeNull();
    expect(within(dock()).queryByRole("button", { name: "Theme" })).toBeNull();
  });

  it("takes the mode that is pressed, and is as it was 400 ms later", async () => {
    await theming();
    await withChoice(async () => {
      await act(async () => fireEvent.click(mode("Light"), { detail: 1 }));
      expect(document.documentElement.dataset.theme).toBe("light");
      expect(chosen()).not.toBeNull();
      await waitFor(() => expect(chosen()).toBeNull(), { timeout: 2000 });
      expect(document.activeElement).toBe(piece("Theme"));
    });
  });

  it("is as it was after a press on the mode already in use", async () => {
    await theming();
    await act(async () => fireEvent.click(mode("Dark"), { detail: 1 }));
    await waitFor(() => expect(chosen()).toBeNull());
  });

  it("stays while the arrows choose, and ends at Enter or Space", async () => {
    for (const key of ["Enter", " "]) {
      await theming();
      fireEvent.keyDown(mode("Dark"), { key: "ArrowLeft" });
      // As a browser does it: the arrow moves to the next of the group and clicks it.
      await act(async () => fireEvent.click(mode("Light")));
      expect(document.documentElement.dataset.theme).toBe("light");
      await act(() => new Promise((done) => setTimeout(done, 20)));
      expect(chosen()).not.toBeNull();
      await act(async () => fireEvent.keyDown(mode("Light"), { key }));
      await waitFor(() => expect(chosen()).toBeNull());
      expect(document.activeElement).toBe(piece("Theme"));
      cleanup();
      localStorage.clear();
    }
  });

  it("is brought back by a press anywhere else, which does nothing more", async () => {
    await gold();
    await press("Theme");
    const book = document.querySelector<HTMLButtonElement>(".cover-open")!;
    let down = true;
    await act(async () => void (down = fireEvent.pointerDown(book)));
    // Refused, so that neither the focus nor anything under it hears of it.
    expect(down).toBe(false);
    await act(async () => void fireEvent.click(book));
    fireEvent.pointerUp(book);
    expect(chosen()).toBeNull();
    expect(openBook()).toBeNull();
    expect(document.activeElement).toBe(piece("Theme"));
    // The press after it is the visitor's again.
    await act(() => new Promise((done) => setTimeout(done, 20)));
    await open();
  });

  it("is brought back by a press on the plate itself", async () => {
    await theming();
    await act(async () => void fireEvent.pointerDown(document.querySelector(".dock-body")!));
    fireEvent.pointerUp(window);
    expect(chosen()).toBeNull();
  });

  it("joins no star by the press that brings it back", async () => {
    await theming();
    await act(async () => void fireEvent.pointerDown(star(1)));
    await act(async () => void fireEvent.click(star(1)));
    fireEvent.pointerUp(star(1));
    expect(chosen()).toBeNull();
    expect(pieces()).not.toContain("Take back");
  });

  it("is brought back by Escape, and by the keyboard leaving it", async () => {
    await theming();
    await act(async () => void fireEvent.keyDown(mode("Dark"), { key: "Escape" }));
    expect(chosen()).toBeNull();
    expect(document.activeElement).toBe(piece("Theme"));
    await press("Theme");
    const away = screen.getByRole<HTMLButtonElement>("button", { name: (name) => name.startsWith("Star 1,") });
    await act(async () => away.focus());
    expect(chosen()).toBeNull();
    expect(document.activeElement).toBe(away);
  });

  it("stands in a landmark of its own", async () => {
    render(<Stage />);
    await unread();
    expect(screen.getByRole("region", { name: "Dock" }).contains(dock())).toBe(true);
  });

  it("leads to us by its report", async () => {
    render(<Stage />);
    await unread();
    const report = within(dock()).getByRole("link", { name: "Report a problem" });
    expect(report.getAttribute("href")).toBe("https://piloo.site/#contacts");
    expect(report.textContent).toBe("Report");
  });

  it("calls a new book New, and says to a screen reader what it does", async () => {
    await gold();
    expect(piece("Start a new book").textContent).toBe("New");
  });

  it("asks before a new book takes this one's place", async () => {
    await gold();
    await press("Start a new book");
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
    const cut: { of: string; frames: Keyframe[] }[] = [];
    let each = 100;
    const stretch = (to: number) => (each = to);
    // As the styles have it: the sky's piece goes with the sky, and the three theme modes put
    // the others away.
    const seen = (part: Element) =>
      !part.closest("[hidden]") &&
      !(document.documentElement.dataset.sky === "none" && part.matches(".sky-hold")) &&
      !(!part.closest(".theme-modes") && part.closest(".dock-body")?.querySelector(":scope > .theme-modes"));
    const wide = function (this: HTMLElement) {
      const body = this.matches(".dock-body, .dock-plate") ? this.parentElement!.querySelector(".dock-body")! : null;
      return body ? each * [...body.querySelectorAll("[data-piece]")].filter(seen).length : 0;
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
      } else if ((frames as Keyframe[]).some((frame) => frame.clipPath)) {
        cut.push({ of: this.className, frames: frames as Keyframe[] });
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
    return { eased, slid, timed, cut, stretch, restore };
  };
  const bodyWidth = () => document.querySelector<HTMLElement>(".dock-body")!.offsetWidth;

  it("eases its plate from the width it had to the width it takes", async () => {
    const { eased, slid, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      join(1, 5);
      // The dock hears of what changed once the act is over.
      await act(async () => {});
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

  // A height that changes may come with a width the styles are still bringing about, as when the
  // book opens on a phone: a plate given that width would stop short of it, and jump.
  it("eases only what has changed, and leaves the rest to its styles", async () => {
    const { eased, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      join(1, 5);
      await act(async () => {});
      eased.length = 0;
      join(8);
      await waitFor(() => expect(eased.length).toBeGreaterThan(0));
      expect(eased.at(-1)!.map((frame) => Object.keys(frame))).toEqual([["width"], ["width"]]);
    } finally {
      restore();
    }
  });

  it.each([
    ["grows", [1, 5], [8]],
    ["shrinks", [1, 5, 8], []],
  ])("shows nothing past the plate's edge while it %s", async (way, first, then) => {
    const { eased, cut, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      join(...first);
      // The dock hears of what changed once the act is over.
      await act(async () => {});
      const had = bodyWidth();
      cut.length = 0;
      eased.length = 0;
      if (way === "grows") join(...then);
      else await press("Theme");
      const takes = bodyWidth();
      expect(way === "grows" ? takes > had : takes < had).toBe(true);
      await waitFor(() => expect(cut.length).toBeGreaterThan(1));
      // What is laid as it is to stand, and what fades where it stood: both are cut at the
      // plate's own edge, frame for frame.
      const frames = [{ clipPath: `inset(0px ${(takes - had) / 2}px 0px)` }, { clipPath: "inset(0px 0px 0px)" }];
      expect(cut.map((one) => one.of).sort()).toEqual(["dock-body", "dock-ghosts"]);
      for (const one of cut) expect(one.frames).toEqual(frames);
      expect(eased.at(-1)!.map((frame) => frame.width)).toEqual([`${had}px`, `${takes}px`]);
    } finally {
      restore();
    }
  });

  // In a low window the dock stands upright, and it is the middle of its right edge that holds
  // still (editor.css).
  it("is cut at the edge of an upright dock, whose right edge holds still", async () => {
    const { cut, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      join(1, 5);
      await act(async () => {});
      document.querySelector<HTMLElement>(".dock-body")!.style.flexDirection = "column";
      const had = bodyWidth();
      cut.length = 0;
      join(8);
      const takes = bodyWidth();
      await waitFor(() => expect(cut.length).toBeGreaterThan(1));
      const frames = [{ clipPath: `inset(0px 0px 0px ${takes - had}px)` }, { clipPath: "inset(0px 0px 0px 0px)" }];
      for (const one of cut) expect(one.frames).toEqual(frames);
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
      await act(async () => {});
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

  // A style sheet that comes late, or a width on its way, changes the dock's size with nothing
  // added or taken away: it is read again, so that the next change eases from how it stands.
  it("eases from the size its styles alone have brought it to", async () => {
    const heard: (() => void)[] = [];
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly tell: () => void) {}
        observe(part: Element) {
          if (part.classList.contains("dock-body")) heard.push(this.tell);
        }
        disconnect() {}
      },
    );
    const { eased, stretch, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      join(1, 5);
      await act(async () => {});
      stretch(120);
      act(() => heard.forEach((tell) => tell()));
      const had = bodyWidth();
      eased.length = 0;
      join(8);
      await waitFor(() => expect(eased.length).toBeGreaterThan(0));
      expect(eased.at(-1)![0].width).toBe(`${had}px`);
    } finally {
      restore();
      vi.unstubAllGlobals();
    }
  });

  it("eases as well when the sky gives up and its piece goes", async () => {
    const { eased, restore } = laidOut();
    try {
      render(<Stage />);
      await unread();
      const had = bodyWidth();
      eased.length = 0;
      document.documentElement.dataset.sky = "none";
      await waitFor(() => expect(eased.length).toBeGreaterThan(0));
      expect(eased.at(-1)!.map((frame) => frame.width)).toEqual([`${had}px`, `${had - 100}px`]);
    } finally {
      restore();
    }
  });

  it("goes along its pieces by the arrows", async () => {
    await gold();
    piece("Open the book").focus();
    fireEvent.keyDown(piece("Open the book"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(piece("Start a new book"));
    fireEvent.keyDown(piece("Start a new book"), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(piece("Open the book"));
    fireEvent.keyDown(piece("Open the book"), { key: "End" });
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

  it("goes to Take back as Open goes with the third star taken back", async () => {
    render(<Stage />);
    await unread();
    join(1, 5, 8);
    piece("Open the book").focus();
    await act(async () => fireEvent.keyDown(piece("Open the book"), { key: "Backspace" }));
    await waitFor(() => expect(document.activeElement).toBe(piece("Take back")));
  });

  it.each(["its button", "Backspace"])("goes back to the stars as the last star is taken back by %s", async (how) => {
    render(<Stage />);
    await unread();
    join(1);
    piece("Take back").focus();
    await act(async () =>
      how === "Backspace" ? fireEvent.keyDown(piece("Take back"), { key: "Backspace" }) : fireEvent.click(piece("Take back")),
    );
    // Not to the piece beside it, which would hold the sky at the next press.
    await act(async () => {});
    expect(document.activeElement).toBe(star(1));
  });
});

describe("the room the dock needs", () => {
  /** Has the dock measured as `tall` px in a window 768 px high, in the state `state`. */
  function measured(state: string, tall: number) {
    let heard = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly tell: () => void) {}
        observe(part: Element) {
          if (part.classList.contains("dock")) heard = this.tell;
        }
        disconnect() {}
      },
    );
    const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(tall);
    render(
      <Dock state={state}>
        <button type="button">One</button>
      </Dock>,
    );
    act(() => heard());
    height.mockRestore();
    return {
      flows: document.querySelector(".dock")!.hasAttribute("data-flows"),
      kept: document.documentElement.style.getPropertyValue("--dock-tall"),
    };
  }

  // The closed book keeps room under it for the dock as it stands; with text so large that the
  // dock would lie over the line under the least book, the dock goes after the page.
  it.each([
    ["a dock of one row", 68, false],
    ["a dock of rows that text at twice its size made, short of the line", 150, false],
    ["a dock that would lie over the line", 160, true],
  ])("is said to the page for %s", (_, tall, flows) => {
    expect(measured("gold", tall)).toEqual({ flows, kept: `${tall}px` });
  });

  // An open book's dock lies over nothing that is scrolled to, and in a low window it stands
  // upright and tall: nothing of it is held still for that.
  it("does not say an open book's dock lies after the page, however tall it stands", () => {
    expect(measured("open", 257).flows).toBe(false);
  });

  it("is not said for an open book, which keeps its own", () => {
    expect(measured("open", 130).kept).toBe("");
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
