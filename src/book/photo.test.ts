import { describe, expect, it } from "vitest";
import {
  ratioOf,
  SHAPES,
  cover,
  enlarged,
  landed,
  mountMargin,
  newPhoto,
  pulled,
  replaced,
  shaped,
  slid,
  zoomOf,
  zoomRange,
  zoomedTo,
} from "./photo";
import { readItem } from "./schema";
import type { Photo } from "./types";

const natural = { width: 2000, height: 1500 };
const photo = (over: Partial<Photo> = {}): Photo => ({
  ...newPhoto({ id: "p", photo: "f", natural, x: 540, y: 720, mount: "border", seed: 7 }),
  ...over,
});
/** The page units one photo pixel covers, both ways. */
const scales = (item: Photo) => [item.width / item.crop.width, item.height / item.crop.height];
/** Whether the frame asks for nothing beyond the picture. */
const inside = ({ crop }: Photo, of = natural) =>
  crop.x >= 0 && crop.y >= 0 && crop.x + crop.width <= of.width && crop.y + crop.height <= of.height;

describe("a photo that lands on a page (DESIGN.md, Photos and Mounts)", () => {
  it.each([
    [2048, 1536, 560, 420],
    [1536, 2048, 420, 560],
    // Never larger than its own pixels allow.
    [300, 200, 300, 200],
    // And never under 160.
    [100, 50, 160, 80],
    // A very narrow one keeps a side that can be taken hold of and read by the schema.
    [2048, 2, 560, 1],
  ])("of %i by %i pixels is %i by %i units", (width, height, wide, high) => {
    expect(landed({ width, height })).toEqual({ width: wide, height: high });
  });

  it("is whole, in the mount given, upright, and read by the schema", () => {
    const item = photo();
    expect(item).toEqual({
      id: "p",
      kind: "photo",
      photo: "f",
      x: 540,
      y: 720,
      width: 560,
      height: 420,
      tilt: 0,
      crop: { x: 0, y: 0, width: 2000, height: 1500 },
      mount: "border",
      seed: 7,
      description: "",
    });
    expect(readItem(item)).toEqual({ ok: true, value: item });
  });
});

describe("a mount's outer edge", () => {
  it("lies outside the print for a white border, 6% of the shorter side and at least 16 units", () => {
    expect(mountMargin({ mount: "border", width: 560, height: 420 })).toBeCloseTo(25.2);
    expect(mountMargin({ mount: "border", width: 200, height: 160 })).toBe(16);
  });

  it("is the print's own where nothing goes round it, and where tape or corners lie on it", () => {
    for (const mount of ["none", "corners", "taped"] as const) expect(mountMargin({ mount, width: 560, height: 420 })).toBe(0);
  });

  it("takes in the white core of a torn edge", () => {
    expect(mountMargin({ mount: "torn", width: 560, height: 420 })).toBeGreaterThanOrEqual(6);
    expect(mountMargin({ mount: "torn", width: 2000, height: 1400 })).toBeLessThanOrEqual(18);
  });
});

describe("another picture in the same place", () => {
  it("keeps place, size, mount, tilt, and seed, fills the frame from its middle, and is not yet described", () => {
    const item = photo({ x: 100, y: 200, tilt: 5, mount: "taped", description: "a hill" });
    const other = replaced(item, "g", { width: 900, height: 1800 });
    expect(other).toMatchObject({ id: "p", photo: "g", x: 100, y: 200, width: 560, height: 420, tilt: 5, mount: "taped", seed: 7, description: "" });
    expect(other.crop).toEqual({ x: 0, y: 563, width: 900, height: 675 });
  });
});

describe("cropping (DESIGN.md, Photos and Mounts)", () => {
  const close = () => photo({ crop: { x: 500, y: 300, width: 1000, height: 750 } });

  it("finds the largest piece of a shape in the middle", () => {
    expect(cover(natural, 1)).toEqual({ x: 250, y: 0, width: 1500, height: 1500 });
    expect(cover(natural, 4 / 3)).toEqual({ x: 0, y: 0, width: 2000, height: 1500 });
  });

  it("moves the picture under the frame, and the frame stays where it is", () => {
    const moved = slid(close(), natural, 28, -56);
    expect(moved).toMatchObject({ x: 540, y: 720, width: 560, height: 420 });
    // 560 units are 1,000 pixels, and the picture goes the way the hand goes.
    expect(moved.crop).toEqual({ x: 450, y: 400, width: 1000, height: 750 });
  });

  it("never opens a gap by moving", () => {
    for (const [dx, dy] of [[9999, 0], [-9999, 0], [0, 9999], [0, -9999]]) {
      const moved = slid(close(), natural, dx, dy);
      expect(inside(moved)).toBe(true);
    }
  });

  it("enlarges about the middle or about a point of the frame", () => {
    expect(enlarged(close(), natural, 2).crop).toEqual({ x: 750, y: 488, width: 500, height: 375 });
    // About the left upper corner, which stays on the same pixel.
    expect(enlarged(close(), natural, 2, { x: -280, y: -210 }).crop).toEqual({ x: 500, y: 300, width: 500, height: 375 });
  });

  it("stops where the frame is full and where pixels run out", () => {
    const out = enlarged(close(), natural, 0.01);
    expect(out.crop).toEqual({ x: 0, y: 0, width: 2000, height: 1500 });
    const close_ = enlarged(close(), natural, 1000);
    expect(close_.crop.height).toBe(64);
    expect(inside(close_)).toBe(true);
  });

  it("is said as a number from the whole picture up, which can be set", () => {
    expect(zoomOf(close(), natural)).toBeCloseTo(2);
    expect(zoomRange(close(), natural).min).toBe(1);
    expect(zoomRange(close(), natural).max).toBeCloseTo(1500 / 64, 0);
    expect(zoomedTo(close(), natural, 4).crop.width).toBe(500);
  });

  it("pulls the frame by a side, and the picture lies still", () => {
    const pulledIn = pulled(close(), natural, "east", -56, 0, null);
    expect(pulledIn.crop).toEqual({ x: 500, y: 300, width: 900, height: 750 });
    expect(pulledIn).toMatchObject({ width: 504, height: 420, y: 720 });
    // The left side has not moved.
    expect(pulledIn.x - pulledIn.width / 2).toBeCloseTo(540 - 280);
  });

  it("pulls the frame by a corner, to its shape where one is set", () => {
    const pulledIn = pulled(close(), natural, "se", -112, -10, 4 / 3);
    expect(pulledIn.crop).toEqual({ x: 500, y: 300, width: 800, height: 600 });
    expect(pulledIn.x - pulledIn.width / 2).toBeCloseTo(260);
    expect(pulledIn.y - pulledIn.height / 2).toBeCloseTo(510);
  });

  it("never pulls the frame past the picture, nor under what can be taken hold of", () => {
    const wide = pulled(close(), natural, "west", -9999, 0, null);
    expect(wide.crop).toMatchObject({ x: 0, width: 1500 });
    expect(inside(wide)).toBe(true);
    const narrow = pulled(close(), natural, "west", 9999, 0, null);
    expect(narrow.width).toBeGreaterThanOrEqual(80);
    const square = pulled(close(), natural, "nw", -9999, -9999, 1);
    expect(inside(square)).toBe(true);
    expect(square.crop.width).toBe(square.crop.height);
  });

  it("pulls along the photo's own axes when it is tilted", () => {
    const tilted = { ...close(), tilt: 90 };
    // The print's right side points down the page: a pull downwards widens it.
    const wider = pulled(tilted, natural, "east", 0, 56, null);
    expect(wider.width).toBeCloseTo(616);
    expect(wider.x).toBeCloseTo(540);
    expect(wider.y).toBeCloseTo(748);
  });

  it("takes a shape in about the same piece of the picture", () => {
    const square = shaped(close(), natural, 1);
    expect(square.crop.width).toBe(square.crop.height);
    expect(square.crop.x + square.crop.width / 2).toBeCloseTo(1000, 0);
    expect(square.crop.y + square.crop.height / 2).toBeCloseTo(675, 0);
    // Pixels stay the size they were on the page.
    expect(scales(square)[0]).toBeCloseTo(0.56, 2);
    expect(inside(square)).toBe(true);
    // Back and forth does not creep in on the picture.
    const again = shaped(shaped(square, natural, 4 / 3), natural, 1);
    expect(Math.abs(again.crop.width - square.crop.width)).toBeLessThanOrEqual(2);
  });

  it("always gives what the schema reads", () => {
    const item = photo();
    for (const made of [slid(item, natural, 3.7, 1.1), enlarged(item, natural, 1.37), pulled(item, natural, "nw", 33.3, 12.1, null), shaped(item, natural, 3 / 4)]) {
      expect(readItem(made).ok).toBe(true);
    }
  });
});

describe("the shapes a crop may take", () => {
  it("are none, the picture's own, a square, and two upright and wide", () => {
    const natural = { width: 3000, height: 2000 };
    expect(SHAPES.map((shape) => ratioOf(shape, natural))).toEqual([null, 1.5, 1, 0.75, 4 / 3]);
  });
});
