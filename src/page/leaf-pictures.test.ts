import { describe, expect, it, vi } from "vitest";
import { restingSides } from "@/book/open-book";
import type { Page } from "@/book/types";
import { newTextBox } from "@/book/new";
import { leafPictures } from "./leaf-pictures";
import type { Face, Pictures } from "./pictures";

const size = { width: 300, height: 400 };
const pageOf = (id: number, words = ""): Page => ({
  id: `p${id}`,
  bookId: "b",
  paper: { kind: "lined", tone: "white" },
  items: words ? [newTextBox({ id: `t${id}`, x: 500, y: 300, width: 400, text: words, lines: [words] })] : [],
});

/** Painted pictures named for what they show, and a note of each one painted. */
function painter() {
  const painted: string[] = [];
  const picture = vi.fn(async (page: Page, face: Face, spine: "left" | "right", _size: unknown, fold?: boolean) => {
    const name = `${page.id} ${face} ${spine}${fold === false ? " flat" : ""}`;
    painted.push(name);
    return { name } as unknown as HTMLCanvasElement;
  }) as unknown as Pictures;
  return { picture, painted };
}

const named = (canvas: HTMLCanvasElement | null) => canvas && (canvas as unknown as { name: string }).name;

async function lifted(pages: Page[], first: number, shown: 1 | 2) {
  const { picture, painted } = painter();
  const [left, right] = restingSides(first, shown, pages.length);
  const resting = {
    left: left && (await picture(pages[left.index], left.face, left.spine, size)),
    right: right && (await picture(pages[right.index], right.face, right.spine, size)),
  };
  painted.length = 0;
  const made = (await leafPictures(picture, pages, { shown, page: size, fold: true }, first, resting))!;
  return { made, painted, resting };
}

describe("the pictures of the leaves that lift with the cover", () => {
  it("shows each page as it is, the top one the very picture that rests", async () => {
    const pages = Array.from({ length: 12 }, (_, i) => pageOf(i, `words ${i}`));
    const { made, resting } = await lifted(pages, 2, 2);
    expect(made.over).toBe(resting.right);
    expect([named(made.back), named(made.below), named(made.underside), named(made.under)]).toEqual([
      "p4 page right",
      "p5 page left",
      "p6 page right",
      "p7 page left",
    ]);
  });

  it("paints nothing for a book whose pages are all still blank", async () => {
    const pages = Array.from({ length: 12 }, (_, i) => pageOf(i));
    const { made, painted, resting } = await lifted(pages, 2, 2);
    expect(painted).toEqual([]);
    expect([made.below, made.under]).toEqual([resting.right, resting.right]);
    expect([made.back, made.underside]).toEqual([resting.left, resting.left]);
  });

  it("does not take a written page's picture for a blank one", async () => {
    const pages = Array.from({ length: 12 }, (_, i) => pageOf(i, i === 3 ? "written" : ""));
    const { made } = await lifted(pages, 2, 2);
    expect(named(made.over)).toBe("p3 page left");
    expect(named(made.below)).toBe("p5 page left");
  });

  it("has none to show where no page lies to the right", async () => {
    const pages = Array.from({ length: 11 }, (_, i) => pageOf(i));
    const { picture } = painter();
    expect(await leafPictures(picture, pages, { shown: 2, page: size, fold: true }, 10, { left: null, right: null })).toBeNull();
  });

  it("asks for flat leaves where they are held by a wire", async () => {
    const pages = Array.from({ length: 12 }, (_, i) => pageOf(i, `words ${i}`));
    const { picture, painted } = painter();
    await leafPictures(picture, pages, { shown: 2, page: size, fold: false }, 2, { left: null, right: null });
    expect(painted.length).toBeGreaterThan(0);
    expect(painted.filter((made) => !made.endsWith(" flat"))).toEqual([]);
  });

  it("mirrors no picture for the back of the only page of a phone's first view", async () => {
    const pages = Array.from({ length: 12 }, (_, i) => pageOf(i));
    const { made, painted } = await lifted(pages, 0, 1);
    expect(named(made.back)).toBe("p0 through right");
    expect(made.below).toBe(made.over);
    expect(painted).toEqual(["p0 through right"]);
  });
});
