/**
 * The stars of the sky and their trails (DESIGN.md, Effects: Star trails): hundreds of stars
 * about one pole, each at a distance of its own, at a pace of its own, in the colour of a real
 * star. One list for both drawings of the sky: scripts/draw-chart.mts writes the first of it
 * into the first paint, and the canvas moves the whole, so that the second takes the first's
 * place without a step. Seeded: the same sky every time.
 *
 * Measured in the chart's units, the pole at 0 0 and 1000 units to the closed book's height;
 * angles as the screen has them, so that a growing angle turns clockwise. Runs in Node too,
 * which is why the import names its file.
 */
import { chance } from "./chance.ts";

export type Trail = {
  /** How far from the pole. */
  r: number;
  /** Where its star stands before the sky has turned, radians. */
  head: number;
  /** How far it reaches back from the star, radians: the way it has gone in its exposure. */
  sweep: number;
  /** Radians a second. */
  pace: number;
  /** CSS px. */
  width: number;
  /** Its share of the colour's strength, at the head. */
  strength: number;
  /** Blue, white, yellow, or orange. */
  hue: 0 | 1 | 2 | 3;
  /** By day, a wash of a map colour laid along it. */
  wash: 0 | 1 | 2 | 3 | null;
  /** For what each star does in its own time. */
  seed: number;
  depth: 0 | 1 | 2;
};

/** Where the chart lies on a window: the pole, px for one unit, and the window. */
export type View = { x: number; y: number; scale: number; width: number; height: number };

/** A star at least this strong is one of the few that shine. */
export const SHINES = 0.75;

const TURN = 2 * Math.PI;
/** Nearer than this to the pole the closed book hides a star's whole way. */
const NEAR = 392;
/** Beyond this only very low windows see, at their corners. */
const FAR = 2400;
const STARS = 2600;
/** The more the nearer to 1 this is above it, the more of them lie near the pole. */
const SPREAD = 1.6;
/** One turn takes from the first to the second of these, seconds. */
const TURNS = [60, 300] as const;
/** As many as the smallest screen draws: what the first paint may show. */
const EVERY = 350;
/** How many of 100 shine, and how many are middling; the rest are faint. */
const SHARES = { shine: 0.028, middling: 0.18 };

/** The fraction of `at` steps of `by`: spread evenly over any stretch of the list. */
const even = (at: number, by: number, from: number) => (at * by + from) % 1;

export function makeTrails(): Trail[] {
  const next = chance(1826);
  const low = NEAR ** SPREAD;
  const high = FAR ** SPREAD;
  return Array.from({ length: STARS }, (_, at) => {
    // Every screen draws the front of the list, so bright and faint, and the colours, are dealt
    // by steps that come out even over any stretch of it.
    const rank = even(at, 0.6180339887, 0.13);
    const colour = even(at, 0.7548776662, 0.37);
    const washed = even(at, 0.5698402909, 0.71) < 1 / 6;
    const strength =
      rank < SHARES.shine
        ? SHINES + (1 - SHINES) * next()
        : rank < SHARES.shine + SHARES.middling
          ? 0.3 + 0.42 * next() ** 1.4
          : 0.05 + 0.245 * next() ** 1.3;
    const pace = TURN / (TURNS[0] * (TURNS[1] / TURNS[0]) ** next());
    const tone = next();
    // The brighter ones mostly in the nearer depths.
    const depth = strength > 0.3 ? (tone < 0.6 ? 2 : 1) : (Math.floor(tone * 3) as 0 | 1 | 2);
    return {
      r: (low + next() * (high - low)) ** (1 / SPREAD),
      head: next() * TURN,
      sweep: pace * (10 + 5 * next()),
      pace,
      width: Math.min(2.6, Math.max(0.6, 0.6 + 1.9 * strength ** 1.4 + 0.5 * (next() - 0.4))),
      strength,
      hue: colour < 0.3 ? 0 : colour < 0.7 ? 1 : colour < 0.9 ? 2 : 3,
      wash: washed ? (Math.floor(next() * 4) as 0 | 1 | 2 | 3) : null,
      seed: next(),
      depth: depth as 0 | 1 | 2,
    };
  });
}

/** The farthest corner of the window from the pole, chart units. */
export const farAway = ({ x, y, scale, width, height }: View) =>
  Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) / scale;

/** The first `count` stars whose way can cross a window that sees so far, as their places. */
export function shownTrails(trails: readonly Trail[], far: number, count: number): number[] {
  const shown: number[] = [];
  for (let at = 0; at < trails.length && shown.length < count; at++) if (trails[at].r <= far) shown.push(at);
  return shown;
}

/** The stars every screen draws that can see them: for the first paint. */
export const onEveryScreen = (trails: readonly Trail[]) => trails.slice(0, EVERY).map((_, at) => at);

/** A phone's few stars are thin and far between: each is this much stronger. */
export const PHONE_LIFT = 1.6;
export const isPhone = (count: number) => count < 500;

/** How many stars a window of this size draws: a phone held either way, a tablet, a laptop. */
export function starsFor(width: number, height: number, touch: boolean) {
  if (Math.min(width, height) < 600 && (width < 768 || touch)) return EVERY;
  return width < 1024 || touch ? 500 : 900;
}
