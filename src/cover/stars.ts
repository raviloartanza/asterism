/**
 * The cover's stars as they are drawn and found: the printers' stars with their rays, a star's
 * place in words, and the one an arrow key leads to.
 */
import { COVER_STARS, SQUARE, type Point } from "@/book/constellation";

/**
 * Three sizes of star, drawn about their middles in the figure's square units: eight rays for
 * the bright ones, six, and four for the faint. Each ray is given by its angle, clockwise from
 * the top, and its length; no ray is as long as the one across from it. The sides are hollow.
 */
type Shape = { radius: number; rays: [number, number][]; waist: number[]; pull: number };

const SHAPES: Record<1 | 2 | 3, Shape> = {
  1: {
    radius: 60,
    rays: [[1, 1], [46, 0.52], [91, 0.9], [134, 0.56], [178, 0.98], [226, 0.49], [269, 0.93], [314, 0.58]],
    waist: [0.25, 0.27, 0.24, 0.28],
    pull: 0.82,
  },
  2: {
    radius: 51,
    rays: [[-2, 1], [62, 0.82], [119, 0.9], [181, 0.97], [238, 0.8], [301, 0.88]],
    waist: [0.29, 0.28, 0.31],
    pull: 0.8,
  },
  3: {
    radius: 44,
    rays: [[2, 1], [88, 0.8], [183, 0.95], [271, 0.82]],
    waist: [0.27, 0.29, 0.26, 0.28],
    pull: 0.74,
  },
};

type Spot = readonly [number, number];

/**
 * A star as it is cut into a stamp: each ray a groove with two walls, meeting along its middle.
 * Lit from the upper left, a wall that faces the light is bright and the one across from it is
 * in shade. Gives the outline, and the walls by how much light they get.
 */
function cut({ radius, rays, waist, pull }: Shape) {
  const at = (degrees: number, share: number): Spot => [
    share * radius * Math.sin((degrees * Math.PI) / 180),
    -share * radius * Math.cos((degrees * Math.PI) / 180),
  ];
  const write = ([x, y]: Spot) => `${+x.toFixed(1)} ${+y.toFixed(1)}`;
  /** The hollow side from one point to the next. */
  const side = (from: Spot, to: Spot) =>
    `Q${write([((from[0] + to[0]) / 2) * pull, ((from[1] + to[1]) / 2) * pull])} ${write(to)}`;

  const tips = rays.map(([angle, length]) => at(angle, length));
  const waists = rays.map(([angle], ray) => {
    const next = ray === rays.length - 1 ? rays[0][0] + 360 : rays[ray + 1][0];
    return at((angle + next) / 2, waist[ray % waist.length]);
  });

  const walls = { lit: "", half: "", shade: "" };
  const wall = (light: number, path: string) => {
    walls[light > 0.35 ? "lit" : light < -0.35 ? "shade" : "half"] += path;
  };
  let outline = `M${write(tips[0])}`;
  for (const [ray, [angle]] of rays.entries()) {
    const before = waists[(ray + rays.length - 1) % rays.length];
    const turn = (angle * Math.PI) / 180;
    // How squarely the wall on the ray's later side faces the upper left.
    const light = (Math.cos(turn) + Math.sin(turn)) * Math.SQRT1_2;
    wall(-light, `M0 0L${write(before)}${side(before, tips[ray])}Z`);
    wall(light, `M0 0L${write(tips[ray])}${side(tips[ray], waists[ray])}Z`);
    outline += side(tips[ray], waists[ray]) + side(waists[ray], tips[(ray + 1) % rays.length]);
  }
  return { outline: `${outline}Z`, tips, ...walls };
}

export const GLYPHS = { 1: cut(SHAPES[1]), 2: cut(SHAPES[2]), 3: cut(SHAPES[3]) };

/** "upper left", "middle", "lower right": where a star stands in the figure's square. */
export function placeOf({ x, y }: Point) {
  const third = (value: number) => (value < SQUARE * 0.35 ? 0 : value > SQUARE * 0.65 ? 2 : 1);
  const row = ["upper", "middle", "lower"][third(y)];
  const column = ["left", "centre", "right"][third(x)];
  // The middle of the middle is one word.
  return row === "middle" && column === "centre" ? row : `${row} ${column}`;
}

export const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * The nearest star in an arrow's direction, or the one itself where none lies that way: a star
 * straight ahead counts for more than one that is near but off to the side.
 */
export function starToward(from: number, [dx, dy]: readonly [number, number]) {
  const start = COVER_STARS[from];
  let best = from;
  let least = Infinity;
  for (const [at, { x, y }] of COVER_STARS.entries()) {
    const along = (x - start.x) * dx + (y - start.y) * dy;
    const across = Math.abs((x - start.x) * dy - (y - start.y) * dx);
    if (along <= 0 || across > along * 1.5) continue;
    if (along + 2 * across < least) [best, least] = [at, along + 2 * across];
  }
  return best;
}

/**
 * The order in which the stars that wait send out their rings, one after another: scattered,
 * each far from the one before and the one after it, and never the reading order.
 */
export const RIPPLES: readonly number[] = [8, 3, 12, 9, 4, 13, 2, 7, 14, 0, 5, 15, 11, 6, 1, 10];
