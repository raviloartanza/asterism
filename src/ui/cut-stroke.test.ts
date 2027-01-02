// The line as it is drawn on the cutting table (DESIGN.md, Photos and Mounts): smoothed a
// little, shut within 40 units of its start once it has left it, and cut as a shape.
import { describe, expect, it } from "vitest";
import { areaOf, boundsOf, type Point } from "@/book/cut-line";
import { cutOf, drawTo, shutsAt, startLine } from "./cut-stroke";

const along = (points: Point[], line = startLine(points[0]), step = 2) => {
  for (const point of points.slice(1)) drawTo(line, point, step);
  return line;
};
const circle = (n: number, r = 200, cx = 300, cy = 300): Point[] =>
  Array.from({ length: n }, (_, at) => [cx + r * Math.cos((at / n) * Math.PI * 2), cy + r * Math.sin((at / n) * Math.PI * 2)]);
const whole = { x: 0, y: 0, width: 800, height: 600 };

describe("a line being drawn", () => {
  it("is smoothed a little: a shaking hand makes a steadier line, which still ends where the hand is", () => {
    const shaking = Array.from({ length: 101 }, (_, at): Point => [at * 4, at % 2 ? 6 : -6]);
    const line = along(shaking);
    const heights = line.points.slice(5).map(([, y]) => Math.abs(y));
    expect(Math.max(...heights)).toBeLessThan(4);
    expect(line.points.at(-1)![0]).toBeGreaterThan(390);
  });

  it("keeps no two points nearer than the step", () => {
    const line = along([[0, 0], [1, 0], [1.5, 0], [2, 0], [40, 0]], undefined, 4);
    expect(line.points).toHaveLength(2);
  });

  it("never holds more than it may, however long the hand goes on", () => {
    const line = startLine([0, 0]);
    for (let at = 1; at < 20000; at++) drawTo(line, [at % 700, Math.floor(at / 700) * 3], 1);
    expect(line.points.length).toBeLessThanOrEqual(4000);
  });

  it("shuts near its start only once it has been far from it", () => {
    const line = startLine([100, 100]);
    drawTo(line, [120, 100], 2);
    expect(shutsAt(line, [101, 100], 40)).toBe(false);
    for (let x = 120; x <= 300; x += 10) drawTo(line, [x, 100], 2);
    expect(shutsAt(line, [110, 105], 40)).toBe(true);
    expect(shutsAt(line, [200, 100], 40)).toBe(false);
  });
});

describe("what is cut", () => {
  it("is the shape the line goes round", () => {
    const cut = cutOf(circle(60), whole, 10)!;
    expect(Math.abs(areaOf(cut))).toBeGreaterThan(0.98 * Math.PI * 200 * 200);
  });

  it("is kept inside the picture, where the hand ran off it", () => {
    const cut = cutOf(circle(60, 200, 50, 50), whole, 10)!;
    const box = boundsOf(cut);
    expect([box.x, box.y]).toEqual([0, 0]);
  });

  it("is nothing where it is smaller than the least, or goes round nothing", () => {
    expect(cutOf(circle(30, 4), whole, 10)).toBeNull();
    expect(cutOf([[0, 0], [100, 100], [200, 200]], whole, 10)).toBeNull();
    expect(cutOf([[0, 0], [100, 100]], whole, 10)).toBeNull();
    expect(cutOf([], whole, 10)).toBeNull();
  });

  it("is never more points than a line may keep", () => {
    const wavy = circle(3000, 250).map(([x, y], at): Point => [x + (at % 3), y]);
    const cut = cutOf(wavy, whole, 10)!;
    expect(cut.length).toBeLessThanOrEqual(2000);
    expect(cut.length).toBeGreaterThan(50);
  });
});
