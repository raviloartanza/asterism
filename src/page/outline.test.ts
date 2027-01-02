// The outline of a line of the pen or of gold (DESIGN.md, Drawing): swelling with its
// bearing, fine at its ends, a little uneven at its edge, a dot where it is a tap, and the same
// outline every time.
import { describe, expect, it } from "vitest";
import type { Stroke } from "@/book/types";
import { outlineOf } from "./outline";

type Pen = Extract<Stroke, { tool: "pen" }>;

/** A straight line across, a place every four units, borne on evenly. */
const line = (length: number, width: number, pressure = 50): Pen => ({
  tool: "pen",
  width,
  colour: "paper-ink",
  finish: "ink",
  points: Array.from({ length: length / 4 + 1 }, (_, at) => [1000 + at * 40, 2000, pressure]).flat(),
});

/** How thick the outline is where it crosses `x`, from its highest to its lowest there. */
function thickness(outline: number[][], x: number) {
  const across: number[] = [];
  outline.forEach(([ax, ay], at) => {
    const [bx, by] = outline[(at + 1) % outline.length];
    if ((ax - x) * (bx - x) > 0 || ax === bx) return;
    across.push(ay + ((by - ay) * (x - ax)) / (bx - ax));
  });
  return Math.max(...across) - Math.min(...across);
}

describe("the outline of a line", () => {
  it("is as thick as its width where the hand bears as it does at rest", () => {
    expect(thickness(outlineOf(line(400, 16)), 300)).toBeGreaterThan(14);
    expect(thickness(outlineOf(line(400, 16)), 300)).toBeLessThan(18);
  });

  it("swells with the bearing and thins without it", () => {
    expect(thickness(outlineOf(line(400, 16, 90)), 300)).toBeGreaterThan(22);
    expect(thickness(outlineOf(line(400, 16, 10)), 300)).toBeLessThan(10);
  });

  it("runs out fine at both ends", () => {
    const outline = outlineOf(line(400, 16));
    const middle = thickness(outline, 300);
    expect(thickness(outline, 103)).toBeLessThan(middle * 0.6);
    expect(thickness(outline, 497)).toBeLessThan(middle * 0.6);
  });

  it("ends round and fine, never in a needle's point", () => {
    const outline = outlineOf(line(400, 16));
    const middle = thickness(outline, 300);
    // A unit in from either end the round of the nib is there: a quarter of the line and more.
    for (const x of [101, 499]) expect(thickness(outline, x)).toBeGreaterThan(middle * 0.25);
  });

  it("is a round dot where it is one place, and a short one where it is hardly longer", () => {
    for (const points of [[1000, 2000, 50], [1000, 2000, 50, 1010, 2000, 50]]) {
      const outline = outlineOf({ ...line(4, 16), points });
      const xs = outline.map(([x]) => x);
      const ys = outline.map(([, y]) => y);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(12);
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(12);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(20);
    }
  });

  it("is a little uneven at its edge, and the same every time", () => {
    const outline = outlineOf(line(400, 16));
    const thick = Array.from({ length: 40 }, (_, at) => thickness(outline, 200 + at * 5));
    expect(Math.max(...thick) - Math.min(...thick)).toBeGreaterThan(0.3);
    expect(Math.max(...thick) - Math.min(...thick)).toBeLessThan(2.5);
    expect(outlineOf(line(400, 16))).toEqual(outline);
  });

  it("does not move what is drawn already when the line grows", () => {
    const short = outlineOf(line(200, 16));
    const long = outlineOf(line(400, 16));
    expect(thickness(long, 180)).toBeCloseTo(thickness(short, 180), 6);
  });
});
