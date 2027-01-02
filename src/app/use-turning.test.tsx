// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { openBookLayout } from "@/book/open-book";
import type { Book, Page } from "@/book/types";
import type { Face } from "@/page/pictures";
import type { Scene } from "@/scene";
import { useTurning } from "./use-turning";

// The painter as it is, but for the paint: a picture is made once, and named for what it shows.
vi.mock("@/page/pictures", () => ({
  createPictures: () => {
    const made = new Map<string, unknown>();
    return async (page: Page, face: Face, spine: string, size: { width: number }) => {
      const name = `${page.id} ${face} ${spine} ${size.width}`;
      if (!made.has(name)) made.set(name, { name });
      return made.get(name);
    };
  },
}));

afterEach(cleanup);

/** A book with words on every page, so that no page's picture can stand for another's. */
function written(): Book {
  let id = 0;
  const book = newBook({ title: "Summer", now: 1, makeId: () => `id${id++}` });
  return {
    ...book,
    pages: book.pages.map((page) => ({
      ...page,
      items: [newTextBox({ id: `t${page.id}`, x: 500, y: 300, width: 400, text: "words", lines: ["words"] })],
    })),
  };
}

const layoutNow = () =>
  openBookLayout({ width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 });

/** A scene that notes what it is given to hold, and no more. */
function stage() {
  const prepare = vi.fn<Scene["prepare"]>();
  const show = vi.fn<Scene["show"]>();
  return { scene: { prepare, show } as unknown as Scene, prepare, show };
}

function turningAt(start: number) {
  const book = written();
  const { scene, prepare, show } = stage();
  const layout = layoutNow();
  const hook = renderHook(() => useTurning({ scene, book, layout, finishWriting: () => {}, start }));
  return { book, prepare, show, layout, hook };
}

describe("the pages on view", () => {
  it("are shown in the scene, and the flat frame can go once they are", async () => {
    const { show, hook } = turningAt(0);
    await waitFor(() => expect(hook.result.current.drawn).toBe(true));
    expect(show.mock.lastCall![0].read).toBe(0);
    expect(show.mock.lastCall![0].pages.right).not.toBeNull();
  });

  it("have their neighbours sent to the graphics card while nothing happens", async () => {
    const { prepare, show } = turningAt(0);
    await waitFor(() => expect(prepare).toHaveBeenCalled());
    const shown = Object.values(show.mock.lastCall![0].pages).filter((made) => made !== null);
    for (const canvas of shown) expect(prepare.mock.lastCall![0]).toContain(canvas);
    expect(prepare.mock.lastCall![0].length).toBeGreaterThan(shown.length);
  });

  it("tells the page the book lies open at, for it to be kept when it is closed", async () => {
    const { hook, layout, book } = turningAt(5);
    await waitFor(() => expect(hook.result.current.drawn).toBe(true));
    let page = -1;
    act(() => void (page = hook.result.current.rest()));
    expect(page).toBe(hook.result.current.first);
    expect(page).toBeGreaterThanOrEqual(5 - layout.shown + 1);
    expect(page).toBeLessThan(book.pages.length);
  });
});

describe("while Draw is in use", () => {
  // The flat pages lie over the scene's: a picture for every lift of the hand would not be
  // seen, and costs the hand its next stroke.
  it("shows the scene nothing new for what is drawn, and does once Draw is put away", async () => {
    const book = written();
    const { scene, show } = stage();
    const layout = layoutNow();
    const hook = renderHook(
      ({ book, covered }) => useTurning({ scene, book, layout, finishWriting: () => {}, start: 0, covered }),
      { initialProps: { book, covered: true } },
    );
    await waitFor(() => expect(show).toHaveBeenCalledTimes(1));
    const drawn = { ...book, pages: book.pages.map((page) => ({ ...page, id: `${page.id} drawn on` })) };
    hook.rerender({ book: drawn, covered: true });
    await act(() => new Promise((done) => setTimeout(done, 20)));
    expect(show).toHaveBeenCalledTimes(1);
    // Another page in view, as after a turn, is shown as it now is.
    act(() => hook.result.current.show(2));
    await waitFor(() => expect(show).toHaveBeenCalledTimes(2));
    hook.rerender({ book: drawn, covered: false });
    await waitFor(() => expect(show).toHaveBeenCalledTimes(3));
  });
});
