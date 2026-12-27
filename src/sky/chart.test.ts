// @vitest-environment jsdom
/** The drawing of the first paint, as scripts/draw-chart.mts writes it. */
import { beforeAll, describe, expect, it } from "vitest";
import { CHART } from "./chart-data";
import { makeTrails, onEveryScreen } from "./trails";

const LAYERS = ["far", "middle", "near"] as const;
let layers: SVGSVGElement[];

beforeAll(() => {
  document.body.innerHTML = LAYERS.map((name) => `<svg>${CHART[name]}</svg>`).join("");
  layers = [...document.querySelectorAll("svg")];
});

/** Where each point of a layer stands: a move to it, and a line of no length. */
const points = (depth: number) =>
  [...layers[depth].querySelectorAll("path")].flatMap((path) => {
    let [x, y] = [0, 0];
    const d = path.getAttribute("d")!;
    return [...d.matchAll(/([Mm])\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/g)].map(([, move, dx, dy]) => {
      [x, y] = move === "M" ? [Number(dx), Number(dy)] : [x + Number(dx), y + Number(dy)];
      return [x, y] as const;
    });
  });

/** What a wide window and a tall phone show of the chart, the closed book on it. */
const BOOK = [-370, -500, 370, 500];
const SHEETS = [
  [-1750, -750, 1750, 750],
  [-520, -750, 520, 1490],
];
const inside = (x: number, y: number, [left, top, right, bottom]: number[]) => x > left && x < right && y > top && y < bottom;

describe("the sky of the first paint", () => {
  it("has a point where the canvas will put each star every screen draws and can see, in its depth", () => {
    const trails = makeTrails();
    let seen = 0;
    for (const depth of [0, 1, 2]) {
      const drawn = points(depth);
      for (const at of onEveryScreen(trails)) {
        const star = trails[at];
        const [x, y] = [star.r * Math.cos(star.head), star.r * Math.sin(star.head)];
        if (star.depth !== depth || !SHEETS.some((sheet) => inside(x, y, sheet)) || inside(x, y, BOOK)) continue;
        seen++;
        expect(Math.min(...drawn.map(([dx, dy]) => Math.hypot(dx - x, dy - y)))).toBeLessThan(1.5);
      }
    }
    expect(seen).toBeGreaterThan(90);
  });

  it("is points only: no trail, no figure, and nothing of the old chart", () => {
    for (const layer of layers) {
      expect(layer.querySelectorAll("circle, use, g, .l, .r, .b, .t, .k, .d")).toHaveLength(0);
      for (const path of layer.querySelectorAll("path")) {
        expect(path.getAttribute("class")).toMatch(/^st[0-3]$/);
        // Every command is a move to a star, or the line of no length that makes its point.
        expect(path.getAttribute("d")!.replace(/[Mm]\s*-?[\d.]+[\s,]*-?[\d.]+|h0/g, "").trim()).toBe("");
      }
    }
  });

  it("is written in few enough words", () => {
    // Every first load carries it, in the page itself.
    expect(Object.values(CHART).join("").length).toBeLessThan(12_000);
  });
});
