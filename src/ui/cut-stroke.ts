/**
 * The line as it is drawn on the cutting table (DESIGN.md, Photos and Mounts), in the photo's
 * own pixels: smoothed a little as it comes, shut by coming back to its start, and cut as the
 * largest shape it goes round. Plain sums, changed in place: a pointer reports often.
 */
import { areaOf, boundsOf, largestShape, MAX_CUT_POINTS, thinned, within, type Point } from "@/book/cut-line";

/** How much of the way to where the hand is the line goes, each time the hand is heard of. */
const EASE = 0.45;
/** The most a line holds while it is drawn. */
const MOST = 4000;

export type Line = {
  points: Point[];
  /** Where the smoothed line has got to, between the points it keeps. */
  at: Point;
  /** The furthest it has been from its start. */
  reach: number;
};

const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const startLine = (at: Point): Line => ({ points: [at], at, reach: 0 });

/** The hand is at `to`; points nearer to one another than `step` are not kept. */
export function drawTo(line: Line, to: Point, step: number) {
  line.at = [line.at[0] + (to[0] - line.at[0]) * EASE, line.at[1] + (to[1] - line.at[1]) * EASE];
  const last = line.points[line.points.length - 1];
  if (apart(line.at, last) < step) return;
  line.points.push(line.at);
  line.reach = Math.max(line.reach, apart(line.at, line.points[0]));
  // Where a hand goes on and on, what lies behind it is kept at half its points.
  if (line.points.length >= MOST) line.points = line.points.filter((_, at) => at % 2 === 0 || at > line.points.length - 40);
}

/** The hand is taken up: the line goes the rest of the way to where it was. */
export function lift(line: Line, at: Point, step: number) {
  for (let round = 0; round < 6 && apart(line.at, at) >= step; round++) drawTo(line, at, step);
}

/** Whether the line would shut on its start from here: only once it has left it. */
export const shutsAt = (line: Line, at: Point, radius: number) =>
  line.reach >= radius * 2 && apart(at, line.points[0]) <= radius;

/**
 * What is cut along a line inside `frame`: the largest shape it goes round, in no more points
 * than are kept. Null where it is less than `least` across, or goes round next to nothing.
 */
export function cutOf(points: readonly Point[], frame: { x: number; y: number; width: number; height: number }, least: number): Point[] | null {
  const shape = largestShape(points.map((point) => within(point, frame)));
  if (shape.length < 3) return null;
  const box = boundsOf(shape);
  if (Math.max(box.width, box.height) < least || Math.abs(areaOf(shape)) < (least * least) / 8) return null;
  const round = (value: number) => Math.round(value * 10) / 10;
  return thinned(shape, Math.max(0.4, Math.max(box.width, box.height) / 2000), MAX_CUT_POINTS).map(([x, y]) => [round(x), round(y)]);
}
