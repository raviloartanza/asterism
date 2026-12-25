// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DESCRIPTIONS } from "@/book/models";
import { newBook, newTextBox } from "@/book/new";
import { openBookLayout } from "@/book/open-book";
import type { Book, Page } from "@/book/types";
import type { Face } from "@/page/pictures";
import type { Scene, View } from "@/scene";
import { paintAhead, useTurning } from "./use-turning";

/** What has been painted, in order. */
const painted: string[] = [];

// The painter as it is, but for the paint: a picture is made once, and named for what it shows.
vi.mock("@/page/pictures", () => ({
  createPictures: () => {
    const made = new Map<string, unknown>();
    return async (page: Page, face: Face, spine: string, size: { width: number }, fold = true) => {
      const name = `${page.id} ${face} ${spine} ${size.width} ${fold}`;
      if (!made.has(name)) {
        painted.push(name);
        made.set(name, { name });
      }
      return made.get(name);
    };
  },
}));

afterEach(() => {
  cleanup();
  painted.length = 0;
});

/** A book with words on every page, so that no page's picture can stand for another's. */
function written(): Book {
  let id = 0;
  const book = newBook({ model: "linen", title: "Summer", now: 1, makeId: () => `id${id++}` });
  return {
    ...book,
    pages: book.pages.map((page) => ({
      ...page,
      items: [newTextBox({ id: `t${page.id}`, x: 500, y: 300, width: 400, text: "words", lines: ["words"] })],
    })),
  };
}

const layoutNow = () =>
  openBookLayout({ width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio || 1 }, DESCRIPTIONS.linen);

/** A scene that notes what it is given to hold, and no more. */
function stage() {
  const prepare = vi.fn<Scene["prepare"]>();
  return { scene: { prepare, show: vi.fn() } as unknown as Scene, prepare };
}

const shownBy = ({ pages, leaves }: View) => [pages.left, pages.right, ...Object.values(leaves ?? {})].filter((made) => made !== null);

describe("the pages of a book in hand", () => {
  it("are painted and sent to the graphics card while it is held, so that the tap on Open waits for none", async () => {
    const book = written();
    const { scene, prepare } = stage();
    const picture = paintAhead(scene, book);
    await waitFor(() => expect(prepare).toHaveBeenCalled());
    const ahead = [...painted];

    const onReady = vi.fn<(view: View | null) => void>();
    const layout = layoutNow();
    renderHook(() => useTurning({ scene, book, layout, finishWriting: () => {}, start: 0, live: false, onReady, picture }));
    await waitFor(() => expect(onReady).toHaveBeenCalled());

    expect(painted).toEqual(ahead);
    const shown = shownBy(onReady.mock.lastCall![0]!);
    expect(shown.length).toBeGreaterThan(2);
    for (const canvas of shown) expect(prepare.mock.lastCall![0]).toContain(canvas);
  });

  it("include, once it lies open, the leaves the closing cover will lift", async () => {
    const book = written();
    const { scene, prepare } = stage();
    const onReady = vi.fn<(view: View | null) => void>();
    const layout = layoutNow();
    const props = { scene, book, layout, finishWriting: () => {}, start: 0, onReady };
    const { result } = renderHook(() => useTurning({ ...props, live: true }));
    await waitFor(() => expect(prepare).toHaveBeenCalled());

    const { view } = await result.current.resting();
    for (const canvas of shownBy(view!)) expect(prepare.mock.lastCall![0]).toContain(canvas);
  });
});
