import { describe, expect, it } from "vitest";
import { gildingPath, headAt } from "./gilding";

/** A figure of an L: 300 units right, then 100 down, then 100 more. */
const figure = {
  stars: [
    { x: 100, y: 100 },
    { x: 400, y: 100 },
    { x: 400, y: 200 },
    { x: 400, y: 300 },
  ],
  lines: [
    [0, 1],
    [1, 2],
    [2, 3],
  ] as [number, number][],
};

describe("the way the gilding takes", () => {
  it("runs along the lines in order, each taking its share of the figure's length", () => {
    const { lines } = gildingPath(figure);
    expect(lines.map(({ start, end }) => [start, end])).toEqual([
      [0, 0.6],
      [0.6, 0.8],
      [0.8, 1],
    ]);
    expect(lines[0].from).toEqual(figure.stars[0]);
    expect(lines[0].to).toEqual(figure.stars[1]);
  });

  it("says when it first reaches each star", () => {
    expect(gildingPath(figure).stars).toEqual([0, 0.6, 0.8, 1]);
  });

  it("reaches a star where the figure branches and closes only the first time", () => {
    const branched = { stars: figure.stars.slice(0, 3), lines: [[0, 1], [1, 2], [2, 0]] as [number, number][] };
    expect(gildingPath(branched).stars[0]).toBe(0);
  });

  it("has its head somewhere on the lines, at the share it has come", () => {
    const path = gildingPath(figure);
    expect(headAt(path, 0)).toEqual({ x: 100, y: 100 });
    expect(headAt(path, 0.3)).toEqual({ x: 250, y: 100 });
    expect(headAt(path, 0.7).y).toBeCloseTo(150, 6);
    expect(headAt(path, 1)).toEqual({ x: 400, y: 300 });
    expect(headAt(path, 1.1)).toEqual({ x: 400, y: 300 });
  });

  it("writes into the point it is given, making nothing", () => {
    const into = { x: 0, y: 0 };
    expect(headAt(gildingPath(figure), 0.3, into)).toBe(into);
  });

  it("has nothing to run along without lines", () => {
    const bare = gildingPath({ stars: [], lines: [] });
    expect(bare.lines).toEqual([]);
    expect(headAt(bare, 0.5)).toEqual({ x: 0, y: 0 });
  });
});
