/**
 * Marbled paper, worked out and not drawn by hand, by the arithmetic of mathematical
 * marbling: drops of colour fall on water, each pushing the ones before it aside, and combs
 * are then drawn through them, which pulls the drops into veins that flow and pinch. What
 * comes out is each drop's outline where the combs left it, in the order they fell: paint
 * them in turn and the sheet is marbled. It is the Marbled book's paper (DESIGN.md, Book
 * Models), used wherever that book is drawn.
 */

/** The sheet it is made for, about the shape of a board, and the one the Marbled book is bound in. */
export const MARBLE = { width: 512, height: 704, seed: 3 };

export type Marbling = {
  /** x and y of every outline, one after another. */
  points: Float32Array;
  /** The point each drop's outline starts at, and one more: where the last one ends. */
  starts: Int32Array;
  /** Which ink each drop is of the five; the water shows ink 0. */
  inks: Uint8Array;
};

/** Drops fall three at a time on one spot, each smaller, so that each leaves rings of veins. */
const SPOTS = 35;
const RINGS = 3;
const SHRINK = 0.66;
const DROPS = SPOTS * RINGS;
/** Drops fall past the sheet's edges too, so that the combs pull colour in from outside. */
const MARGIN = 70;
/** No piece of an outline is longer than this. */
const STEP = 4.5;
/**
 * The combs, drawn one after the other: the direction of the stroke, the space between the
 * teeth, where the first tooth is, how far it pulls, how far beside a tooth the pull is
 * felt, and whether every other tooth comes the other way. The first two are the to and
 * fro of a gel-git, the last the fine comb that makes its arches.
 */
const COMBS = [
  { x: 1, y: 0, apart: 150, first: 0, pull: 110, reach: 30, alternate: true },
  { x: 1, y: 0, apart: 150, first: 75, pull: -60, reach: 20, alternate: true },
  { x: 0, y: 1, apart: 52, first: 0, pull: 62, reach: 11, alternate: false },
];
/** How much of the drops takes each ink, running up to all of them. */
const SHARES = [0.24, 0.55, 0.75, 0.9, 1];

function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function* work(seed: number): Generator<void, Marbling> {
  const random = seeded(seed);
  const centres = new Float64Array(DROPS * 2);
  const radii = new Float64Array(DROPS);
  const inks = new Uint8Array(DROPS);
  for (let spot = 0; spot < SPOTS; spot++) {
    const x = -MARGIN + random() * (MARBLE.width + 2 * MARGIN);
    const y = -MARGIN + random() * (MARBLE.height + 2 * MARGIN);
    const size = 34 + random() ** 1.5 * 60;
    let last = -1;
    for (let ring = 0; ring < RINGS; ring++) {
      const i = spot * RINGS + ring;
      centres[2 * i] = x + (random() - 0.5) * 8;
      centres[2 * i + 1] = y + (random() - 0.5) * 8;
      const share = random();
      let ink = SHARES.findIndex((upTo) => share < upTo);
      // Never two of one ink in each other: the ring would not show.
      if (ink === last) ink = (ink + 1) % SHARES.length;
      inks[i] = last = ink;
      radii[i] = size * SHRINK ** ring;
    }
  }

  let points = new Float32Array(1 << 17);
  let count = 0;
  const keep = (x: number, y: number) => {
    if (2 * count + 2 > points.length) {
      const larger = new Float32Array(points.length * 2);
      larger.set(points);
      points = larger;
    }
    points[2 * count] = x;
    points[2 * count + 1] = y;
    count++;
  };

  // Where the last point asked for has come to.
  let atX = 0;
  let atY = 0;
  /** Carries a point of drop `drop`, `angle` round it, through all that happened after. */
  const carry = (drop: number, angle: number) => {
    let x = centres[2 * drop] + radii[drop] * Math.cos(angle);
    let y = centres[2 * drop + 1] + radii[drop] * Math.sin(angle);
    for (let i = drop + 1; i < DROPS; i++) {
      const dx = x - centres[2 * i];
      const dy = y - centres[2 * i + 1];
      const spread = Math.sqrt(1 + (radii[i] * radii[i]) / (dx * dx + dy * dy || 1e-9));
      x = centres[2 * i] + dx * spread;
      y = centres[2 * i + 1] + dy * spread;
    }
    for (const comb of COMBS) {
      const across = y * comb.x - x * comb.y - comb.first;
      const tooth = Math.round(across / comb.apart);
      // Every other tooth comes back, with nothing moved half way between the two.
      const way = comb.alternate ? Math.cos((Math.PI * across) / comb.apart) : 1;
      const pull = way * comb.pull * Math.exp(-Math.abs(across - tooth * comb.apart) / comb.reach);
      x += comb.x * pull;
      y += comb.y * pull;
    }
    atX = x + 9 * Math.sin((y / 190) * 2 * Math.PI + 0.6);
    atY = y;
  };

  /** Keeps the outline from one carried point to the next, halving while they stand apart. */
  const trace = (drop: number, a0: number, x0: number, y0: number, a1: number, x1: number, y1: number, depth: number) => {
    if (depth < 16 && (x1 - x0) ** 2 + (y1 - y0) ** 2 > STEP * STEP) {
      const half = (a0 + a1) / 2;
      carry(drop, half);
      const [x, y] = [atX, atY];
      trace(drop, a0, x0, y0, half, x, y, depth + 1);
      trace(drop, half, x, y, a1, x1, y1, depth + 1);
    } else keep(x1, y1);
  };

  const starts = new Int32Array(DROPS + 1);
  const arcs = 24;
  for (let drop = 0; drop < DROPS; drop++) {
    starts[drop] = count;
    carry(drop, 0);
    const [firstX, firstY] = [atX, atY];
    let [x, y] = [firstX, firstY];
    for (let arc = 1; arc <= arcs; arc++) {
      yield;
      const angle = (arc / arcs) * 2 * Math.PI;
      if (arc < arcs) carry(drop, angle);
      const [nextX, nextY] = arc < arcs ? [atX, atY] : [firstX, firstY];
      trace(drop, ((arc - 1) / arcs) * 2 * Math.PI, x, y, angle, nextX, nextY, 0);
      [x, y] = [nextX, nextY];
    }
  }
  starts[DROPS] = count;
  return { points: points.slice(0, 2 * count), starts, inks };
}

const made = new Map<number, Marbling>();

/** The marbled sheet of a seed, worked out once. */
export function marbling(seed: number): Marbling {
  const known = made.get(seed);
  if (known) return known;
  const steps = work(seed);
  let step = steps.next();
  while (!step.done) step = steps.next();
  made.set(seed, step.value);
  return step.value;
}

const warming = new Map<number, Promise<Marbling>>();

/** How long it works before it lets others: a phone takes four times as long, under 50 ms. */
const STRETCH = 8;

async function slowly(seed: number, pause: () => Promise<void>) {
  const steps = work(seed);
  let step = steps.next();
  let since = performance.now();
  while (!step.done) {
    if (performance.now() - since >= STRETCH) {
      await pause();
      const known = made.get(seed);
      if (known) return known;
      since = performance.now();
    }
    step = steps.next();
  }
  made.set(seed, step.value);
  return step.value;
}

/**
 * The same, with a `pause` every few milliseconds, so that a page that has other things to
 * do works it out ahead and nothing waits for it when the book is taken.
 */
export function warmMarbling(seed: number, pause: () => Promise<void>): Promise<Marbling> {
  let pending = warming.get(seed);
  if (!pending) warming.set(seed, (pending = slowly(seed, pause)));
  return pending;
}

/**
 * The five inks: sky and white (DESIGN.md), and three made by glazing one of them over sky.
 */
const INKS = [
  { base: "sky" },
  { base: "white" },
  { base: "sky", glaze: "black", strength: 0.3 },
  { base: "sky", glaze: "white", strength: 0.45 },
  { base: "sky", glaze: "black", strength: 0.55 },
] as const;

/** What a marbled sheet is painted with: a canvas's context has all of it. */
export type Brush = {
  fillStyle: unknown;
  globalAlpha: number;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  fill(): void;
  fillRect(x: number, y: number, width: number, height: number): void;
};

/** Paints the sheet at its own size; `colour` gives a token's colour by its name. */
export function paintMarbling(brush: Brush, { points, starts, inks }: Marbling, colour: (name: "sky" | "white" | "black") => string) {
  brush.fillStyle = colour(INKS[0].base);
  brush.fillRect(0, 0, MARBLE.width, MARBLE.height);
  for (let drop = 0; drop < inks.length; drop++) {
    const ink = INKS[inks[drop]];
    brush.beginPath();
    brush.moveTo(points[2 * starts[drop]], points[2 * starts[drop] + 1]);
    for (let i = starts[drop] + 1; i < starts[drop + 1]; i++) brush.lineTo(points[2 * i], points[2 * i + 1]);
    brush.fillStyle = colour(ink.base);
    brush.fill();
    if ("glaze" in ink) {
      brush.globalAlpha = ink.strength;
      brush.fillStyle = colour(ink.glaze);
      brush.fill();
      brush.globalAlpha = 1;
    }
  }
}
