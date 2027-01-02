/**
 * The selection frame of a sticker (DESIGN.md, Selection frame): a thin line round its own
 * shape, clear of it, and the handles on that edge.
 */
import type { Sticker } from "@/book/types";
import { boundsOf, type Point } from "@/book/cut-line";
import { dieOf, edgeOf } from "@/stickers/edge";
import { pathData, shapeFor, type Shape } from "./cutouts";
import { frameOf, REACH, type Frame, type Grip } from "./handles";

/** How far clear of the sticker its line runs, in CSS pixels. */
const CLEAR = 3;

type Line = { d: string; places: Partial<Record<Grip, Point>> };
const lines = new WeakMap<Shape, Map<number, Line>>();

/** Where the upright through the middle leaves the outline at the top: on a side, if need be. */
function over(points: readonly Point[]): Point {
  let top = Infinity;
  points.forEach(([x, y], at) => {
    const [u, v] = points[(at + 1) % points.length];
    if (x === u ? x === 0 : x * u <= 0) top = Math.min(top, x === u ? Math.min(y, v) : y + ((v - y) * -x) / (u - x));
  });
  return [0, top];
}

/** Of the outline's points, the one furthest the way of each handle; the star's over the middle. */
function placesOn(points: readonly Point[]): Partial<Record<Grip, Point>> {
  const { width, height } = boundsOf(points);
  const furthest = (across: number, down: number) =>
    points.reduce((best, point) => {
      const value = (at: Point) => (across * at[0]) / width + (down * at[1]) / height;
      return value(point) > value(best) ? point : best;
    }, points[0]);
  return { nw: furthest(-1, -1), ne: furthest(1, -1), se: furthest(1, 1), sw: furthest(-1, 1), tilt: over(points) };
}

function lineOf(shape: Shape, clear: number): Line {
  let made = lines.get(shape);
  if (!made) lines.set(shape, (made = new Map()));
  // A few steps serve every size: the gap need not be to the pixel.
  const step = Math.max(1, Math.round(clear / 2) * 2);
  let line = made.get(step);
  if (!line) {
    const points = dieOf(shape.line, step);
    made.set(step, (line = { d: pathData(points), places: placesOn(points) }));
  }
  return line;
}

const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * The frame of a sticker on a page drawn at `scale`. While a drag sizes it, `held` is the size
 * it was taken at, whose line is grown with it: going round the shape anew is not for a frame
 * of a drag.
 */
export function stickerFrame(item: Sticker, scale: number, touch: boolean, held: Sticker = item): Frame {
  const edge = edgeOf(item.width, item.height) * 2;
  const frame = frameOf({ ...item, width: item.width + edge, height: item.height + edge }, scale, touch);
  const shape = shapeFor(item.cutout);
  if (!shape) return frame;
  const line = lineOf(shape, CLEAR / ((held.width / shape.box.width) * scale));
  // CSS pixels to one of the shape's measure.
  const by = { x: (item.width / shape.box.width) * scale, y: (item.height / shape.box.height) * scale };
  const on = Object.entries(line.places).map(([grip, [x, y]]) => [grip as Grip, [x * by.x, y * by.y] as Point] as const);
  // Handles that would lie on one another stand at the corners of the frame instead.
  const { target } = REACH[touch ? "finger" : "mouse"];
  const crowded = on.some(([, a], at) => on.slice(at + 1).some(([, b]) => apart(a, b) < target * 0.8));
  return {
    ...frame,
    places: crowded ? undefined : Object.fromEntries(on.map(([grip, [x, y]]) => [grip, { x, y }])),
    line: { d: line.d, x: by.x, y: by.y },
  };
}
