import { describe, expect, it } from "vitest";
import { newTextBox } from "@/book/new";
import type { TextBox } from "@/book/types";
import {
  bounds,
  corners,
  grownFromTop,
  keptOnPage,
  layoutLines,
  moved,
  offPaper,
  onPaper,
  pastLastLine,
  resized,
  tilted,
  topLeft,
  withinBottom,
  type FontMetrics,
} from "./geometry";
import { LAST_RULE, RULES } from "./rules";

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
    // One that follows a few words is narrower than that already: it goes down to one letter's room.
    expect(resized(box({ width: 60 }), 68, 55).width).toBe(68);
    expect(resized(box({ width: 60 }), 10, 55).width).toBe(44);
  });

  it("tilts about its centre, snapping straight near level, and stays on the page", () => {
    expect(tilted(box(), 33.4)).toMatchObject({ tilt: 33, x: 540, y: 720 });
    expect(tilted(box(), 2).tilt).toBe(2);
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

describe("writing on the lines of lined and squared paper (PRD FR-16; DESIGN.md, Typography)", () => {
  /** Typefaces of several shapes: tall risers, deep tails, and a squat one. */
  const SHAPES: FontMetrics[] = [
    { ascent: 42, descent: 13 },
    { ascent: 35, descent: 9 },
    { ascent: 48, descent: 20 },
    { ascent: 30, descent: 8 },
  ];
  const box = (given: Partial<TextBox> = {}) =>
    newTextBox({ id: "t", x: 540, y: 600, width: 600, text: "a\nb\nc", lines: ["a", "b", "c"], ...given });
  const lined = { kind: "lined", tone: "white" } as const;
  const squared = { kind: "squared", tone: "white" } as const;

  /** Where the letters of each line stand, down the page. */
  const baselines = (shown: TextBox, metrics: FontMetrics) =>
    layoutLines(shown, metrics).map((line) => shown.y - shown.height / 2 + line.baseline);

  it.each(SHAPES)("stands every line 6 units above a rule, in a typeface shaped %o", (metrics) => {
    for (const paper of [lined, squared]) {
      for (const y of [300, 331, 357.5, 900]) {
        for (const size of [20, 44, 50, 64, 120]) {
          const shown = onPaper(box({ y, size }), paper, metrics);
          for (const baseline of baselines(shown, metrics)) {
            const lines = (baseline + 6 - RULES.first) / RULES.pitch;
            expect(lines).toBeCloseTo(Math.round(lines), 9);
          }
        }
      }
    }
  });

  // The last rule lined paper is given, above the foot of the sheet.
  it.each(SHAPES)("stands nothing below the last line of lined paper, at any size, shaped %o", (metrics) => {
    for (const size of [20, 44, 51, 84, 120]) {
      for (const lines of [["a"], ["a", "b", "c"]]) {
        const low = box({ y: 1400, size, lines, height: 0 });
        const last = baselines(onPaper(low, lined, metrics), metrics).at(-1)!;
        expect(last).toBeLessThanOrEqual(LAST_RULE - 6 + 1e-6);
        // As high as it need be and no higher: the next line down is past the last.
        expect(last).toBeGreaterThan(LAST_RULE - 6 - RULES.pitch);
        expect(pastLastLine(onPaper(low, lined, metrics, true), lined, metrics)).toBe(true);
        expect(pastLastLine(onPaper(low, lined, metrics), lined, metrics)).toBe(false);
      }
    }
    expect((LAST_RULE - RULES.first) % RULES.pitch).toBe(0);
    expect(pastLastLine(onPaper(box({ y: 1400 }), squared, metrics, true), squared, metrics)).toBe(false);
  });

  it("keeps one pace of the paper, or as many whole paces as its size needs", () => {
    const pace = (size: number) => onPaper(box({ size }), lined, SHAPES[0]).height / 3;
    expect([20, 44, 50, 51, 100, 101].map(pace)).toEqual([55, 55, 55, 110, 110, 165]);
  });

  it("goes to the line nearest to where it is", () => {
    const [metrics] = SHAPES;
    const first = baselines(onPaper(box({ y: 600 }), lined, metrics), metrics)[0];
    const lower = baselines(onPaper(box({ y: 600 + RULES.pitch }), lined, metrics), metrics)[0];
    expect(lower - first).toBe(RULES.pitch);
    expect(Math.abs(first - (600 - box().height / 2 + 45))).toBeLessThanOrEqual(RULES.pitch);
  });

  it("leaves plain, textured, and dotted paper, and tilted text, as they are", () => {
    for (const kind of ["plain", "textured", "dotted"] as const) {
      const given = box();
      expect(onPaper(given, { kind, tone: "white" }, SHAPES[0])).toBe(given);
    }
    const tilted = box({ tilt: 5 });
    expect(onPaper(tilted, lined, SHAPES[0])).toBe(tilted);
  });

  it("starts no higher than the first line of lined paper, and anywhere on squared", () => {
    const [metrics] = SHAPES;
    const high = box({ y: 60 });
    expect(baselines(onPaper(high, lined, metrics), metrics)[0]).toBe(RULES.first - 6);
    const top = onPaper(high, squared, metrics);
    expect(top.y - top.height / 2).toBeGreaterThanOrEqual(0);
    expect(baselines(top, metrics)[0]).toBeLessThan(RULES.first - 6);
  });

  it("moves up where the wider pace would pass the bottom, and keeps its own spacing where that is not enough", () => {
    const [metrics] = SHAPES;
    const lines = Array.from({ length: 5 }, () => "x");
    const low = onPaper(box({ y: 1430, lines, text: lines.join("\n") }), lined, metrics);
    expect(low.y + low.height / 2).toBeLessThanOrEqual(1440);
    expect(low.height).toBe(5 * 55);
    expect(onPaper(box({ y: 1430, lines }), lined, metrics, true).y + low.height / 2).toBeGreaterThan(1440);

    const long = Array.from({ length: 30 }, () => "x");
    const full = box({ y: 720, size: 40, lineSpacing: 1.1, lines: long, text: long.join("\n") });
    expect(onPaper(full, lined, metrics)).toBe(full);
  });

  it("is kept with its own spacing, its first line where it was shown, and shows there again", () => {
    for (const metrics of SHAPES) {
      const given = box({ y: 611, size: 72 });
      const shown = onPaper(given, lined, metrics);
      const kept = offPaper(shown, given.lineSpacing, metrics);
      expect(kept.lineSpacing).toBe(given.lineSpacing);
      expect(kept.height).toBe(given.height);
      expect(baselines(kept, metrics)[0]).toBeCloseTo(baselines(shown, metrics)[0], 9);
      const again = onPaper(kept, lined, metrics);
      expect(again.y).toBeCloseTo(shown.y, 9);
      expect(again.height).toBe(shown.height);
    }
  });
});
