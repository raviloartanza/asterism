// The die-cut edge round a piece (DESIGN.md, Photos and Mounts; Craft of Every Asset): of even
// width, rounded off into narrow bays, the same shape at every size.
import { describe, expect, it } from "vitest";
import { areaOf, boundsOf, type Point } from "@/book/cut-line";
import { outlineOf } from "./outline";

const distance = ([x, y]: Point, line: readonly Point[]) =>
  Math.min(
    ...line.map(([ax, ay], at) => {
      const [bx, by] = line[(at + 1) % line.length];
      const dx = bx - ax;
      const dy = by - ay;
      const along = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - along * dx, y - ay - along * dy);
    }),
  );

const holds = ([x, y]: Point, shape: readonly Point[]) => {
  let inside = false;
  shape.forEach(([ax, ay], at) => {
    const [bx, by] = shape[(at + 1) % shape.length];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
  });
  return inside;
};

const square: Point[] = [
  [0, 0],
  [200, 0],
  [200, 200],
  [0, 200],
];

/** A square with a bay cut into its top, as wide as asked. */
const bay = (width: number): Point[] => [
  [0, 0],
  [150 - width / 2, 0],
  [150 - width / 2, 150],
  [150 + width / 2, 150],
  [150 + width / 2, 0],
  [300, 0],
  [300, 300],
  [0, 300],
];

describe("the edge round a piece", () => {
  it("runs the same distance out from it everywhere", () => {
    const outline = outlineOf(square, 12, 16);
    for (const point of outline) expect(distance(point, square)).toBeGreaterThan(11.4);
    for (const point of outline) expect(distance(point, square)).toBeLessThan(12.6);
    const bounds = boundsOf(outline);
    expect(bounds.x).toBeCloseTo(-12, 0);
    expect(bounds.width).toBeCloseTo(224, 0);
    // Rounded at the corners, as a die cuts: nothing reaches into the very corner.
    expect(holds([-11, -11], outline)).toBe(false);
    expect(holds([-8, -8], outline)).toBe(true);
    expect(areaOf(outline)).toBeGreaterThan(0);
  });

  it("closes a narrow bay with a round sweep, and follows a wide one in", () => {
    const narrow = outlineOf(bay(40), 12, 16);
    expect(holds([150, 30], narrow)).toBe(true);
    // Its mouth is not straight across: the edge sweeps a little into it.
    expect(holds([150, -11], narrow)).toBe(false);
    const wide = outlineOf(bay(120), 12, 16);
    expect(holds([150, 30], wide)).toBe(false);
    expect(holds([95, 30], wide)).toBe(true);
    for (const point of wide) expect(distance(point, bay(120))).toBeGreaterThan(11.3);
  });

  it("is the same shape at every size", () => {
    const small = outlineOf(square, 12, 16);
    const large = outlineOf(
      square.map(([x, y]): Point => [x * 5, y * 5]),
      60,
      80,
    );
    expect(areaOf(large) / areaOf(small)).toBeCloseTo(25, 1);
    expect(boundsOf(large).width / boundsOf(small).width).toBeCloseTo(5, 2);
  });

  it("goes round a thing much thinner than itself, such as a mast", () => {
    const mast: Point[] = [
      [0, 0],
      [3, 0],
      [3, 400],
      [0, 400],
    ];
    const outline = outlineOf(mast, 12, 16);
    expect(boundsOf(outline).width).toBeCloseTo(27, 0);
    expect(boundsOf(outline).height).toBeCloseTo(424, 0);
  });

  it("is one loop with no more points than it needs", () => {
    const star = Array.from({ length: 60 }, (_, at): Point => {
      const angle = (at / 60) * Math.PI * 2;
      const radius = at % 2 ? 250 : 400;
      return [radius * Math.cos(angle), radius * Math.sin(angle)];
    });
    const outline = outlineOf(star, 14, 20);
    expect(outline.length).toBeGreaterThan(60);
    expect(outline.length).toBeLessThan(900);
  });

  it("is nothing round nothing", () => {
    expect(outlineOf([], 12, 16)).toEqual([]);
    expect(
      outlineOf(
        [
          [1, 1],
          [2, 2],
        ],
        12,
        16,
      ),
    ).toEqual([]);
  });
});
