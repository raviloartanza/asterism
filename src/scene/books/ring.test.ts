import { describe, expect, it } from "vitest";
import { BACK } from "./model";
import { BETWEEN, IN, loopAt, paintHoles, shutLoop, THICK, WIRES, wires } from "./ring";

describe("the strip of a leaf on a wire", () => {
  it("has its holes and nothing else painted on it, so that the leaf's own paper shows between them", () => {
    const painted: [number, number][] = [];
    const context = {
      fillRect: (_x: number, _y: number, width: number, height: number) => painted.push([width, height]),
      arc: (_x: number, _y: number, radius: number) => painted.push([2 * radius, 2 * radius]),
      beginPath: () => {},
      fill: () => {},
      stroke: () => {},
    };
    paintHoles(context as unknown as OffscreenCanvasRenderingContext2D, "white", "black");
    expect(painted.length).toBeGreaterThanOrEqual(WIRES.length);
    // No mark is larger than a hole and its lip.
    for (const [width, height] of painted) expect(Math.max(width, height)).toBeLessThan(18);
  });
});

describe("the wire of a shut book", () => {
  it("lies on the cover from its hole round past the spine, not only about the hole", () => {
    const face = 0.14;
    const [round, sides] = [28, 7];
    const { geometry, shape } = wires(0.005, round, sides);
    const { x, z, across, deep } = shutLoop(face);
    shape(x, z, across, deep);
    // What of one wire stands above the front board's face, across the book from the spine.
    const above: number[] = [];
    const position = geometry.getAttribute("position");
    for (let i = 0; i < (round + 1) * (sides + 1); i++) if (position.getZ(i) > face) above.push(position.getX(i));
    expect(Math.min(...above)).toBeLessThan(0);
    expect(Math.max(...above)).toBeGreaterThan(IN - 0.008);
    geometry.dispose();
  });
});

// On the laptop's shelf a page width is about 220 px: the wire has to read at that size.
describe("the wire of a shut book on the shelf", () => {
  it("stands proud of both covers, so that its loops show in the outline", () => {
    const face = 0.14;
    expect(shutLoop(face).deep - (face - BACK) / 2).toBeGreaterThanOrEqual(0.015);
  });

  it("keeps the two wires of a pair apart, so that they read as two loops and not one thick line", () => {
    const gap = BETWEEN - 2 * THICK.coarse;
    expect(gap).toBeGreaterThanOrEqual(0.006);
  });
});

describe("the wire while the cover swings", () => {
  const shut = shutLoop(0.14);

  it("keeps its size round the spine until the cover is well open, so that no hole is left without its wire", () => {
    for (let k = 0; k <= 0.55; k += 0.05) expect(loopAt(k, shut, 0.03)).toEqual(shut);
  });

  it("draws in by degrees to lie low across the channel once the book is flat", () => {
    const flat = loopAt(1, shut, 0.03);
    expect([flat.x, flat.across]).toEqual([0, 0.03]);
    expect(flat.deep).toBeLessThan(0.03);
    const heights = Array.from({ length: 21 }, (_, i) => loopAt(i / 20, shut, 0.03).deep);
    for (let i = 1; i < heights.length; i++) expect(heights[i - 1] - heights[i]).toBeGreaterThanOrEqual(0);
    // Not in one jump.
    for (let i = 1; i < heights.length; i++) expect(heights[i - 1] - heights[i]).toBeLessThan((shut.deep - flat.deep) / 4);
  });
});

describe("the wire through the front cover as it swings", () => {
  const face = 0.32;
  const shut = shutLoop(face);
  /** Where the hole in the front cover is found on its way: raised, upright, and well over. */
  const way = [
    { k: 0.18, x: -0.073, z: 0.305 },
    { k: 0.25, x: -0.11, z: 0.285 },
    { k: 0.5, x: -0.154, z: 0.123 },
  ];

  it("passes through that hole and through the back board's, round as a ring is", () => {
    for (const { k, ...hole } of way) {
      const made = loopAt(k, shut, 0.03, undefined, hole);
      expect([made.square, made.across - made.deep]).toEqual([1, 0]);
      expect(Math.hypot(hole.x - made.x, hole.z - made.z)).toBeCloseTo(made.across, 6);
      expect(Math.hypot(IN - made.x, BACK - made.z)).toBeCloseTo(made.across, 6);
    }
  });

  it("is the shut book's round while the cover is down, and lies flat in the end wherever the hole is", () => {
    expect(loopAt(0, shut, 0.03, undefined, { x: IN, z: face })).toEqual(shut);
    expect(loopAt(1, shut, 0.03, undefined, { x: -IN, z: BACK })).toEqual(loopAt(1, shut, 0.03));
  });
});
