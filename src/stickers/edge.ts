/**
 * The pale die-cut edge and the shadow that every engraving and every cut-out wears
 * (DESIGN.md, Photos and Mounts; Craft of Every Asset): the paper it was cut from, as far out
 * all round as a share of its size, its thickness at the lower right, and the light from the
 * upper left along its rim. The flat page, the sheet, a thumbnail, and an export all draw it
 * here, so that they are alike.
 */
import { boundsOf, thinned, type Point } from "@/book/cut-line";
import { outlineOf } from "./outline";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** How wide the edge is, in shares of the longer side of what it goes round. */
export const EDGE = 0.026;
/** How much rounder than its width the edge is where it turns into a bay. */
const ROUND = 1.6;
/** The line is thinned to this share of its longer side before it is gone round. */
const FINE = 1 / 1400;

export const edgeOf = (width: number, height: number) => EDGE * Math.max(width, height);

/** Its shadow reaches this many page units past the edge. */
export const EDGE_SHADOW = 24;

/**
 * The outline of the paper round a closed line, about the middle of the line's own box, in the
 * line's measure. `clear` is how much further out than the edge it runs.
 */
export function dieOf(line: readonly Point[], clear = 0): Point[] {
  const { x, y, width, height } = boundsOf(line);
  const longer = Math.max(width, height);
  const about = line.map(([u, v]): Point => [u - x - width / 2, v - y - height / 2]);
  const edge = EDGE * longer;
  return outlineOf(thinned(about, longer * FINE, 500), edge + clear, edge * ROUND);
}

/** A closed path through the points of a run, its corners rounded by the run's own middles. */
export function smoothPath(points: readonly Point[]): Path2D {
  const path = new Path2D();
  if (points.length < 3) return path;
  const middle = (at: number): Point => {
    const [x, y] = points[at];
    const [u, v] = points[(at + 1) % points.length];
    return [(x + u) / 2, (y + v) / 2];
  };
  path.moveTo(...middle(points.length - 1));
  points.forEach(([x, y], at) => path.quadraticCurveTo(x, y, ...middle(at)));
  path.closePath();
  return path;
}

/**
 * The paper's own colour, its side, the light and the shade on its rim, the fine line where it
 * ends, and its shadow.
 */
export type EdgeColours = { paper: string; side: string; light: string; shade: string; rim: string; far: string; near: string };

/**
 * Paints the paper under a piece. The context is in the measure of `die`, of which `unit` page
 * units make one; `pixels` are the device's to a page unit, which a shadow is given in.
 */
export function paintDie(context: Context, die: Path2D, colours: EdgeColours, unit: number, pixels: number) {
  const shadow = (colour: string, blur: number, x: number, y: number) => {
    context.save();
    context.shadowColor = colour;
    context.shadowBlur = blur * pixels;
    context.shadowOffsetX = x * pixels;
    context.shadowOffsetY = y * pixels;
    context.fillStyle = colours.side;
    context.fill(die);
    context.restore();
  };
  shadow(colours.far, 11, 2, 4.4);
  shadow(colours.near, 2.4, 0.8, 1.4);
  context.save();
  context.translate(0.8 / unit, 1.2 / unit);
  context.fillStyle = colours.side;
  context.fill(die);
  context.restore();
  context.fillStyle = colours.paper;
  context.fill(die);
  // The rim catches the light at the upper left, and turns from it at the lower right: a line
  // moved into the shape, of which only what lies inside is seen.
  context.save();
  context.clip(die);
  for (const [colour, by, wide] of [
    [colours.light, 1.1, 1.8],
    [colours.shade, -0.9, 1.4],
  ] as const) {
    context.save();
    context.translate(by / unit, by / unit);
    context.strokeStyle = colour;
    context.lineWidth = wide / unit;
    context.stroke(die);
    context.restore();
  }
  context.restore();
  // Where the paper ends: without it the upper left of a pale edge is lost on a white page.
  context.strokeStyle = colours.rim;
  context.lineWidth = 0.8 / unit;
  context.stroke(die);
}
