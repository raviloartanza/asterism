/**
 * The hand at work (DESIGN.md, Drawing): what a pointer says, made into the places of a
 * stroke, on the page, in tenths of a unit. How hard it bears on is a stylus's own pressure,
 * or else goes by the speed of the hand as it is on the glass: slow swells, quick thins, and
 * neither from one place to the next. A stroke ends where the page ends.
 */
import { PAGE_HEIGHT, PAGE_WIDTH, STROKE_POINTS, strideOf, TENTHS, type DrawTool } from "./types";

/** One word of a pointer: where it is on the page, when, and how hard a stylus bears on. */
export type Reading = { x: number; y: number; time: number; pressure: number; stylus: boolean };

/** Places nearer than this to the last one kept say nothing new. */
const APART = 2;
/** The last place of all is kept if it is this far on, so that a line ends where it was let go. */
const ENDS = 0.5;
/** A hand this fast on the glass, in CSS px a millisecond, draws as thin as it can. */
const QUICK = 2;
/** How hard a hand at rest bears on, and one at its quickest. */
const BEARS = { slow: 0.7, quick: 0.2, first: 0.5 };
/** Over how many px of its way the bearing follows the speed. */
const EASE = 12;

const inside = (x: number, y: number) => x >= 0 && x <= PAGE_WIDTH && y >= 0 && y <= PAGE_HEIGHT;

/** Where the way from a place inside the page to one outside it leaves the page. */
function edge(ax: number, ay: number, bx: number, by: number): [number, number] {
  let share = 1;
  if (bx > PAGE_WIDTH) share = Math.min(share, (PAGE_WIDTH - ax) / (bx - ax));
  if (bx < 0) share = Math.min(share, -ax / (bx - ax));
  if (by > PAGE_HEIGHT) share = Math.min(share, (PAGE_HEIGHT - ay) / (by - ay));
  if (by < 0) share = Math.min(share, -ay / (by - ay));
  return [ax + (bx - ax) * share, ay + (by - ay) * share];
}

export type Hand = {
  readonly tool: DrawTool;
  /** The lines of this one going down of the hand, as they grow. */
  readonly pieces: number[][];
  /** Takes a reading; true where a line has grown. */
  move(reading: Reading): boolean;
  /** The hand lifts, here if it says where: the lines it made. */
  lift(reading?: Reading): number[][];
};

/** The hand comes down with `tool`, on a page shown at `scale` CSS px to a unit. */
export function takeUp(tool: DrawTool, scale: number, first: Reading): Hand {
  const stride = strideOf(tool);
  const pieces: number[][] = [];
  let line: number[] | null = null;
  let before = first;
  let bearing = BEARS.first;

  const bear = (reading: Reading, from: Reading) => {
    if (reading.stylus) return (bearing = Math.min(1, Math.max(0.05, reading.pressure)));
    const way = Math.hypot(reading.x - from.x, reading.y - from.y) * scale;
    const time = reading.time - from.time;
    if (time <= 0 || !way) return bearing;
    const speed = Math.min(1, way / time / QUICK);
    const wanted = BEARS.slow - (BEARS.slow - BEARS.quick) * speed;
    return (bearing += (wanted - bearing) * Math.min(1, way / EASE));
  };

  const put = (x: number, y: number) => {
    if (!line || line.length >= STROKE_POINTS * stride) {
      // A line as long as one may be goes on as another, from where it stands.
      const from = line?.slice(-stride);
      pieces.push((line = from ?? []));
    }
    line.push(Math.round(x * TENTHS), Math.round(y * TENTHS));
    if (stride === 3) line.push(Math.round(bearing * 100));
  };

  /** How far on a place is from the last one kept. */
  const far = (x: number, y: number) =>
    line ? Math.hypot(x - line[line.length - stride] / TENTHS, y - line[line.length - stride + 1] / TENTHS) : Infinity;

  const take = (reading: Reading, least: number) => {
    const was = inside(before.x, before.y);
    const is = inside(reading.x, reading.y);
    if (is && far(reading.x, reading.y) < least) return false;
    const held = bear(reading, before);
    const from = before;
    before = reading;
    if (is) {
      // Back on the page: it begins again where it crossed the edge.
      if (!was) put(...edge(reading.x, reading.y, from.x, from.y));
      if (far(reading.x, reading.y) >= ENDS) put(reading.x, reading.y);
      return true;
    }
    if (!was) return false;
    bearing = held;
    put(...edge(from.x, from.y, reading.x, reading.y));
    line = null;
    return true;
  };

  if (inside(first.x, first.y)) {
    if (first.stylus) bear(first, first);
    put(first.x, first.y);
  }

  return {
    tool,
    pieces,
    move: (reading) => take(reading, APART),
    lift(reading) {
      if (reading) take(reading, ENDS);
      return pieces;
    },
  };
}
