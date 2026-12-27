import { describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import type { Page } from "@/book/types";
import { leafPictures } from "./leaf-pictures";
import type { Pictures } from "./pictures";

let next = 0;
const book = newBook({ title: "", now: 0, makeId: () => `id-${next++}` });
const written = (page: Page): Page => ({
  ...page,
  items: [newTextBox({ id: `t-${next++}`, x: 100, y: 100, width: 200, text: "a", lines: ["a"] })],
});
const full = book.pages.map(written);
const size = { width: 300, height: 400 };

/** A stand-in for the painter, which names what each picture is of. */
function painter() {
  const made: string[] = [];
  const picture = vi.fn((page: Page, face: string, spine: string, at: { width: number }) => {
    const name = `${book.pages.findIndex(({ id }) => id === page.id)} ${face} ${spine} ${at.width}`;
    made.push(name);
    return Promise.resolve(name as unknown as HTMLCanvasElement);
  });
  return { made, picture: picture as unknown as Pictures };
}

const resting = { left: "L" as unknown as HTMLCanvasElement, right: "R" as unknown as HTMLCanvasElement };

describe("the pictures of the leaves that lift with the cover", () => {
  it("turns the first leaf over to the left, a blank flyleaf on top and the left page behind", async () => {
    const { picture } = painter();
    const leaves = await leafPictures(picture, full, { shown: 2, page: size }, 4, resting);
    expect(leaves.first).toEqual({ front: "4 blank left 300", back: resting.left });
  });

  it("lifts the second leaf with the right page on it, and shows the next one under it", async () => {
    const { picture } = painter();
    const leaves = await leafPictures(picture, full, { shown: 2, page: size }, 4, resting);
    expect(leaves.second).toEqual({ front: resting.right, back: "5 through right 150" });
    expect(leaves.under).toBe("7 page left 150");
  });

  it("keeps the page on top of the first leaf on one page, the next ones under it", async () => {
    const { picture } = painter();
    const only = { left: null, right: resting.right };
    const leaves = await leafPictures(picture, full, { shown: 1, page: size }, 4, only);
    expect(leaves.first).toEqual({ front: resting.right, back: "4 through right 150" });
    expect(leaves.second.front).toBe("5 page left 150");
    expect(leaves.under).toBe("6 page left 150");
  });

  it("paints nothing where nothing is written: one blank page looks like another", async () => {
    const { made, picture } = painter();
    const leaves = await leafPictures(picture, book.pages, { shown: 2, page: size }, 2, resting);
    expect(made).toEqual([]);
    expect(leaves.first).toEqual({ front: resting.right, back: resting.left });
    expect(leaves.second).toEqual({ front: resting.right, back: resting.left });
    expect(leaves.under).toBe(resting.right);
  });

  it("prints the invitation on the first page of an empty book, and on no other leaf", async () => {
    const invites: boolean[] = [];
    const picture = vi.fn((page: Page, face: string, spine: string, at: unknown, invite = false) => {
      invites.push(invite);
      return Promise.resolve(`${book.pages.indexOf(page)} ${face}` as unknown as HTMLCanvasElement);
    });
    await leafPictures(picture as unknown as Pictures, book.pages, { shown: 1, page: size }, 0, { left: null, right: null });
    const faces = picture.mock.calls.map(([page, face], call) => `${book.pages.indexOf(page)} ${face} ${invites[call]}`);
    expect(faces.filter((face) => face.endsWith("true"))).toEqual(["0 page true"]);
  });

  it("goes without a page at the end of the book: blank paper in its place", async () => {
    const { picture } = painter();
    const last = full.length - 1;
    const leaves = await leafPictures(picture, full, { shown: 1, page: size }, last, { left: null, right: resting.right });
    expect(leaves.second.front).toBe(`${last} blank left 150`);
    expect(leaves.under).toBe(`${last} blank left 150`);
  });
});
