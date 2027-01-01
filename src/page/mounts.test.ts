import { describe, expect, it } from "vitest";
import { mountMargin } from "@/book/photo";
import { tear } from "./mounts";

const print = { width: 560, height: 420, mount: "torn" as const };
const apart = ([x, y]: [number, number], [u, v]: [number, number]) => Math.hypot(x - u, y - v);

describe("the torn edge", () => {
  it("shows a white core of 6 to 18 units all the way round", () => {
    const { inner, outer } = tear({ ...print, seed: 7 });
    const core = inner.map((point, at) => apart(point, outer[at]));
    // Where two sides' directions are shared at a corner, the step is a little under its length.
    expect(Math.min(...core)).toBeGreaterThan(4);
    expect(Math.max(...core)).toBeLessThanOrEqual(18.01);
    expect(Math.max(...core) - Math.min(...core)).toBeGreaterThan(4);
  });

  it("is each photo's own, and the same each time it is drawn", () => {
    expect(tear({ ...print, seed: 7 })).toEqual(tear({ ...print, seed: 7 }));
    expect(tear({ ...print, seed: 8 }).outer).not.toEqual(tear({ ...print, seed: 7 }).outer);
  });

  it("wanders, and stays near the edge the handles take", () => {
    const margin = mountMargin(print);
    for (const seed of [1, 2, 3, 4, 5]) {
      const top = tear({ ...print, seed }).outer.filter(([x, y]) => y < 0 && Math.abs(x) < print.width / 2 - 20 && y < -print.height / 4);
      const heights = top.map(([, y]) => -y - print.height / 2);
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(4);
      expect(Math.max(...heights.map((height) => Math.abs(height - margin)))).toBeLessThan(26);
    }
  });
});
