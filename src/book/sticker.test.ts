// A cut-out on a page (DESIGN.md, Photos and Mounts): it takes the place of its photo with its
// subject exactly where it was, and lands from the catalogue at a size of its own.
import { describe, expect, it } from "vitest";
import type { Point } from "./cut-line";
import { newPhoto } from "./photo";
import { readItem } from "./schema";
import { cutName, landedSticker, pieceOf } from "./sticker";

const photo = (more: object = {}) => ({
  ...newPhoto({ id: "p", photo: "f", x: 500, y: 500, mount: "none", seed: 1, natural: { width: 800, height: 600 } }),
  width: 400,
  height: 300,
  ...more,
});
const square = (x: number, y: number, side: number): Point[] => [
  [x, y],
  [x + side, y],
  [x + side, y + side],
  [x, y + side],
];

describe("the piece that takes a photo's place", () => {
  it("is where the subject was: the crop's own measure, about the photo's middle", () => {
    // Half a unit to a pixel: a square of 200 pixels at the top left is 100 units there.
    const piece = pieceOf(photo(), square(0, 0, 200));
    expect(piece).toEqual({ x: 350, y: 400, width: 100, height: 100, tilt: 0 });
  });

  it("turns with the photo, about the photo's middle", () => {
    expect(pieceOf(photo({ tilt: 90 }), square(0, 0, 200))).toEqual({ x: 600, y: 350, width: 100, height: 100, tilt: 90 });
  });

  it("counts from the crop, not from the whole picture", () => {
    const cropped = photo({ crop: { x: 200, y: 100, width: 400, height: 300 } });
    // A unit to a pixel now.
    expect(pieceOf(cropped, square(300, 150, 100))).toEqual({ x: 450, y: 450, width: 100, height: 100, tilt: 0 });
  });

  it("is a sticker the book reads, even where the subject lay off the page", () => {
    const piece = pieceOf(photo({ x: 0, y: 0, tilt: -3 }), square(0, 0, 100));
    expect(readItem({ id: "s", kind: "sticker", cutout: "c", ...piece }).ok).toBe(true);
    expect(piece.x).toBeGreaterThanOrEqual(0);
    expect(piece.y).toBeGreaterThanOrEqual(0);
  });
});

describe("a sticker from the catalogue", () => {
  it("lands 360 units on its longer side, its shape kept", () => {
    const made = landedSticker({ id: "s", cutout: "c", x: 540, y: 720, line: square(0, 0, 200) });
    expect(made).toMatchObject({ kind: "sticker", cutout: "c", x: 540, y: 720, width: 360, height: 360, tilt: 0 });
    const tall = landedSticker({ id: "s", cutout: "c", x: 540, y: 720, line: [[0, 0], [100, 0], [50, 400]] });
    expect([tall.width, tall.height]).toEqual([90, 360]);
    expect(readItem(tall).ok).toBe(true);
  });

  it("is named by the next number no other one has", () => {
    expect(cutName([])).toBe("Cut-out 1");
    expect(cutName([{ name: "Cut-out 2" }, { name: "Heron" }])).toBe("Cut-out 3");
    expect(cutName([{ name: "Cut-out 99999999999999999999" }])).toBe("Cut-out 1");
  });
});
