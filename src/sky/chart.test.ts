// @vitest-environment jsdom
/** The drawing of the first paint, as scripts/draw-chart.mts writes it. */
import { beforeAll, describe, expect, it } from "vitest";
import { CHART } from "./chart-data";
import { subpaths } from "./path";
import { makeTrails, type Trail } from "./trails";

const LAYERS = ["far", "middle", "near"] as const;
let layers: SVGSVGElement[];

beforeAll(() => {
  document.body.innerHTML = LAYERS.map((name) => `<svg>${CHART[name]}</svg>`).join("");
  layers = [...document.querySelectorAll("svg")];
});

/** What the drawing holds of the chart: a wide window and a tall phone, the closed book on it. */
const BOOK = [-370, -500, 370, 500];
const SHEETS = [
  [-1320, -750, 1320, 750],
  [-520, -750, 520, 1490],
];
const inside = (x: number, y: number, [left, top, right, bottom]: number[]) => x > left && x < right && y > top && y < bottom;
const seen = ({ r, head, sweep }: Trail) =>
  Array.from({ length: 17 }, (_, step) => head - (sweep * step) / 16).some((angle) => {
    const [x, y] = [r * Math.cos(angle), r * Math.sin(angle)];
    return SHEETS.some((sheet) => inside(x, y, sheet)) && !inside(x, y, BOOK);
  });

/** Where each head of a layer's tier stands, as its dot says. */
const heads = (depth: number, tier: number) =>
  [...layers[depth].querySelectorAll(`.trails .t${tier} path.th`)].flatMap((path) =>
    subpaths(path.getAttribute("d")!).map(([x, y]) => [x, y] as const),
  );

describe("the sky of the first paint", () => {
  it("has each trail's star where the canvas will put it, in its depth and for its screens", () => {
    const trails = makeTrails().filter(seen);
    expect(trails.length).toBeGreaterThan(350);
    for (const depth of [0, 1, 2])
      for (const tier of [0, 1]) {
        const drawn = heads(depth, tier);
        const listed = trails.filter((t) => t.depth === depth && t.tier === tier);
        expect(drawn.length, `${depth} ${tier}`).toBe(listed.length);
        for (const { r, head } of listed) {
          const [x, y] = [r * Math.cos(head), r * Math.sin(head)];
          expect(Math.min(...drawn.map(([hx, hy]) => Math.hypot(hx - x, hy - y)))).toBeLessThan(1.5);
        }
      }
  });

  it("has no circle, hour line, ruler, dotted line, coloured band, or loose star of the old chart", () => {
    for (const layer of layers) {
      expect(layer.querySelectorAll("circle, .l, .r, .b, .t, .k, .d")).toHaveLength(0);
    }
  });

  it("keeps the figures, each in a group of its own, and sets some of them down again about the pole", () => {
    for (const figure of ["quill", "lantern", "fish", "kite", "sickle", "post"])
      expect(layers[1].querySelector(`.${figure}`), figure).not.toBeNull();
    const copies = [...layers[1].querySelectorAll("use")].filter((use) => use.getAttribute("transform")?.startsWith("rotate("));
    expect(copies.length).toBeGreaterThanOrEqual(4);
    for (const copy of copies) expect(layers[1].querySelector(copy.getAttribute("href")!)).not.toBeNull();
  });

  it("is written in few enough words", () => {
    // Every first load carries it, in the page itself.
    expect(Object.values(CHART).join("").length).toBeLessThan(50_000);
  });
});
