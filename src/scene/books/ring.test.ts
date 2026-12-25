import { describe, expect, it } from "vitest";
import { BACK } from "./model";
import { BETWEEN, IN, paintHoles, shutLoop, THICK, WIRES, wires } from "./ring";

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
