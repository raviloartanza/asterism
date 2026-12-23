import { describe, expect, it } from "vitest";
import { newTextBox } from "@/book/new";
import {
  bounds,
  corners,
  grownFromTop,
  keptOnPage,
  layoutLines,
  moved,
  resized,
  tilted,
  topLeft,
  withinBottom,
} from "./geometry";

const box = (over: Partial<ReturnType<typeof newTextBox>> = {}) =>
  newTextBox({ id: "a", x: 540, y: 720, width: 400, text: "one", lines: ["one"], ...over });

const rounded = (point: { x: number; y: number }) => ({ x: Math.round(point.x), y: Math.round(point.y) });

describe("a box on the page", () => {
  it("has its corners about its centre, turned by its tilt", () => {
    const flat = box({ lines: ["a", "b"], size: 40, lineSpacing: 1.25 });
    expect(flat.height).toBe(100);
    expect(corners(flat).map(rounded)).toEqual([
      { x: 340, y: 670 },
      { x: 740, y: 670 },
      { x: 740, y: 770 },
      { x: 340, y: 770 },
    ]);
    const quarter = { ...flat, tilt: 90 };
    expect(rounded(corners(quarter)[0])).toEqual({ x: 590, y: 520 });
    expect(bounds(quarter)).toMatchObject({ top: 520, bottom: 920 });
  });

  it("grows downward from where it starts, however it is tilted", () => {
    for (const tilt of [0, 17, -90]) {
      const before = box({ tilt });
      const after = grownFromTop(before, 200);
      expect(after.height).toBe(200);
      expect(rounded(topLeft(after))).toEqual(rounded(topLeft(before)));
    }
  });

  it("stays on the page when it is moved", () => {
    expect(moved(box(), 10, -20)).toMatchObject({ x: 550, y: 700 });
    expect(bounds(moved(box(), 5000, 5000))).toMatchObject({ right: 1080, bottom: 1440 });
    expect(bounds(moved(box(), -5000, -5000))).toMatchObject({ left: 0, top: 0 });
    // Longer than the page one way: it stays in the middle of that way.
    expect(keptOnPage(box({ width: 2000 })).x).toBe(540);
  });

  it("knows whether it ends above the bottom of the page", () => {
    expect(withinBottom(box({ y: 1400 }))).toBe(true);
    expect(withinBottom(box({ y: 1430 }))).toBe(false);
    expect(withinBottom(box({ y: 1390, tilt: 45 }))).toBe(false);
  });

  it("is made wider or narrower from its right side, between sensible widths", () => {
    const wide = resized(box(), 700, 80);
    expect(wide).toMatchObject({ width: 700, height: 80 });
    expect(rounded(topLeft(wide))).toEqual(rounded(topLeft(box())));
    expect(resized(box(), 10, 35).width).toBe(120);
    expect(resized(box(), 5000, 35).width).toBe(1080);
  });

  it("tilts about its centre, snapping straight near level, and stays on the page", () => {
    expect(tilted(box(), 33.4)).toMatchObject({ tilt: 33, x: 540, y: 720 });
    expect(tilted(box(), 2).tilt).toBe(0);
    expect(tilted(box(), -181).tilt).toBe(179);
    expect(bounds(tilted(box({ x: 210, y: 30 }), 90)).top).toBeGreaterThanOrEqual(-1e-6);
  });
});

describe("the lines of a text box", () => {
  const metrics = { ascent: 24, descent: 8 };

  it("puts each baseline in the middle of its line, as the browser does", () => {
    const layout = layoutLines(
      box({ size: 32, lineSpacing: 1.5, lines: ["first", "", "third"] }),
      metrics,
    );
    expect(layout.map((line) => [line.text, line.x, line.baseline])).toEqual([
      ["first", 0, 32],
      ["", 0, 80],
      ["third", 0, 128],
    ]);
  });

  // Chromium puts a 46 px line of Rock Salt (ascent 73, descent 35, in 57.5) at 47, not 47.75.
  it("shares a line's spare height in whole units above it, as the browser does", () => {
    const layout = layoutLines(box({ size: 46, lineSpacing: 1.25, lines: ["a", "b"] }), {
      ascent: 73,
      descent: 35,
    });
    expect(layout.map((line) => line.baseline)).toEqual([47, 104.5]);
  });

  it("anchors the lines where the alignment says", () => {
    expect(layoutLines(box({ align: "centre" }), metrics)[0]).toMatchObject({ x: 200, anchor: "middle" });
    expect(layoutLines(box({ align: "right" }), metrics)[0]).toMatchObject({ x: 400, anchor: "end" });
  });
});
