/**
 * The laps the stars run beyond their own way (DESIGN.md, Effects: Race of stars, Comets):
 * a click sets off a race of the stars round it, and now and then one running star flares
 * into a comet. A lap is one whole turn more, so a star comes back into its own place
 * (motion.ts). A comet gathers before it sets off, and its tail burns down before it is a
 * star again; how far it has got is a function of the time alone (shaders.ts reckons the
 * same). Which stars are chosen is seeded by when and where, so that the same moment can be
 * drawn again.
 */
import { chance } from "./chance";
import { headAngle } from "./motion";
import type { Box } from "./time";
import type { Trail, View } from "./trails";

export const RACE = 0;
export const COMET = 1;

/** How long a comet gathers before it flares and leaps ahead, s: the least and the most. */
export const GATHER = [1.4, 1.8] as const;
/** The last of its lap in which its tail burns down from the far end, s. */
export const BURNS = 1.5;
/** How long a spark it sheds lives, s. */
export const SPARK_LIFE = 1.4;
/** From how far a gathering comet draws the dust in, CSS px. */
export const REACHES = 90;
/** How long the dust drawn in takes to fly back after the flare, s. */
const RELEASES = 0.7;
/** A quieted comet goes out in this long, s (shaders.ts). */
export const DIMS_IN = 0.9;
/** How many comets are on their way at once, on a phone and on a wider screen. */
const AT_ONCE = { phone: 2, wide: 3 } as const;
/** How often two set off a moment apart. */
const PAIRS = 0.2;
/** How far apart from the pole such a pair runs, CSS px. */
const APART = 80;

/** This star's own time to gather, s. The shaders reckon the same from its seed. */
export const gatherOf = (seed: number) => GATHER[0] + (GATHER[1] - GATHER[0]) * ((seed * 3.77) % 1);

export type Lap = {
  kind: typeof RACE | typeof COMET;
  /** The star's place in the list. */
  star: number;
  /** In the sky's time, seconds: when it sets off on its lap, a comet's gathering behind it. */
  start: number;
  length: number;
  /** A comet's tail, radians. */
  tail: number;
  /** Which race; a comet's is 0. */
  race: number;
  /** From then on the star dims where it runs: it still finishes its lap. */
  until: number;
};

/** The laps being run, for the frame to carry. `version` rises with every change. */
export type Laps = {
  list: Lap[];
  version: number;
  races: number;
  /** The light that goes round with each of the last two races, and lights the trails it
      passes: distance from the pole and angle in the chart where it set out, when, and how
      long its way round takes, twice. */
  lights: Float32Array;
};

export const aLaps = (): Laps => ({ list: [], version: 0, races: 0, lights: new Float32Array(8) });

/** The light goes round in the time most of the stars take, s. */
const ROUND = 4;

/** The sky as a screen has it at one moment of its time. */
export type Sight = {
  trails: readonly Trail[];
  /** The places of the stars this screen draws. */
  drawn: readonly number[];
  view: View;
  time: number;
  surged: number;
  phone: boolean;
};

/** Stars this near the click race, px. */
const NEAR = 220;
/** How many, on a phone and on a wider screen. */
const RUNNERS = { phone: [10, 15], wide: [15, 25] } as const;

/** Where a star's head is on the screen, `ahead` seconds from now. */
function headOf({ trails, view, time, surged }: Sight, at: number, ahead = 0) {
  const angle = headAngle(trails[at], time + ahead, surged, null);
  const r = trails[at].r * view.scale;
  return [view.x + r * Math.cos(angle), view.y + r * Math.sin(angle)] as const;
}

const within = (x: number, y: number, [left, top, right, bottom]: Box) => x > left && x < right && y > top && y < bottom;

/** How much of a star's whole circle is inside the window and under nothing of `keeps`. */
function inSight({ trails, view }: Sight, at: number, keeps: readonly Box[] = []) {
  const r = trails[at].r * view.scale;
  let seen = 0;
  for (let step = 0; step < 72; step++) {
    const angle = (step * Math.PI) / 36;
    const [x, y] = [view.x + r * Math.cos(angle), view.y + r * Math.sin(angle)];
    if (x >= 0 && x <= view.width && y >= 0 && y <= view.height && !keeps.some((box) => within(x, y, box))) seen++;
  }
  return seen / 72;
}

/** When a lap is over for good: a comet's last sparks outlive its way. */
const overAt = (lap: Lap) => lap.start + lap.length + (lap.kind === COMET ? SPARK_LIFE : 0);

/** Forgets what is over, and says which stars are still running. */
function running(laps: Laps, time: number) {
  laps.list = laps.list.filter((lap) => time < overAt(lap));
  return new Set(laps.list.map((lap) => lap.star));
}

/** Sets off the stars round the click, and a few at other distances from the pole. */
export function startRace(laps: Laps, sight: Sight, x: number, y: number) {
  const { trails, drawn, time, phone } = sight;
  const next = chance(
    Math.imul(Math.round(time * 100), 2654435761) ^ Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(y), 19349663) ^ laps.races,
  );
  const busy = running(laps, time);

  // Two races at most: the oldest still lit dims where it runs.
  const lit = [...new Set(laps.list.filter((lap) => lap.kind === RACE && lap.until > time).map((lap) => lap.race))].sort((a, b) => a - b);
  for (const race of lit.slice(0, Math.max(0, lit.length - 1)))
    for (const lap of laps.list) if (lap.kind === RACE && lap.race === race) lap.until = time;

  const [fewest, most] = RUNNERS[phone ? "phone" : "wide"];
  const count = fewest + Math.floor(next() * (most - fewest + 1));
  const free = drawn.filter((at) => !busy.has(at));
  const away = new Map(
    free.map((at) => {
      const [hx, hy] = headOf(sight, at);
      return [at, Math.hypot(hx - x, hy - y)];
    }),
  );
  /** `list` in a seeded order, the stronger stars mostly first. */
  const dealt = (list: readonly number[]) =>
    list
      .map((at) => [at, next() / (0.2 + trails[at].strength)] as const)
      .sort((a, b) => a[1] - b[1])
      .map(([at]) => at);

  // A few whose whole circle is in sight, so that the race is seen all the way round.
  const round = dealt(free.filter((at) => inSight(sight, at) > 0.85)).slice(0, phone ? 4 : 3 + Math.floor(next() * 3));
  const chosen = new Set(round);
  const near = dealt(free.filter((at) => !chosen.has(at) && away.get(at)! <= NEAR));
  // Where too few stand near, the next nearest.
  const further = free.filter((at) => !chosen.has(at) && away.get(at)! > NEAR).sort((a, b) => away.get(a)! - away.get(b)!);
  for (const at of [...near, ...further]) {
    if (chosen.size >= count) break;
    chosen.add(at);
  }

  const race = ++laps.races;
  const { view } = sight;
  laps.lights.set(
    [Math.hypot(x - view.x, y - view.y) / view.scale, Math.atan2(y - view.y, x - view.x), time, ROUND],
    ((race - 1) % 2) * 4,
  );
  let first = true;
  for (const star of chosen) {
    const start = time + (first ? 0 : 0.25 * next());
    // Most in about four seconds, a few in up to six.
    const length = 3 + 3 * next() ** 2.2;
    laps.list.push({ kind: RACE, star, start, length, tail: 0, race, until: start + length });
    first = false;
  }
  laps.version++;
}

/**
 * Makes a comet of one of the running stars, `k` being how many there were before: one whose
 * head will be in sight and clear of `keeps` (the book and the texts, px) when it flares, and
 * much of whose way is. It gathers first. Now and then a second sets off a moment after it,
 * farther from or nearer to the pole. Gives where the first flares, or null where no star
 * will do, or where as many are on their way as may be.
 */
export function startComet(laps: Laps, sight: Sight, k: number, keeps: readonly Box[]): [number, number] | null {
  const { trails, drawn, view, time, phone } = sight;
  const next = chance(9001 + k * 7919);
  const busy = running(laps, time);
  const room = AT_ONCE[phone ? "phone" : "wide"] - laps.list.filter((lap) => lap.kind === COMET && time < lap.start + lap.length).length;
  if (room <= 0) return null;

  /** Makes a comet of one of the stars fit for it, setting off `after` seconds from now. */
  const make = (after: number, fits: (at: number) => boolean) => {
    /** How much of each fit star's way is seen. */
    const seen = new Map<number, number>();
    const fit = drawn.filter((at) => {
      if (busy.has(at) || !fits(at)) return false;
      const [x, y] = headOf(sight, at, after + gatherOf(trails[at].seed));
      if (x < 20 || y < 20 || x > view.width - 20 || y > view.height - 20) return false;
      if (keeps.some((box) => within(x, y, box))) return false;
      const share = inSight(sight, at, keeps);
      if (share >= 0.4) seen.set(at, share);
      return share >= 0.4;
    });
    if (!fit.length) return null;
    // Mostly one of the brighter, and much rather one whose way is seen nearly all round.
    const weight = (at: number) => (0.04 + trails[at].strength ** 2) * seen.get(at)! ** 4;
    let left = next() * fit.reduce((sum, at) => sum + weight(at), 0);
    const star = fit.find((at) => (left -= weight(at)) <= 0) ?? fit[fit.length - 1];
    const length = 6 + 3 * next();
    const tail = ((60 + 40 * next()) * Math.PI) / 180;
    const start = time + after + gatherOf(trails[star].seed);
    laps.list.push({ kind: COMET, star, start, length, tail, race: 0, until: start + length });
    busy.add(star);
    laps.version++;
    return star;
  };

  const first = make(0, () => true);
  if (first === null) return null;
  const flare = headOf(sight, first, gatherOf(trails[first].seed));
  if (room > 1 && next() < PAIRS) {
    const away = trails[first].r;
    make(0.35 + 0.4 * next(), (at) => Math.abs(trails[at].r - away) * view.scale >= APART);
  }
  return [...flare];
}

/** Puts out the comets that are on their way: none while stars are being joined. */
export function quietComets(laps: Laps, time: number) {
  for (const lap of laps.list) {
    if (lap.kind !== COMET || lap.until <= time || time >= lap.start + lap.length) continue;
    lap.until = time;
    laps.version++;
  }
}

const soft = (share: number) => {
  const at = Math.min(1, Math.max(0, share));
  return at * at * (3 - 2 * at);
};

/**
 * How strongly a comet draws the dust round it in, 0 to 1: more and more while it gathers,
 * all of it as it flares, and then the dust flies back. A quieted one lets go.
 */
export function drawnIn(lap: Lap, gather: number, time: number) {
  const gone = (time - (lap.start - gather)) / gather;
  if (gone <= 0) return 0;
  const held = gone < 1 ? gone * gone : 1 - soft((time - lap.start) / RELEASES);
  return held * (1 - soft((time - lap.until) / DIMS_IN));
}

/** Seconds until the comet after the `k`th. */
export function cometGap(k: number, phone: boolean, open: boolean) {
  const next = chance(31 + k * 101)();
  if (open) return 25 + 10 * next;
  return phone ? 5 + 5 * next : 4 + 4 * next;
}
