// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import { CHART } from "./chart-data";
import { readFigures, type Mark } from "./figures";

const NAMES = ["quill", "lantern", "fish", "kite", "sickle", "post"];
let marks: Mark[];

const layersOf = (...inner: string[]) => {
  document.body.innerHTML = inner.map((layer) => `<svg>${layer}</svg>`).join("");
  return [...document.querySelectorAll("svg")];
};
const read = (inner: string) => readFigures(layersOf(inner));

beforeAll(() => {
  marks = readFigures(layersOf(CHART.far, CHART.middle, CHART.near));
});

/** Whether any of a mark is inside the box once the sky has turned by so many degrees. */
function seen(mark: Mark, [left, top, right, bottom]: number[], degrees: number) {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  for (let i = 0; i < mark.points.length; i += 2) {
    const x = mark.points[i] * cos - mark.points[i + 1] * sin;
    const y = mark.points[i] * sin + mark.points[i + 1] * cos;
    if (x > left && x < right && y > top && y < bottom) return true;
  }
  return false;
}

/** What two screens show of the chart, in its units, the pole at 0 0. */
const LAPTOP = [-1176, -735, 1176, 735];
const PHONE = [-515, -742, 515, 1485];

describe("the figures read from the page's own drawing", () => {
  it("has every figure, its lines and its stars, and none of the trails", () => {
    for (const figure of NAMES) {
      const own = marks.filter((mark) => mark.figure === figure);
      expect(own.length, figure).toBeGreaterThan(3);
      // The fish is engraved alone: it has no stars of its own to join.
      if (figure === "fish") continue;
      expect(own.filter((mark) => mark.type === "star").length, figure).toBeGreaterThan(3);
      expect(own.filter((mark) => mark.type === "line" && mark.ink === "figure").length, figure).toBeGreaterThan(0);
    }
    expect(marks.filter((mark) => mark.type === "line" && mark.ink === "engraved").length).toBeGreaterThan(100);
    expect(marks.every((mark) => mark.figure && mark.points.every(Number.isFinite))).toBe(true);
    // A trail is a long arc about the pole: no figure's line is one.
    const rounds = marks.filter((mark) => {
      if (mark.type !== "line" || mark.points.length < 20) return false;
      const radii = Array.from({ length: mark.points.length / 2 }, (_, i) => Math.hypot(mark.points[i * 2], mark.points[i * 2 + 1]));
      return Math.max(...radii) - Math.min(...radii) < 1.5 && Math.max(...radii) > 370;
    });
    expect(rounds).toEqual([]);
  });

  it("keeps a figure on or near the window wherever the sky has turned to", () => {
    const near = ([left, top, right, bottom]: number[]) => [left - 150, top - 150, right + 150, bottom + 150];
    for (let turned = 0; turned < 360; turned += 5)
      for (const screen of [LAPTOP, PHONE])
        expect(marks.some((mark) => seen(mark, near(screen), turned)), `${turned}`).toBe(true);
  });

  it("reads a group that is set down again, turned about the pole", () => {
    const made = read(
      `<g class="fish"><g id="sky-fig-fish"><path class="sky-f" d="M100 0l50 0"/></g></g>` +
        `<g class="fish"><use href="#sky-fig-fish" transform="rotate(90)"/></g>`,
    );
    expect(made).toHaveLength(2);
    expect(made[1]).toMatchObject({ type: "line", ink: "figure", figure: "fish" });
    expect(made[1].points.map(Math.round)).toEqual([0, 100, 0, 150]);
  });

  it("leaves out what the styles hide, set down again or not", () => {
    const style = document.head.appendChild(document.createElement("style"));
    style.textContent = ".fish { display: none }";
    const made = read(
      `<g class="fish"><g id="sky-fig-fish"><path class="sky-f" d="M100 0l50 0"/></g></g>` +
        `<g class="fish"><use href="#sky-fig-fish" transform="rotate(90)"/></g>` +
        `<g class="kite"><path class="sky-s" d="M0 -9l2 7l7 2l-7 2l-2 7l-2 -7l-7 -2l7 -2z"/></g>`,
    );
    style.remove();
    expect(made.map((mark) => mark.figure)).toEqual(["kite"]);
    expect(made[0]).toMatchObject({ type: "star", ink: "figure-star" });
  });
});
