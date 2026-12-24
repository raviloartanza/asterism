import { afterEach, describe, expect, it, vi } from "vitest";
import { MARBLE, marbling, paintMarbling, warmMarbling, type Marbling } from "./marble";

/** The ink that lies on top at a point of the sheet; 0 is the water. */
function inkAt({ points, starts, inks }: Marbling, x: number, y: number) {
  for (let drop = inks.length - 1; drop >= 0; drop--) {
    let inside = false;
    const [from, to] = [starts[drop], starts[drop + 1]];
    for (let i = from, j = to - 1; i < to; j = i++) {
      const [xi, yi, xj, yj] = [points[2 * i], points[2 * i + 1], points[2 * j], points[2 * j + 1]];
      if (yi > y !== yj > y && x < xj + ((xi - xj) * (y - yj)) / (yi - yj)) inside = !inside;
    }
    if (inside) return inks[drop];
  }
  return 0;
}

describe("marbled paper", () => {
  const sheet = marbling(3);
  afterEach(() => void vi.restoreAllMocks());

  /** A clock that moves on a millisecond each time it is looked at. */
  const ticking = () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => (now += 1));
  };

  it("comes out the same every time from the same seed, and another from another", () => {
    expect(marbling(3).points).toEqual(sheet.points);
    expect(marbling(4).points).not.toEqual(sheet.points);
  });

  it("shows every ink, and no one of them drowns the others", () => {
    const seen = new Array(5).fill(0);
    let total = 0;
    for (let x = 8; x < MARBLE.width; x += 16) {
      for (let y = 8; y < MARBLE.height; y += 16) {
        seen[inkAt(sheet, x, y)]++;
        total++;
      }
    }
    for (const count of seen) expect(count).toBeGreaterThan(0);
    for (const count of seen) expect(count / total).toBeLessThan(0.65);
    // White is the second colour of the paper (DESIGN.md, Book Models).
    expect(seen[1] / total).toBeGreaterThan(0.1);
  });

  it("is combed into veins and not left in drops", () => {
    const { points, starts, inks } = sheet;
    const slenderness: number[] = [];
    for (let drop = 0; drop < inks.length; drop++) {
      let [round, area] = [0, 0];
      const [from, to] = [starts[drop], starts[drop + 1]];
      for (let i = from, j = to - 1; i < to; j = i++) {
        const [xi, yi, xj, yj] = [points[2 * i], points[2 * i + 1], points[2 * j], points[2 * j + 1]];
        round += Math.hypot(xi - xj, yi - yj);
        area += (xj * yi - xi * yj) / 2;
      }
      slenderness.push((round * round) / Math.abs(area));
    }
    slenderness.sort((a, b) => a - b);
    // A circle scores 4π, about 12.6.
    expect(slenderness[Math.floor(slenderness.length / 2)]).toBeGreaterThan(40);
  });

  it("keeps its outlines smooth and few enough to paint at once", () => {
    const { points, starts } = sheet;
    let longest = 0;
    for (let drop = 0; drop + 1 < starts.length; drop++) {
      for (let i = starts[drop] + 1; i < starts[drop + 1]; i++) {
        longest = Math.max(longest, Math.hypot(points[2 * i] - points[2 * i - 2], points[2 * i + 1] - points[2 * i - 1]));
      }
    }
    expect(longest).toBeLessThan(8);
    expect(points.length / 2).toBeLessThan(70_000);
  });

  it("never works on for long at a stretch, so that it holds nothing up", async () => {
    ticking();
    let pauses = 0;
    await warmMarbling(23, async () => void pauses++);
    // It looks at the clock many times in the working out of one spot, and pauses every few
    // milliseconds: a spot at a time, the first ones took some 40 ms of a phone's thread each.
    expect(pauses).toBeGreaterThan(200);
  });

  it("can be worked out between other work, and is then kept", async () => {
    ticking();
    let pauses = 0;
    const warmed = await warmMarbling(21, async () => void pauses++);
    expect(pauses).toBeGreaterThan(10);
    expect(marbling(21)).toBe(warmed);
  });

  it("is worked out once, however often it is asked for ahead", async () => {
    ticking();
    let pauses = 0;
    const pause = async () => void pauses++;
    const [first, second] = [warmMarbling(22, pause), warmMarbling(22, pause)];
    expect(second).toBe(first);
    await first;
    const taken = pauses;
    await warmMarbling(22, pause);
    expect(pauses).toBe(taken);
  });

  it("paints the water first and then each drop in the order it fell, deep and pale ones twice", () => {
    const done: string[] = [];
    const brush = {
      fillStyle: "" as unknown,
      globalAlpha: 1,
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      fill: () => done.push(`${brush.fillStyle}@${brush.globalAlpha}`),
      fillRect: () => done.push(`${brush.fillStyle}@${brush.globalAlpha}`),
    };
    paintMarbling(brush, sheet, (name) => name);
    expect(done.slice(0, 1)).toEqual(["sky@1"]);
    const perInk = [["sky@1"], ["white@1"], ["sky@1", "black@0.3"], ["sky@1", "white@0.45"], ["sky@1", "black@0.55"]];
    expect(done.slice(1)).toEqual(Array.from(sheet.inks).flatMap((ink) => perInk[ink]));
    expect(brush.globalAlpha).toBe(1);
  });
});
