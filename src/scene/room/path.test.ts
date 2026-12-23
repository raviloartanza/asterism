import { describe, expect, it } from "vitest";
import { cut, parsePath, poly, scallops } from "./path";

describe("the paths pieces are cut along", () => {
  it("reads the path commands the drawing uses, part by part", () => {
    const parts = parsePath("M0 0 L10 0 Q10 10 0 10 Z M2 2 C3 2 4 3 4 4 Z");
    expect(parts).toHaveLength(2);
    expect(parts[0]).toEqual([
      ["M", 0, 0],
      ["L", 10, 0],
      ["Q", 10, 10, 0, 10],
      ["Z"],
    ]);
    expect(parts[1][1]).toEqual(["C", 3, 2, 4, 3, 4, 4]);
    expect(() => parsePath("M0 0 h10")).toThrow();
  });

  it("cuts by hand: the edges stray a little, the same way every time", () => {
    const square: [number, number][] = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    const one = poly(square, { seed: 3, wander: 1 });
    expect(one).toBe(poly(square, { seed: 3, wander: 1 }));
    expect(one).not.toBe(poly(square, { seed: 4, wander: 1 }));
    const points = parsePath(one)[0].flatMap((command) =>
      command.length > 1 ? [[command.at(-2) as number, command.at(-1) as number]] : [],
    );
    expect(points.length).toBeGreaterThan(8);
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(-1);
      expect(x).toBeLessThanOrEqual(101);
      expect(y).toBeGreaterThanOrEqual(-1);
      expect(y).toBeLessThanOrEqual(101);
    }
    expect(cut(square, 1)).toBe(poly(square, { seed: 1 }));
  });

  it("hangs scallops of uneven width under an edge", () => {
    const hem = parsePath(scallops(0, 200, 0, { drop: 6, count: 8, seed: 5 }))[0];
    const ends = hem.filter((command) => command[0] === "Q").map((command) => command[3] as number);
    const widths = ends.map((x, i) => Math.abs(x - (i ? ends[i - 1] : 200)));
    expect(ends).toHaveLength(8);
    expect(new Set(widths.map((width) => width.toFixed(1))).size).toBeGreaterThan(4);
  });
});
