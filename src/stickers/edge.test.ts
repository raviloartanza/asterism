// The edge of a piece as every sticker wears it (DESIGN.md, Photos and Mounts; Craft of Every
// Asset): as wide in proportion at every size, so that sizing it changes nothing of its shape.
import { describe, expect, it } from "vitest";
import { boundsOf, type Point } from "@/book/cut-line";
import { dieOf, EDGE, edgeOf } from "./edge";

const square: Point[] = [
  [0, 0],
  [400, 0],
  [400, 300],
  [0, 300],
];

describe("the edge of a sticker", () => {
  it("is a share of the longer side, whatever the size", () => {
    expect(edgeOf(400, 300)).toBeCloseTo(400 * EDGE);
    expect(edgeOf(150, 600)).toBeCloseTo(600 * EDGE);
  });

  it("stands that far round the subject, about its middle", () => {
    const box = boundsOf(dieOf(square));
    const out = edgeOf(400, 300);
    expect(box.x).toBeCloseTo(-200 - out, 0);
    expect(box.y).toBeCloseTo(-150 - out, 0);
    expect(box.width).toBeCloseTo(400 + out * 2, 0);
  });

  it("has the same shape for a line drawn twice as large", () => {
    const twice = dieOf(square.map(([x, y]) => [x * 2, y * 2] as const));
    const [one, two] = [boundsOf(dieOf(square)), boundsOf(twice)];
    expect(two.width / one.width).toBeCloseTo(2, 2);
  });

  it("can stand further out, for the line that shows it is selected", () => {
    expect(boundsOf(dieOf(square, 10)).width).toBeCloseTo(boundsOf(dieOf(square)).width + 20, 0);
  });

  it("is worked out in a moment for a line of many points", () => {
    const round = Array.from({ length: 2000 }, (_, at): Point => {
      const angle = (at / 2000) * Math.PI * 2;
      const far = 500 + 40 * Math.sin(angle * 23);
      return [600 + far * Math.cos(angle), 600 + far * Math.sin(angle)];
    });
    const from = performance.now();
    expect(dieOf(round).length).toBeGreaterThan(100);
    expect(performance.now() - from).toBeLessThan(1000);
  });
});
