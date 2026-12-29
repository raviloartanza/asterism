// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { constellationOf, NO_FIGURE, step } from "@/book/constellation";
import { newBook } from "@/book/new";
import { recordOf } from "@/book/record";
import type { MovementView, Told, Way } from "@/scene";
import { createMemoryStorage } from "@/storage/memory";
import { createMemoryLocks } from "@/store/memory-locks";
import { Stage } from "./stage";

// Both paint on a canvas, which jsdom has not, and both have tests of their own.
vi.mock("@/cover/gold", () => ({ drawGold: vi.fn(), drawWave: vi.fn() }));
vi.mock("@/page/pictures", () => ({ createPictures: () => async () => document.createElement("canvas") }));
vi.mock("@/page/typefaces", () => ({
  fontOf: () => "400 28px serif",
  loadTypeface: () => Promise.resolve(),
}));

/** A movement the fake scene was asked for, and what was done with it. */
type Played = {
  way: Way;
  going: Way;
  view: MovementView;
  told: Told;
  finish: ReturnType<typeof vi.fn>;
  hurry: ReturnType<typeof vi.fn>;
  turn: ReturnType<typeof vi.fn>;
  lay: ReturnType<typeof vi.fn>;
};
let played: Played[] = [];

function play(way: Way, view: MovementView, told: Told) {
  let over = false;
  const made: Played = {
    way,
    going: way,
    view,
    told,
    finish: vi.fn(() => {
      if (over) return;
      over = true;
      told.done(made.going);
    }),
    // The rest of it then runs by in the scene, which says when it is over.
    hurry: vi.fn(),
    turn: vi.fn((next: Way) => void (made.going = next)),
    lay: vi.fn(),
  };
  played.push(made);
  return made;
}

const fake = {
  backend: "webgl2" as const,
  stand: vi.fn(async () => {}),
  dress: vi.fn(),
  light: vi.fn(),
  tilt: vi.fn(),
  sway: vi.fn(),
  open: vi.fn(),
  show: vi.fn(),
  prepare: vi.fn(),
  ready: vi.fn(async () => {}),
  opening: vi.fn((view: MovementView, told: Told) => play("open", view, told)),
  closing: vi.fn((view: MovementView, told: Told) => play("close", view, told)),
  turn: vi.fn(),
  theme: vi.fn(),
  dispose: vi.fn(),
};

/** What the page has of graphics; a test may take it away. */
let drawing: { scene: typeof fake | null; graphics: "webgl2" | "none" };
const watching = new Set<() => void>();
const watch = (tell: () => void) => (watching.add(tell), () => void watching.delete(tell));
const lose = () => {
  drawing = { scene: null, graphics: "none" };
  watching.forEach((tell) => tell());
};
vi.mock("./use-scene", async () => {
  const { useSyncExternalStore } = await import("react");
  return { useScene: () => useSyncExternalStore(watch, () => drawing) };
});
/** The pictures of a movement are painted on a canvas, which jsdom has not. */
vi.mock("./movement-view", () => ({
  movementView: vi.fn(async (_, { layout, cover, figure, holds, flash }) => ({
    layout,
    frame: cover.frame(),
    gilding: figure && { figure, wave: document.createElement("canvas") },
    holds,
    flash: flash ? document.createElement("canvas") : null,
  })),
}));

let storage = createMemoryStorage();
let locks = createMemoryLocks();
vi.mock("@/storage/indexed-db", () => ({ createIndexedStorage: () => storage }));
vi.mock("@/store/locks", () => ({ createLocks: () => locks }));
/** What the sky was asked to do. */
const sky = { show: vi.fn(), light: vi.fn(), hold: vi.fn(), dim: vi.fn(), busy: vi.fn(), vacate: vi.fn(), wave: vi.fn(), waves: vi.fn(() => false), dispose: vi.fn() };
vi.mock("@/sky/sky", () => ({ createSky: () => sky }));

let still = false;

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  window.matchMedia = (query: string) =>
    ({ matches: still && query.includes("reduced-motion"), media: query, addEventListener() {}, removeEventListener() {} }) as never;
});
afterAll(() => void vi.restoreAllMocks());
beforeEach(() => {
  window.innerWidth = 1440;
  window.innerHeight = 900;
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  storage = createMemoryStorage();
  locks = createMemoryLocks();
  window.history.replaceState(null, "");
  localStorage.clear();
  delete document.documentElement.dataset.figure;
  played = [];
  still = false;
  drawing = { scene: fake, graphics: "webgl2" };
  Object.values(fake).forEach((asked) => typeof asked === "function" && (asked as ReturnType<typeof vi.fn>).mockClear());
  Object.values(sky).forEach((asked) => asked.mockClear());
  sky.waves.mockReturnValue(false);
});
afterEach(cleanup);

const figure = constellationOf([0, 4, 7].reduce(step, NO_FIGURE));

async function kept() {
  let next = 0;
  const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
  book.constellation = figure;
  await storage.saveBook({ ...recordOf(book), lastPage: 4 }, book.pages);
}

/** What opens the book: the cover once it has gold, else the dock's "Open". */
const openButton = () => screen.getAllByRole<HTMLButtonElement>("button", { name: "Open the book" })[0];
const star = (number: number) => screen.getByRole("button", { name: (name) => name.startsWith(`Star ${number},`) });
const openBook = () => screen.queryByRole("region", { name: "Open book", hidden: true });
const closedStage = () => document.querySelector("main")!;
const movement = () => played.at(-1)!;

/** A figure joined on an unopened book, and the book opened by it. */
async function joinAndOpen() {
  render(<Stage />);
  await waitFor(() => expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull());
  [1, 5, 8].forEach((number) => fireEvent.click(star(number)));
  fireEvent.click(openButton());
  await waitFor(() => expect(played).toHaveLength(1));
}

/** A book that has its figure, opened. */
async function reopen() {
  await kept();
  render(<Stage />);
  await waitFor(() => expect(openButton()).toBeDefined());
  fireEvent.click(openButton());
  await waitFor(() => expect(played).toHaveLength(1));
}

/** The window is given another size, as a turned device or a phone's browser bars give it. */
function resize({ width = 1440, height = 900 }) {
  vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(height);
  window.innerWidth = width;
  window.innerHeight = height;
  act(() => void fireEvent(window, new Event("resize")));
}

const done = async (way: Way) => act(async () => movement().told.done(way));
const live = () => openBook()?.getAttribute("data-live");

describe("the opening", () => {
  it("is the scene's from the first star: the drawing runs no wave of its own, and makes way", async () => {
    await joinAndOpen();
    expect(movement().way).toBe("open");
    expect(movement().view.gilding?.figure).toEqual(figure);
    expect(document.querySelectorAll("[data-gold] .gold-star")).toHaveLength(0);
    expect(closedStage().hasAttribute("data-moving")).toBe(true);
    expect(openBook()!.getAttribute("data-moving")).toBe("true");
    expect(live()).toBe("false");
  });

  it("ends at the open book, within reach", async () => {
    await joinAndOpen();
    await done("open");
    await waitFor(() => expect(live()).toBe("true"));
    expect(openBook()!.getAttribute("data-moving")).toBe("false");
    expect(closedStage().hasAttribute("data-moving")).toBe(false);
  });

  it("is made ready unasked once the closed book has waited a while, so that a first tap need not wait", async () => {
    vi.useFakeTimers();
    await kept();
    render(<Stage />);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(fake.ready).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(fake.ready).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("waits for an idle moment to be made ready, but not for ever: a page that keeps drawing has none", async () => {
    vi.useFakeTimers();
    await kept();
    const asked = vi.fn<(run: () => void, options?: { timeout: number }) => number>(() => 1);
    Object.assign(window, { requestIdleCallback: asked, cancelIdleCallback: () => {} });
    render(<Stage />);
    await act(() => vi.advanceTimersByTimeAsync(7000));
    expect(asked).toHaveBeenCalledWith(expect.any(Function), { timeout: 2000 });
    Reflect.deleteProperty(window, "requestIdleCallback");
    Reflect.deleteProperty(window, "cancelIdleCallback");
    vi.useRealTimers();
  });

  it("is made ready again at once after a closing, also where opening was the first thing done", async () => {
    await reopen();
    await done("open");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close the book" })));
    await waitFor(() => expect(played).toHaveLength(2));
    fake.ready.mockClear();
    await done("close");
    // With nothing done since, and well inside the quiet the first load is left.
    await waitFor(() => expect(fake.ready).toHaveBeenCalled());
  });

  it("has no gilding for a book that has its gold", async () => {
    await reopen();
    expect(movement().view.gilding).toBeNull();
  });

  it.each([
    ["a click", () => (fireEvent.pointerDown(document.body), fireEvent.pointerUp(document.body))],
    ["Enter", () => fireEvent.keyDown(document.body, { key: "Enter" })],
    ["Space", () => fireEvent.keyDown(document.body, { key: " " })],
    ["Escape", () => fireEvent.keyDown(document.body, { key: "Escape" })],
  ])("is hurried to its end by %s, with no jump there", async (_, act_) => {
    await reopen();
    await act(async () => void act_());
    expect(movement().hurry).toHaveBeenCalled();
    expect(movement().finish).not.toHaveBeenCalled();
    expect(live()).toBe("false");
    await done("open");
    await waitFor(() => expect(live()).toBe("true"));
  });

  it("is hurried as soon as it can begin, where the press came before", async () => {
    await kept();
    let go = () => {};
    fake.ready.mockImplementationOnce(() => new Promise<void>((ready) => (go = ready)));
    render(<Stage />);
    await waitFor(() => expect(openButton()).toBeDefined());
    fireEvent.click(openButton());
    await waitFor(() => expect(fake.ready).toHaveBeenCalled());
    await act(async () => void fireEvent.keyDown(document.body, { key: "Escape" }));
    expect(played).toHaveLength(0);
    await act(async () => go());
    await waitFor(() => expect(played).toHaveLength(1));
    expect(movement().hurry).toHaveBeenCalled();
    expect(movement().finish).not.toHaveBeenCalled();
  });

  it("keeps the click that cut it short from reaching what lies under it, and no later one", async () => {
    await reopen();
    const reached = vi.fn();
    document.body.addEventListener("click", reached);
    await act(async () => void fireEvent.pointerDown(document.body));
    fireEvent.pointerUp(document.body);
    fireEvent.click(document.body);
    expect(reached).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 5));
    fireEvent.click(document.body);
    expect(reached).toHaveBeenCalledTimes(1);
    document.body.removeEventListener("click", reached);
  });

  it("is not cut short by a key that does nothing else", async () => {
    await reopen();
    fireEvent.keyDown(document.body, { key: "Shift" });
    expect(movement().hurry).not.toHaveBeenCalled();
  });

  it("ends at once when the window is given another width, as it was laid out for the old one", async () => {
    await reopen();
    resize({ width: 900 });
    expect(movement().finish).toHaveBeenCalled();
  });

  it("goes on when only the height changes, as a phone's bars come and go, laid out anew", async () => {
    await reopen();
    resize({ height: 700 });
    expect(movement().finish).not.toHaveBeenCalled();
    await waitFor(() => expect(movement().lay).toHaveBeenLastCalledWith(expect.objectContaining({ viewport: expect.objectContaining({ height: 700 }) })));
  });

  it("turns into a closing when Back is taken, and ends at the closed book", async () => {
    await reopen();
    await act(async () => window.history.back());
    await waitFor(() => expect(movement().turn).toHaveBeenLastCalledWith("close"));
    expect(played).toHaveLength(1);
    await done("close");
    await waitFor(() => expect(openBook()).toBeNull());
    expect(closedStage().hasAttribute("data-moving")).toBe(false);
  });

  it("is a cross-fade where less motion is asked for", async () => {
    still = true;
    await kept();
    render(<Stage />);
    await waitFor(() => expect(openButton()).toBeDefined());
    fireEvent.click(openButton());
    await waitFor(() => expect(live()).toBe("true"));
    expect(played).toHaveLength(0);
  });

  it("opens the book all the same when the graphics are lost under way", async () => {
    await reopen();
    await act(async () => lose());
    await waitFor(() => expect(live()).toBe("true"));
    expect(movement().finish).not.toHaveBeenCalled();
    expect(closedStage().hasAttribute("data-moving")).toBe(false);
  });
});

describe("the sky behind", () => {
  const moment = (dim: number) => act(() => movement().told.moment({ arrive: dim, leave: dim, dim } as never));
  /** A moment of the gilding: how far its wave has come over the figure. */
  const gilding = (wave: number) =>
    act(() => movement().told.moment({ arrive: 0, leave: 0, dim: 0, wave } as never));

  it("sends light over all the stars once the figure has turned to gold, and once only", async () => {
    await joinAndOpen();
    gilding(0.4);
    expect(sky.wave).not.toHaveBeenCalled();
    gilding(1.02);
    gilding(1.1);
    expect(sky.wave).toHaveBeenCalledTimes(1);
    await done("open");
    await waitFor(() => expect(live()).toBe("true"));
    expect(sky.wave).toHaveBeenCalledTimes(1);
  });

  it("sends the quick ring where the book had its gold already, as the clasp gives way, once", async () => {
    await reopen();
    gilding(1.1);
    expect(sky.wave).not.toHaveBeenCalled();
    act(() => movement().told.moment({ arrive: 0, leave: 0, dim: 0, wave: 1.1, clasp: 0.1 } as never));
    act(() => movement().told.moment({ arrive: 0, leave: 0, dim: 0, wave: 1.1, clasp: 0.4 } as never));
    expect(sky.wave.mock.calls).toEqual([[true]]);
  });

  it("flashes the figure of a book that has its gold, and waits for no wave", async () => {
    sky.waves.mockReturnValue(true);
    await reopen();
    expect(movement().view.flash).toBeTruthy();
    expect(movement().view.holds).toBe(false);
  });

  it("flashes none where the gold is still to be laid", async () => {
    await joinAndOpen();
    expect(movement().view.flash).toBeNull();
  });

  it.each([true, false])("has the book hold still for the great wave only where one goes out: %s", async (goes) => {
    sky.waves.mockReturnValue(goes);
    await joinAndOpen();
    expect(movement().view.holds).toBe(goes);
  });

  it("holds the drawn book still for 800 ms after the wave sets out, where the drawing does the gilding", async () => {
    drawing = { scene: null, graphics: "none" };
    sky.waves.mockReturnValue(true);
    document.documentElement.style.setProperty("--duration-wave-hold", "800ms");
    render(<Stage />);
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull());
    [1, 5, 8].forEach((number) => fireEvent.click(star(number)));
    fireEvent.click(openButton());
    await waitFor(() => expect(sky.wave).toHaveBeenCalledTimes(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(live()).not.toBe("true");
    await waitFor(() => expect(live()).toBe("true"), { timeout: 2000 });
    document.documentElement.style.removeProperty("--duration-wave-hold");
  });

  it("lets a press cut that wait short", async () => {
    drawing = { scene: null, graphics: "none" };
    sky.waves.mockReturnValue(true);
    document.documentElement.style.setProperty("--duration-wave-hold", "60000ms");
    render(<Stage />);
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull());
    [1, 5, 8].forEach((number) => fireEvent.click(star(number)));
    fireEvent.click(openButton());
    await waitFor(() => expect(sky.wave).toHaveBeenCalledTimes(1));
    expect(live()).not.toBe("true");
    fireEvent.keyDown(document.body, { key: "Escape" });
    await waitFor(() => expect(live()).toBe("true"));
    document.documentElement.style.removeProperty("--duration-wave-hold");
  });

  it("sends it where the drawing does the gilding itself, at the end of that", async () => {
    drawing = { scene: null, graphics: "none" };
    render(<Stage />);
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull());
    [1, 5, 8].forEach((number) => fireEvent.click(star(number)));
    fireEvent.click(openButton());
    expect(sky.wave).not.toHaveBeenCalled();
    await waitFor(() => expect(sky.wave).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(live()).toBe("true"));
  });

  it("dims on the movement's own clock, and gives way to it", async () => {
    await joinAndOpen();
    expect(sky.busy).toHaveBeenLastCalledWith(true);
    for (const share of [0.1, 0.6, 0.45]) {
      moment(share);
      expect(sky.dim).toHaveBeenLastCalledWith(share);
    }
    await done("open");
    await waitFor(() => expect(sky.busy).toHaveBeenLastCalledWith(false));
    expect(sky.dim).toHaveBeenLastCalledWith(1);
  });

  it("wakes on the closing's clock, also when that is hurried", async () => {
    await reopen();
    await done("open");
    await waitFor(() => expect(live()).toBe("true"));
    fireEvent.click(screen.getByRole("button", { name: "Close the book" }));
    await waitFor(() => expect(played).toHaveLength(2));
    // Not before the movement says so: the closed book is not yet back.
    expect(sky.dim).toHaveBeenLastCalledWith(1);
    fireEvent.pointerDown(document.body);
    fireEvent.pointerUp(document.body);
    await act(() => new Promise((over) => setTimeout(over)));
    expect(movement().hurry).toHaveBeenCalled();
    for (const share of [0.7, 0.2, 0]) {
      moment(share);
      expect(sky.dim).toHaveBeenLastCalledWith(share);
    }
    await done("close");
    await waitFor(() => expect(openBook()).toBeNull());
    expect(sky.dim).toHaveBeenLastCalledWith(0);
    expect(sky.busy).toHaveBeenLastCalledWith(false);
  });

  it("dims and wakes without a movement too, where less motion is asked for", async () => {
    still = true;
    await kept();
    render(<Stage />);
    await waitFor(() => expect(openButton()).toBeDefined());
    fireEvent.click(openButton());
    await waitFor(() => expect(live()).toBe("true"));
    // The sky is told in an effect, which can run after the book says it is live.
    await waitFor(() => expect(sky.dim).toHaveBeenLastCalledWith(1));
    fireEvent.click(screen.getByRole("button", { name: "Close the book" }));
    await waitFor(() => expect(sky.dim).toHaveBeenLastCalledWith(0));
  });

  it("gives way while a sheet is in the air", async () => {
    await reopen();
    await done("open");
    await waitFor(() => expect(live()).toBe("true"));
    await waitFor(() => expect(sky.busy).toHaveBeenLastCalledWith(false));
    sky.busy.mockClear();
    fake.turn.mockReturnValue({ drag: vi.fn(), release: vi.fn(), play: vi.fn(), finish: vi.fn() } as never);
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(sky.busy).toHaveBeenCalledWith(true));
  });
});

describe("the closing", () => {
  async function opened() {
    await reopen();
    await done("open");
    await waitFor(() => expect(live()).toBe("true"));
  }

  it("is the scene's, and ends at the closed book with the keyboard on it", async () => {
    await opened();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Close the book" })));
    await waitFor(() => expect(played).toHaveLength(2));
    expect(movement().way).toBe("close");
    expect(openBook()!.getAttribute("data-moving")).toBe("true");
    expect(closedStage().hasAttribute("data-moving")).toBe(true);
    await done("close");
    await waitFor(() => expect(openBook()).toBeNull());
    expect(closedStage().hasAttribute("data-moving")).toBe(false);
    expect(document.activeElement).toBe(openButton());
  });

  it("is hurried like the opening", async () => {
    await opened();
    await act(async () => window.history.back());
    await waitFor(() => expect(played).toHaveLength(2));
    await act(async () => void fireEvent.keyDown(document.body, { key: "Escape" }));
    expect(movement().hurry).toHaveBeenCalled();
    expect(movement().finish).not.toHaveBeenCalled();
    await done("close");
    await waitFor(() => expect(openBook()).toBeNull());
  });

  it("turns into an opening when Forward is taken", async () => {
    await opened();
    await act(async () => window.history.back());
    await waitFor(() => expect(played).toHaveLength(2));
    await act(async () => window.history.forward());
    await waitFor(() => expect(movement().turn).toHaveBeenLastCalledWith("open"));
    await done("open");
    await waitFor(() => expect(live()).toBe("true"));
  });
});
