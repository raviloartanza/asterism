// A line drawn round something in a photo (DESIGN.md, Photos and Mounts): what is cut where it
// crosses itself, and how a line of thousands of points is kept small.
import { describe, expect, it } from "vitest";
import { areaOf, boundsOf, largestShape, MAX_CUT_POINTS, thinned, within, type Point } from "./cut-line";

const square = (x: number, y: number, side: number): Point[] => [
  [x, y],
  [x + side, y],
  [x + side, y + side],
  [x, y + side],
];

const areaIs = (line: readonly Point[], area: number) => expect(Math.abs(areaOf(line))).toBeCloseTo(area, 0);

const circle = (points: number, radius: number): Point[] =>
  Array.from({ length: points }, (_, at) => {
    const angle = (at / points) * Math.PI * 2;
    return [500 + Math.cos(angle) * radius, 500 + Math.sin(angle) * radius];
  });

describe("the largest shape a line encloses", () => {
  it("is the line itself where it does not cross itself, whichever way round it was drawn", () => {
    areaIs(largestShape(square(10, 10, 100)), 10_000);
    areaIs(largestShape(square(10, 10, 100).reverse()), 10_000);
    expect(largestShape(square(10, 10, 100))).toHaveLength(4);
  });

  it("is the larger loop of a figure of eight", () => {
    // Two triangles that meet where the line crosses: one of side 100, one of side 40.
    const line: Point[] = [
      [0, 0],
      [140, 140],
      [140, 100],
      [0, 240],
    ];
    // Crossing at (y = x and y = 240 - x): (120, 120).
    const shape = largestShape(line);
    areaIs(shape, (240 * 120) / 2);
  });

  it("drops the tail of an end drawn past its start", () => {
    const line: Point[] = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
      [0, -10],
    ];
    // The last leg runs along the left side and out over the first, and crosses nothing else.
    const shape = largestShape([...line.slice(0, 4), [-2, 20], [12, -12]]);
    expect(Math.abs(areaOf(shape))).toBeGreaterThan(9_700);
    expect(Math.abs(areaOf(shape))).toBeLessThan(10_300);
    expect(boundsOf(shape).y).toBeGreaterThanOrEqual(-0.001);
  });

  it("leaves out a small loop the hand made on the way", () => {
    const line: Point[] = [
      [0, 0],
      [60, 0],
      [40, -30],
      [40, 20],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    const shape = largestShape(line);
    expect(boundsOf(shape).y).toBeGreaterThanOrEqual(-0.001);
    expect(Math.abs(areaOf(shape))).toBeGreaterThan(9_000);
  });

  it("has an end for a line traced back along itself", () => {
    const shape = largestShape([
      [0, 0],
      [100, 0],
      [40, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ]);
    areaIs(shape, 10_000);
  });

  it("encloses nothing where all its points lie on one line", () => {
    areaIs(
      largestShape([
        [0, 0],
        [50, 50],
        [100, 100],
      ]),
      0,
    );
    areaIs(largestShape([[3, 3]]), 0);
    areaIs(largestShape([]), 0);
  });

  it("does not care that a pen trembled", () => {
    let seed = 3;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const trembling = circle(600, 300).map(([x, y]): Point => [x + random() * 6 - 3, y + random() * 6 - 3]);
    const area = Math.abs(areaOf(largestShape(trembling)));
    expect(area).toBeGreaterThan(Math.PI * 300 * 300 * 0.98);
    expect(area).toBeLessThan(Math.PI * 300 * 300 * 1.02);
  });
});

describe("a line kept small", () => {
  it("keeps the shape of five thousand points in a few hundred", () => {
    const line = thinned(circle(5000, 400), 0.6, MAX_CUT_POINTS);
    expect(line.length).toBeLessThan(300);
    expect(Math.abs(areaOf(line))).toBeGreaterThan(Math.PI * 400 * 400 * 0.995);
  });

  it("never has more points than it is allowed, coarser where it must be", () => {
    let seed = 5;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const noisy = circle(20_000, 900).map(([x, y]): Point => [x + random() * 40, y + random() * 40]);
    expect(thinned(noisy, 0.5, 500).length).toBeLessThanOrEqual(500);
  });

  it("keeps every corner of a square", () => {
    const line = thinned(
      square(0, 0, 100).flatMap(([x, y], at, all): Point[] => {
        const [u, v] = all[(at + 1) % all.length];
        return Array.from({ length: 20 }, (_, step): Point => [x + ((u - x) * step) / 20, y + ((v - y) * step) / 20]);
      }),
      0.5,
      MAX_CUT_POINTS,
    );
    expect(line).toHaveLength(4);
    areaIs(line, 10_000);
  });
});

describe("a point of the line", () => {
  it("stays on the photo where the hand ran off it", () => {
    const frame = { x: 100, y: 50, width: 200, height: 100 };
    expect(within([0, 0], frame)).toEqual([100, 50]);
    expect(within([999, 999], frame)).toEqual([300, 150]);
    expect(within([120, 60], frame)).toEqual([120, 60]);
  });
});
