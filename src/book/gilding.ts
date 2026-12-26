/**
 * The way the gilding takes (DESIGN.md, Effects: Gilding): along the figure's lines in the order
 * they were joined, from the first star to the last, each line taking its share of the whole
 * length. The wave of light, the flecks, and the drawn cover's own wave all go by it.
 */
import type { Constellation, Point } from "./constellation";

export type GildingPath = {
  /** Each line with the shares of the way at which the wave sets out on it and leaves it. */
  lines: { from: Point; to: Point; start: number; end: number }[];
  /** For each star of the figure, the share at which the wave first reaches it. */
  stars: number[];
};

export function gildingPath({ stars, lines }: Constellation): GildingPath {
  const lengths = lines.map(([a, b]) => Math.hypot(stars[b].x - stars[a].x, stars[b].y - stars[a].y));
  const total = lengths.reduce((sum, length) => sum + length, 0) || 1;
  const reached = stars.map(() => 0);
  const met = stars.map(() => false);
  let gone = 0;
  const laid = lines.map(([a, b], index) => {
    const start = gone / total;
    gone += lengths[index];
    const end = index === lines.length - 1 ? 1 : gone / total;
    for (const [star, share] of [
      [a, start],
      [b, end],
    ]) {
      if (!met[star]) [met[star], reached[star]] = [true, share];
    }
    return { from: stars[a], to: stars[b], start, end };
  });
  return { lines: laid, stars: reached };
}

/** Where the wave's head is after `share` of the way, written into `into`. */
export function headAt({ lines }: GildingPath, share: number, into: Point = { x: 0, y: 0 }): Point {
  if (!lines.length) {
    into.x = into.y = 0;
    return into;
  }
  let on = lines.length - 1;
  for (let i = 0; i < lines.length; i++) {
    if (share <= lines[i].end) {
      on = i;
      break;
    }
  }
  const { from, to, start, end } = lines[on];
  const along = end > start ? Math.min(1, Math.max(0, (share - start) / (end - start))) : 1;
  into.x = from.x + (to.x - from.x) * along;
  into.y = from.y + (to.y - from.y) * along;
  return into;
}
