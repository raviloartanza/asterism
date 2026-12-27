/**
 * The engraved figures as the canvas draws them (canvas.ts): read from the drawing the page was
 * served with, so that the two are one drawing, lines and stars alike, each where the styles
 * put it or left out where they hide it. The trails of that drawing are not read: the canvas
 * draws those from their own list (trails.ts).
 */
import { subpaths } from "./path";

/** The colours of the figures, as the styles name them: `--sky-<ink>` (sky.css). */
export const INKS = ["engraved", "figure", "figure-star"] as const;
export type Ink = (typeof INKS)[number];

/** A group of the drawing with one of these classes is a figure. A new one is its group in the
    drawing (scripts/draw-chart.mts) and its name here. */
const FIGURES = ["quill", "lantern", "fish", "kite", "sickle", "post"] as const;
export type FigureName = (typeof FIGURES)[number];

export type Mark = {
  ink: Ink;
  figure: FigureName;
  type: "line" | "star";
  /** x and y in turn, chart units, the pole at 0 0. A star's are its outline, not closed. */
  points: number[];
};

/** a, b, c, d, e, f as CSS and SVG write a matrix. */
type Matrix = [number, number, number, number, number, number];
const SAME: Matrix = [1, 0, 0, 1, 0, 0];

const times = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [
  a * g + c * h,
  b * g + d * h,
  a * i + c * j,
  b * i + d * j,
  a * k + c * l + e,
  b * k + d * l + f,
];

/** `translate`, `scale`, `rotate`, and `matrix`, one after another. */
function matrixOf(text: string): Matrix {
  let made = SAME;
  for (const [, name, list] of text.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = (list.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []).map(Number);
    if (name === "translate") made = times(made, [1, 0, 0, 1, n[0], n[1] ?? 0]);
    else if (name === "scale") made = times(made, [n[0], 0, 0, n[1] ?? n[0], 0, 0]);
    else if (name === "rotate") {
      const [cos, sin] = [Math.cos((n[0] * Math.PI) / 180), Math.sin((n[0] * Math.PI) / 180)];
      made = times(made, [cos, sin, -sin, cos, 0, 0]);
    } else if (name === "matrix") made = times(made, n as Matrix);
  }
  return made;
}

const moved = ([a, b, c, d, e, f]: Matrix, points: number[]) => {
  const out = new Array<number>(points.length);
  for (let i = 0; i < points.length; i += 2) {
    out[i] = a * points[i] + c * points[i + 1] + e;
    out[i + 1] = b * points[i] + d * points[i + 1] + f;
  }
  return out;
};

/** What the styles say of an element's place goes before what the drawing says. */
function placing(of: Element, computed = getComputedStyle(of).transform) {
  return matrixOf(computed && computed !== "none" ? computed : (of.getAttribute("transform") ?? ""));
}

/** The figures of the drawing's layers, as marks. */
export function readFigures(layers: readonly Element[]): Mark[] {
  const made: Mark[] = [];

  const shape = (element: Element, matrix: Matrix, figure: FigureName) => {
    const star = element.classList.contains("sky-s");
    const ink = star ? "figure-star" : element.classList.contains("sky-f") ? "figure" : "engraved";
    for (const points of subpaths(element.getAttribute("d") ?? ""))
      // A star's outline ends where it began.
      made.push({ type: star ? "star" : "line", ink, figure, points: moved(matrix, star ? points.slice(0, -2) : points) });
  };

  const walk = (parent: Element, matrix: Matrix, figure: FigureName | undefined, layer: Element) => {
    for (const element of parent.children) {
      if (element.tagName === "defs" || element.classList.contains("trails")) continue;
      const style = getComputedStyle(element);
      if (style.display === "none") continue;
      const next = times(matrix, placing(element, style.transform));
      // The quill at a tall phone's foot is the quill.
      const name = FIGURES.find((one) => element.classList.contains(one)) ?? (element.classList.contains("ph") ? "quill" : figure);
      if (element.tagName === "g") walk(element, next, name, layer);
      else if (!name) continue;
      else if (element.tagName === "use") {
        const target = layer.querySelector(element.getAttribute("href")!);
        if (!target) continue;
        const placed = times(next, placing(target));
        if (target.tagName === "g") walk(target, placed, name, layer);
        else shape(target, placed, name);
      } else shape(element, next, name);
    }
  };

  for (const layer of layers) walk(layer, SAME, undefined, layer);
  return made;
}
