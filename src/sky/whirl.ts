/**
 * The measure of the day's whirl (DESIGN.md, Effects: Whirl of clouds): where its rings stand,
 * how fast each turns and is drawn in, and the pictures they are painted on. The painter
 * (scripts/clouds/), the canvas (day.ts), and the tests all read it here.
 *
 * A ring's picture is unrolled: the angle round the pole runs along it, the logarithm of the
 * distance from the pole down it, outward. So turning a ring is a shift along its picture,
 * drawing it inward a shift down it, a cloud shrinks with its distance by itself, and neither
 * ever comes to an end or winds itself up. Both sides of a picture close on themselves.
 * Imports nothing, so that the painter's script can read it.
 */

/** The eye's radius, in the chart's units (1000 to the closed book's height). */
export const EYE = 640;

/** The eye's radius on a window, px: by the book's size, but on a narrow window, where that
    would leave no sky to speak of, by the window's. */
export const eyeOf = (scale: number, width: number, height: number) =>
  Math.min(EYE * scale, 0.29 * Math.max(width, height));

/** A ring's picture, px: round the pole, and outward. */
export const SHEETS = {
  near: { width: 2048, height: 512 },
  mid: { width: 2048, height: 384 },
  far: { width: 2048, height: 256 },
} as const;
export type SheetName = keyof typeof SHEETS;

/** A phone takes them at half the size each way. */
export const SMALL = 2;

/** The side of the small picture of round lumps and torn threads that every ring is finished
    with at the screen's own size, and how often it repeats round the pole. */
export const DETAIL = 256;
export const DETAIL_ROUND = 16;

/** How far one picture reaches outward, as the natural logarithm of the distances: it is as
    wide as it is round, so a round head stays round. */
export const periodOf = (sheet: SheetName) => (2 * Math.PI * SHEETS[sheet].height) / SHEETS[sheet].width;

/** The clouds are drawn inward by this much of the logarithm of their distance in a second:
    from the window's edge to the eye in about six minutes. */
export const DRIFT = 0.0022;

export type Ring = {
  sheet: SheetName;
  /** Where it is seen, as ln(distance / eye): come in from, whole at, whole until, gone at.
      Toward either end its clouds are torn away, never faded as a ring. */
  band: readonly [number, number, number, number];
  /** One turn, s. */
  turn: number;
  /** How much farther a run carries it than its own pace, degrees. */
  run: number;
  /** How far a surge of the sky carries it on, radians. */
  leap: number;
  /** How far it shifts as the pointer crosses the window, px. */
  shift: number;
  /** How far toward the pale of the eye it stands, 0 to 1. */
  pale: number;
  /** Where on its picture it starts, as shares of a turn and of a period, so that two rings of
      one picture never show the same. */
  at: readonly [number, number];
};

/** The rings, the nearest (at the window's edge) first. */
export const RINGS: readonly Ring[] = [
  { sheet: "near", band: [0.16, 0.42, 9, 10], turn: 240, run: 40, leap: 0.2, shift: 28, pale: 0, at: [0, 0] },
  { sheet: "mid", band: [0.0, 0.2, 0.52, 0.82], turn: 170, run: 68, leap: 0.28, shift: 17, pale: 0.08, at: [0.31, 0.17] },
  { sheet: "far", band: [-0.14, 0.04, 0.32, 0.54], turn: 126, run: 96, leap: 0.36, shift: 9, pale: 0.22, at: [0.57, 0.43] },
  { sheet: "far", band: [-0.3, -0.12, 0.04, 0.22], turn: 90, run: 120, leap: 0.44, shift: 4, pale: 0.4, at: [0.83, 0.71] },
];

/** Where each ring is at its strongest, as ln(distance / eye), the nearest first. */
const MIDDLE = [0.7, 0.36, 0.16, -0.12] as const;

/** What the rings have at `v` = ln(distance / eye), eased from one ring's middle to the next. */
function between(v: number, part: "turn" | "run") {
  if (v >= MIDDLE[0]) return RINGS[0][part];
  for (let at = 1; at < MIDDLE.length; at++) {
    if (v >= MIDDLE[at]) {
      const share = (v - MIDDLE[at]) / (MIDDLE[at - 1] - MIDDLE[at]);
      return RINGS[at][part] + (RINGS[at - 1][part] - RINGS[at][part]) * share;
    }
  }
  return RINGS[RINGS.length - 1][part];
}
/** One turn there, s, and how far a run carries it, degrees: what a gap rides with. */
export const turnAt = (v: number) => between(v, "turn");
export const runAt = (v: number) => between(v, "run");

/** The sky between the clouds: where, in chart units from the pole, the sunlight round the book
    has given way to the pale of the eye, and that to the blue. sky.css lays the first paint with
    the same. */
export const GROUND = { sunlight: 330, pale: 620, blue: 960 } as const;

/** Toward the window's edges the blue deepens to cobalt: from where, and where it is the deep
    blue and the cobalt, as shares of the way from the pole to the window's sides, each way. */
export const DEEPENS = { from: 0.55, deep: 0.86, cobalt: 1.14 } as const;

/** The most bands of other blues there are in it. */
export const BANDS = 7;

/** The picture of the high cirrus, px: round the pole, and outward, as a ring's is unrolled. A
    phone takes it at half the size each way. */
export const CIRRUS = { width: 1024, height: 384 } as const;
export const CIRRUS_PERIOD = (2 * Math.PI * CIRRUS.height) / CIRRUS.width;
/** How much of its strongest strand is seen, at most. */
export const CIRRUS_SEEN = 0.45;

/** The sun's bloom over everything, behind the book: how much of its light lies at its middle,
    where it begins to fall off and where it is gone, chart units, and how much farther it
    reaches when it breathes out. sky.css lays it too, before the canvas comes. */
export const BLOOM = { most: 0.9, from: 240, to: 940, breath: 100 } as const;

/** The closed book's half size, chart units. */
export const BOOK = { half: 370, tall: 500 } as const;
