/**
 * The constellation (PRD FR-38; docs/ARCHITECTURE.md, "Joining" and Data Model): the stars an
 * unopened cover offers, and the rules of a figure joined from them. A figure is a list of
 * steps, and one star is always its end. Nothing here knows of a pointer.
 */

/** A star's place is a point in a square of this many units, which stands on the cover. */
export const SQUARE = 1000;
export const FIGURE_MIN = 3;
export const FIGURE_MAX = 12;

export type Point = { x: number; y: number };
/** Two stars with a line between them. */
export type Line = [number, number];

/** The figure as the book keeps it: its stars, and lines as pairs of places in that list. */
export type Constellation = { stars: Point[]; lines: Line[] };

export type CoverStar = Point & {
  /** 1 is the brightest, with the most rays. */
  magnitude: 1 | 2 | 3;
};

const star = (x: number, y: number, magnitude: CoverStar["magnitude"]): CoverStar => ({ x, y, magnitude });

/**
 * The sixteen, placed by hand and in reading order: none close to another, none near the
 * edge, and no third on a line between two, so that any way of joining them is a figure.
 */
export const COVER_STARS: readonly CoverStar[] = [
  star(147, 113, 1),
  star(473, 68, 2),
  star(875, 129, 3),
  star(68, 287, 2),
  star(327, 195, 3),
  star(656, 211, 1),
  star(928, 317, 2),
  star(217, 505, 2),
  star(564, 526, 1),
  star(883, 617, 3),
  star(68, 666, 3),
  star(184, 859, 1),
  star(365, 932, 2),
  star(547, 784, 2),
  star(737, 881, 3),
  star(932, 800, 1),
];

export type Figure = {
  /** Stars of the cover, by their places in `COVER_STARS`, in the order first joined. */
  joined: readonly number[];
  /** Lines between cover stars, in the order laid. */
  lines: readonly Line[];
  end: number | null;
  /** The figure as it was before the last step: what taking back returns to. */
  back: Figure | null;
};

export const NO_FIGURE: Figure = { joined: [], lines: [], end: null, back: null };

const between = (lines: readonly Line[], a: number, b: number) =>
  lines.some(([c, d]) => (c === a && d === b) || (c === b && d === a));

/**
 * A step to a star: a line from the end to it, whether it is new or joined already, so that
 * a shape can be closed. Where that line lies already, only the end moves there.
 */
export function step(figure: Figure, to: number): Figure {
  const { joined, lines, end } = figure;
  const known = joined.includes(to);
  if (to === end || (!known && joined.length >= FIGURE_MAX)) return figure;
  return {
    joined: known ? joined : [...joined, to],
    lines: end === null || between(lines, end, to) ? lines : [...lines, [end, to]],
    end: to,
    back: figure,
  };
}

/** A drag may start at any joined star, which makes it the end: a figure can branch. */
export function startAt(figure: Figure, at: number): Figure {
  return at === figure.end || !figure.joined.includes(at) ? figure : { ...figure, end: at };
}

export const takeBack = (figure: Figure): Figure => figure.back ?? figure;

export const canOpen = (figure: Figure) => figure.joined.length >= FIGURE_MIN;

export function constellationOf({ joined, lines }: Figure): Constellation {
  return {
    stars: joined.map((at) => ({ x: COVER_STARS[at].x, y: COVER_STARS[at].y })),
    lines: lines.map(([a, b]) => [joined.indexOf(a), joined.indexOf(b)]),
  };
}

/** Which side of the line from `a` to `b` the point `c` lies on. */
const side = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

/** Whether the line from `a` to `b` passes through the one from `c` to `d`. */
export const crosses = (a: Point, b: Point, c: Point, d: Point) =>
  side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

const apart = (a: number, b: number) =>
  Math.hypot(COVER_STARS[a].x - COVER_STARS[b].x, COVER_STARS[a].y - COVER_STARS[b].y);

/** No line of a figure made on request is longer. */
const REACH = 480;
/** The sharpest a made figure turns at a star, as the cosine of the angle: about 50 degrees. */
const SHARPEST = 0.64;

/** Whether a line from `end` to `to` stands clear of the lines already there. */
const clear = (lines: readonly Line[], end: number, to: number) =>
  lines.every(
    ([a, b]) =>
      a === end || b === end || a === to || b === to || !crosses(COVER_STARS[a], COVER_STARS[b], COVER_STARS[end], COVER_STARS[to]),
  );

/** How sharply the way turns back on itself at `at`, coming from `from` and going to `to`. */
function doubling(from: number, at: number, to: number) {
  const [a, b, c] = [COVER_STARS[from], COVER_STARS[at], COVER_STARS[to]];
  return ((a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y)) / (apart(from, at) * apart(at, to));
}

const shape = (figure: Figure) =>
  figure.lines
    .map(([a, b]) => (a < b ? `${a}-${b}` : `${b}-${a}`))
    .sort()
    .join();

/**
 * The steps of a figure made on request: 5 to 8 stars and no two lines that cross, and never
 * the shape that is there. `random` gives chance, from 0 up to but not 1.
 */
export function onRequest(random: () => number, before: Figure = NO_FIGURE): number[] {
  const chance = (count: number) => Math.floor(random() * count);
  // Each attempt that fails moves on, so that there is an end to it whatever chance says.
  for (let attempt = 0; ; attempt++) {
    const count = 5 + ((chance(4) + Math.floor(attempt / COVER_STARS.length)) % 4);
    const steps = [(chance(COVER_STARS.length) + attempt) % COVER_STARS.length];
    let figure = step(NO_FIGURE, steps[0]);
    while (figure.joined.length < count) {
      const end = figure.end!;
      const from = figure.joined.at(-2);
      const near = COVER_STARS.map((_, at) => at)
        .filter(
          (at) =>
            !figure.joined.includes(at) &&
            apart(end, at) <= REACH &&
            (from === undefined || doubling(from, end, at) <= SHARPEST) &&
            clear(figure.lines, end, at),
        )
        .sort((a, b) => apart(end, a) - apart(end, b))
        .slice(0, 4);
      if (!near.length) break;
      const next = near[(chance(near.length) + attempt) % near.length];
      steps.push(next);
      figure = step(figure, next);
    }
    if (figure.joined.length < count) continue;
    // Now and then the last star closes a shape with an earlier one.
    const end = figure.end!;
    const closing = figure.joined
      .slice(0, -2)
      .filter(
        (at) => apart(end, at) <= REACH && doubling(figure.joined.at(-2)!, end, at) <= SHARPEST && clear(figure.lines, end, at),
      );
    if (closing.length && random() < 0.5) {
      const at = closing[chance(closing.length)];
      steps.push(at);
      figure = step(figure, at);
    }
    if (shape(figure) !== shape(before)) return steps;
  }
}
