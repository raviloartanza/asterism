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
