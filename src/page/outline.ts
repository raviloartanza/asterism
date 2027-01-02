/**
 * The outline of a line of the pen or of gold (DESIGN.md, Drawing), as places round it in
 * the units of its drawing. `perfect-freehand` gives it its outline (TOOLKIT.md); its
 * swelling, its ends that run out fine and round, and what ink does to paper, an edge a
 * little uneven, are this file's. It is made of the stroke alone, so that every drawing of
 * it is the same.
 */
import { reachOf } from "@/book/drawing";
import { TENTHS, type Stroke } from "@/book/types";
import { getStroke } from "perfect-freehand";

type Line = Extract<Stroke, { tool: "pen" | "gold" }>;

/** How much the line is held back behind the hand, to take its tremble out: never its corners. */
const STREAMLINE = 0.3;
const SMOOTHING = 0.5;
/**
 * Over how many widths an end runs out, what share of a short line, and how much of the line
 * is left at the very tip. The library's own taper ends in a needle's point, which beside a
 * turn of the hand stands out as a barb; this is a nib lifting, which leaves a small round.
 */
const FINE = { widths: 2, share: 0.35, tip: 0.4 };
/** What is shorter than this many widths is a dot. */
const DOT = 0.6;
/** Places round a dot. */
const ROUND = 24;

/** How far an edge wanders, at most, and in how wide a step of the paper's grain. */
const ROUGH = { most: 0.7, share: 0.07, grain: 5 };

/** A number from -1 to 1 for a place of the grain, the same every time. */
function grainAt(column: number, row: number) {
  let hash = Math.imul(column, 374761393) + Math.imul(row, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2147483648 - 1;
}

/** The grain between its places, smoothly. */
function grain(x: number, y: number) {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const across = (x - column) * (x - column) * (3 - 2 * (x - column));
  const down = (y - row) * (y - row) * (3 - 2 * (y - row));
  const top = grainAt(column, row) + (grainAt(column + 1, row) - grainAt(column, row)) * across;
  const low = grainAt(column, row + 1) + (grainAt(column + 1, row + 1) - grainAt(column, row + 1)) * across;
  return top + (low - top) * down;
}

export function outlineOf(stroke: Line): [number, number][] {
  const places: [number, number, number][] = [];
  let length = 0;
  for (let at = 0; at < stroke.points.length; at += 3) {
    const place: [number, number, number] = [stroke.points[at] / TENTHS, stroke.points[at + 1] / TENTHS, stroke.points[at + 2] / 100];
    const before = places.at(-1);
    if (before) length += Math.hypot(place[0] - before[0], place[1] - before[1]);
    places.push(place);
  }
  const rough = Math.min(ROUGH.most, stroke.width * ROUGH.share);
  const uneven = ([x, y]: number[]): [number, number] => [
    x + rough * grain(x / ROUGH.grain, y / ROUGH.grain),
    y + rough * grain(y / ROUGH.grain + 31, x / ROUGH.grain),
  ];

  if (length < stroke.width * DOT) {
    const [x, y] = places[0];
    const reach = reachOf(stroke, 0);
    return Array.from({ length: ROUND }, (_, step) => {
      const angle = (step / ROUND) * Math.PI * 2;
      return uneven([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach]);
    });
  }

  const over = Math.min(stroke.width * FINE.widths, length * FINE.share);
  let gone = 0;
  // The reach of each place as a share of the width, which the library then takes as it is.
  const nib = places.map(([x, y], at): [number, number, number] => {
    if (at) gone += Math.hypot(x - places[at - 1][0], y - places[at - 1][1]);
    const way = Math.min(1, Math.min(gone, length - gone) / over);
    const share = FINE.tip + (1 - FINE.tip) * Math.sin((way * Math.PI) / 2);
    return [x, y, (reachOf(stroke, at) / stroke.width) * share];
  });
  return getStroke(nib, {
    size: stroke.width,
    thinning: 1,
    smoothing: SMOOTHING,
    streamline: STREAMLINE,
    simulatePressure: false,
    last: true,
  }).map(uneven);
}
