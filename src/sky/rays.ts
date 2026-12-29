/**
 * The rays from behind a cloud (DESIGN.md, Effects: Rays from behind a cloud): which heaped
 * cloud they break out behind, how their fan opens, each ray of it, and the motes in them. The
 * cloud is found when a burst begins and followed as its ring turns and is drawn in; the
 * whirl's own shader draws the rays behind it (day-shaders.ts). All of it is a function of the
 * burst's place in the list and of where the sky stands.
 */
import { chance } from "./chance.ts";
import type { View } from "./flock";
import { aSpot, heapsOf, spotOf, type Heap, type Spot, type Stands } from "./heaps.ts";
import { RAYS_LAST, RAYS_WAIT } from "./moments.ts";
import type { Box } from "./time";
import { BOOK, DRIFT, periodOf, RINGS } from "./whirl.ts";

export const MOST_RAYS = 11;
const TAU = 2 * Math.PI;
/** The rings a burst's cloud is taken from: the near and the middle one. */
const LIT = [0, 1] as const;
/** A burst's cloud, as seen: at least half this broad and tall, px. */
const LEAST = 40;
/** A ray is as long as this much of the window's height, at least and at most. */
const LONG = { from: 0.35, to: 0.6 } as const;
/** How often a cloud is looked for again where none will do when a burst is due, s. */
const LOOKED = 2;
/** How many numbers are kept of each ray: its way from the fan's middle, turns; half its width,
    turns; its length, of the window's height; how strong; how fast that changes, and where in
    the change it is at first. */
const RAY = 6;
/** A step through the ranks that meets each of so many once. */
const STRIDE = [1, 1, 1, 2, 3, 2, 5, 3, 3, 4, 3, 4];

export type Burst = {
  /** Which in the list; below 0, none. */
  k: number;
  ring: number;
  heap: Heap;
  /** How many periods out from where its picture begins the heap stands. */
  n: number;
  /** The fan's middle, turns from the way straight out from the pole; and how wide, turns. */
  tilt: number;
  fan: number;
  count: number;
  /** How long after it was due it begins, s. */
  wait: number;
  /** Its rays, so that a frame makes nothing. */
  laid: Float32Array;
};

export const aBurst = (): Burst => ({
  k: -1,
  ring: 0,
  heap: { u: 0, t: 0, wide: 0, tall: 0 },
  n: 0,
  tilt: 0,
  fan: 0,
  count: 0,
  wait: 0,
  laid: new Float32Array(MOST_RAYS * RAY),
});

/** A ring `t` s later than it stands in `from`: turned and drawn in at its own pace. */
export function standsLater(from: Stands, ring: number, t: number, into: Stands = { ...from }) {
  into.turn = from.turn + t / RINGS[ring].turn;
  into.drawn = from.drawn + (DRIFT * t) / periodOf(RINGS[ring].sheet);
  into.asideX = from.asideX;
  into.asideY = from.asideY;
  into.carried = from.carried;
  return into;
}

const scratch: Stands = { turn: 0, drawn: 0, asideX: 0, asideY: 0, carried: 0 };
const at = aSpot();
const over = aSpot();

/** How much of a cloud at `spot` is in the window, along its narrower sight. */
const shown = (spot: Spot, view: View) =>
  Math.min(
    (Math.min(spot.x + spot.wide, view.width) - Math.max(spot.x - spot.wide, 0)) / (2 * spot.wide),
    (Math.min(spot.y + spot.tall, view.height) - Math.max(spot.y - spot.tall, 0)) / (2 * spot.tall),
  );

/** How far a place is from a box, px; 0 inside it. */
const away = (x: number, y: number, left: number, top: number, right: number, bottom: number) =>
  Math.hypot(Math.max(left - x, x - right, 0), Math.max(top - y, y - bottom, 0));

/** Whether a cloud at `spot` can be the burst's: in the window, clear of the book and of every
    text, and on a phone above or below the book. */
function holds(spot: Spot, view: View, keeps: readonly Box[], small: boolean) {
  const { x, y } = spot;
  // A phone is narrow, and most of a ring is beside it: a great cloud may stand with its middle
  // at the very edge, half of it in sight.
  const spare = small ? -0.07 : 0.02;
  if (x < view.width * spare || x > view.width * (1 - spare)) return false;
  if (y < view.height * 0.03 || y > view.height * 0.97) return false;
  const half = BOOK.half * view.scale;
  const tall = BOOK.tall * view.scale;
  if (away(x, y, view.x - half, view.y - tall, view.x + half, view.y + tall) < 24) return false;
  if (small && Math.abs(y - view.y) < tall + 4) return false;
  return keeps.every(([left, top, right, bottom]) => away(x, y, left, top, right, bottom) >= 36);
}

/** Whether one of the near ring's clouds stands before a place of the ring behind it. */
function covered(spot: Spot, stands: Stands, view: View, eye: number) {
  const period = periodOf(RINGS[0].sheet);
  for (const heap of heapsOf(RINGS[0].sheet)) {
    const n = Math.round((spot.v / period + stands.drawn) - heap.t);
    spotOf(over, RINGS[0].sheet, heap, n, stands, view.x, view.y, eye);
    if (over.v < RINGS[0].band[0]) continue;
    const out = Math.atan2(over.y - view.y, over.x - view.x);
    const dx = spot.x - over.x;
    const dy = spot.y - over.y;
    const radial = dx * Math.cos(out) + dy * Math.sin(out);
    const along = dy * Math.cos(out) - dx * Math.sin(out);
    if ((along / over.wide) ** 2 + (radial / over.tall) ** 2 < 0.6) return true;
  }
  return false;
}

/** Whether the way `length` px from `x`, `y` along `way` meets the closed book. */
function crosses(view: View, x: number, y: number, way: number, length: number) {
  let from = 0;
  let to = length;
  for (let axis = 0; axis < 2; axis++) {
    const start = axis ? y - view.y : x - view.x;
    const step = axis ? Math.sin(way) : Math.cos(way);
    const half = (axis ? BOOK.tall : BOOK.half) * view.scale;
    if (Math.abs(step) < 1e-6) {
      if (Math.abs(start) > half) return false;
      continue;
    }
    const a = (-half - start) / step;
    const b = (half - start) / step;
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return from <= to;
}

/** How much of a ray from `x`, `y` along `way` lies in the window, up to `length`, px. */
function room(view: View, x: number, y: number, way: number, length: number) {
  const c = Math.cos(way);
  const s = Math.sin(way);
  const side = c > 0 ? (view.width - x) / Math.max(c, 1e-6) : x / Math.max(-c, 1e-6);
  const end = s > 0 ? (view.height - y) / Math.max(s, 1e-6) : y / Math.max(-s, 1e-6);
  return Math.max(0, Math.min(length, side, end));
}

/** The farthest the fan's middle turns from straight out: 38 degrees, or 88 above and below the
    book on a narrow window, where straight out soon leaves it. */
const TURNS = { wide: 3, narrow: 7, step: 0.035 } as const;
/** The least of the window's height a ray shows beyond its cloud, as a mean of the fan. */
const SEEN = { wide: 0.095, narrow: 0.045 } as const;
/** A fan this much of which lies over open blue is good enough not to wait for another. A
    phone has less blue beside its clouds, and waits longer for a good one. */
const OPEN = { wide: 0.3, narrow: 0.4 } as const;

/** How the fan opens from a cloud at `spot`, its middle as turns from straight out: away from
    the book, turned toward where it has the most room. NaN where no way of it would leave the
    book alone and be seen; `aimed.seen` says how much of the window's height a ray of the fan
    has in sight beyond its cloud, as a mean. */
function aim(spot: Spot, fan: number, view: View, small: boolean) {
  const out = Math.atan2(spot.y - view.y, spot.x - view.x);
  const length = LONG.to * view.height;
  const own = Math.min(spot.wide, spot.tall);
  const turns = small ? TURNS.narrow : TURNS.wide;
  let best = NaN;
  let most = -Infinity;
  for (let step = -turns; step <= turns; step++) {
    const tilt = step * TURNS.step;
    let seen = 0;
    for (let i = 0; i <= 8 && !Number.isNaN(seen); i++) {
      const way = out + TAU * (tilt + (i / 8 - 0.5) * fan);
      if (crosses(view, spot.x, spot.y, way, length)) seen = NaN;
      else seen += Math.max(0, room(view, spot.x, spot.y, way, length) - own);
    }
    const sight = seen / (9 * view.height);
    // Straight out is as good as a turn that shows a little more.
    const worth = sight - Math.abs(tilt) / (small ? 12 : 4);
    if (sight >= (small ? SEEN.narrow : SEEN.wide) && worth > most) {
      most = worth;
      best = tilt;
      aimed.seen = sight;
    }
  }
  return best;
}
const aimed = { seen: 0 };

const probe = aSpot();

/** How much of the fan no near cloud stands before, 0 to 1, by a few places along each way of
    it beyond its own cloud: a ray that another cloud hides is not seen. */
function unhidden(spot: Spot, tilt: number, fan: number, stands: Stands, view: View, eye: number) {
  const out = Math.atan2(spot.y - view.y, spot.x - view.x);
  const own = Math.min(spot.wide, spot.tall);
  let clear = 0;
  for (let i = 0; i <= 8; i++) {
    const way = out + TAU * (tilt + (i / 8 - 0.5) * fan);
    for (let step = 0; step < 4; step++) {
      probe.x = spot.x + Math.cos(way) * (own + 24 + 56 * step);
      probe.y = spot.y + Math.sin(way) * (own + 24 + 56 * step);
      if (probe.x < 0 || probe.x > view.width || probe.y < 0 || probe.y > view.height) continue;
      probe.v = Math.log(Math.hypot(probe.x - view.x, probe.y - view.y) / eye);
      if (!covered(probe, stands, view, eye)) clear++;
    }
  }
  return clear / 36;
}

/** The fan's rays, each of a width and a length of its own. */
function lay(into: Burst, next: () => number) {
  const { count, fan, laid } = into;
  laid.fill(0);
  for (let i = 0; i < count; i++) {
    const width = ((i * STRIDE[count] + 1) % count) / (count - 1);
    const length = ((i * STRIDE[count] + 3) % count) / (count - 1);
    const way = ((i + 0.5 + (next() - 0.5) * 0.8) / count - 0.5) * fan;
    laid.set(
      [way, 0.007 + 0.019 * width, LONG.from + (LONG.to - LONG.from) * length, 0.28 + 0.12 * next(), 0.7 + 0.8 * next(), TAU * next()],
      i * RAY,
    );
  }
}

/** A ring as it will stand once the wait is over, written over for each. */
const soon: Stands[] = LIT.map(() => ({ ...scratch }));

/**
 * Finds the cloud for the `k`th burst, the rings standing as `stands` says now (the near and the
 * middle), and lays its fan into `into`. It is another place than `last`'s each time. Where no
 * cloud will do at once, one that will a little later is taken, and `into.wait` says when, never
 * sooner than `from`. Where another burst stands, at `beside`, this one is on the other side of
 * the book: left and right of it, or above and below where the window stands upright.
 * False where none will.
 */
export function pickBurst(
  into: Burst,
  k: number,
  stands: readonly Stands[],
  view: View,
  eye: number,
  keeps: readonly Box[],
  small: boolean,
  last: { x: number; y: number },
  beside: { x: number; y: number } | null = null,
  from = 0,
) {
  const next = chance(7001 + k * 613);
  const fan = (100 + 60 * next()) / 360;
  const count = small ? 5 + Math.floor(next() * 3) : 7 + Math.floor(next() * 5);
  const apart = Math.max(view.width * 0.22, view.height * 0.15);
  const reach = Math.log(Math.hypot(view.width, view.height) / eye);
  // Clouds are looked at now and then a little later, until one with open blue has been seen.
  let weighed = 0;
  let openest = 0;
  for (let wait = from; wait <= RAYS_WAIT && openest < (small ? OPEN.narrow : OPEN.wide); wait += LOOKED) {
    for (const ring of LIT) {
      const { sheet, band } = RINGS[ring];
      const period = periodOf(sheet);
      // Where the ring is at least half there: its clouds are whole enough to hold a fan.
      const whole = (band[0] + band[1]) / 2;
      const until = (band[2] + band[3]) / 2;
      standsLater(stands[ring], ring, wait, soon[ring]);
      for (const heap of heapsOf(sheet)) {
        const first = Math.ceil(whole / period + soon[ring].drawn - heap.t);
        for (let n = first; (heap.t + n - soon[ring].drawn) * period <= Math.min(until, reach); n++) {
          let fits = true;
          // Until the rays begin to go, the cloud goes on holding its place.
          for (let part = 0; part <= 2 && fits; part++) {
            standsLater(soon[ring], ring, (part / 2) * (RAYS_LAST - 3), scratch);
            fits = holds(spotOf(at, sheet, heap, n, scratch, view.x, view.y, eye), view, keeps, small);
          }
          if (!fits) continue;
          // It drifts outward as the rays shine: what counts is how much is in sight by then.
          const late = shown(at, view);
          spotOf(at, sheet, heap, n, soon[ring], view.x, view.y, eye);
          if (Math.min(at.wide, at.tall) < LEAST || Math.hypot(at.x - last.x, at.y - last.y) <= apart) continue;
          const upright = view.height > view.width;
          if (beside && (upright ? (at.y - view.y) * (beside.y - view.y) : (at.x - view.x) * (beside.x - view.x)) >= 0) continue;
          // Most of the cloud is in sight, so that it is plain which one the rays come from.
          if (!small && Math.min(late, shown(at, view)) < 0.7) continue;
          if (ring > 0 && covered(at, soon[0], view, eye)) continue;
          const tilt = aim(at, fan, view, small);
          if (Number.isNaN(tilt)) continue;
          // A great cloud, in sight and with open blue for its rays, is far likelier than
          // another.
          const open = 0.1 + unhidden(at, tilt, fan, soon[0], view, eye);
          const weight = (Math.min(at.wide, at.tall, view.height * 0.2) * aimed.seen * Math.max(0.1, shown(at, view)) ** 2 * open) ** 4;
          weighed += weight;
          openest = Math.max(openest, open);
          if (next() * weighed >= weight) continue;
          into.wait = wait;
          into.ring = ring;
          into.heap = heap;
          into.n = n;
          into.tilt = tilt;
        }
      }
    }
  }
  if (!weighed) return false;
  into.k = k;
  into.fan = fan;
  into.count = count;
  lay(into, chance(8009 + k * 331));
  return true;
}

/** Each ray of a burst `age` s into it, four numbers to one: its way from the fan's middle and
    half its width, turns; its length, px, on a window `height` px high; how strong. They
    trade their strength slowly. */
export function shineRays(into: Float32Array, burst: Burst, age: number, height: number) {
  into.fill(0);
  const { laid } = burst;
  for (let i = 0; i < burst.count; i++) {
    const from = i * RAY;
    into[i * 4] = laid[from];
    into[i * 4 + 1] = laid[from + 1];
    into[i * 4 + 2] = laid[from + 2] * height;
    into[i * 4 + 3] = laid[from + 3] * (0.85 + 0.15 * Math.sin(age * laid[from + 4] + laid[from + 5]));
  }
}

/** How many motes light up in the rays. */
export const MOTES = { many: 56, few: 28 } as const;
/** One mote: place, the way to a tail (none), width, how strong, and two left over. */
export const MOTE = 8;

/**
 * The motes in the rays `age` s into a burst: in the rays of `shining` (as `shineRays` left
 * them), from the cloud at `spot` whose fan has its middle at `middle`, turns. They drift
 * outward and twinkle, as strongly as `level` lets them. They are written from the `first`th mote
 * of `into` on; returns how many were written.
 */
export function placeMotes(
  into: Float32Array,
  burst: Burst,
  shining: Float32Array,
  spot: Spot,
  middle: number,
  age: number,
  level: number,
  keeps: readonly Box[],
  small: boolean,
  first = 0,
) {
  const many = small ? MOTES.few : MOTES.many;
  const from = Math.min(spot.wide, spot.tall) * 0.8;
  const own = burst.k * 53;
  for (let i = 0; i < many; i++) {
    const ray = (i % burst.count) * 4;
    const u = fract(rolled(own + i * 5) + age * (0.02 + 0.03 * rolled(own + i * 5 + 1)));
    const length = shining[ray + 2];
    const d = from + u * Math.max(0, length - from);
    const way = TAU * (middle + shining[ray] + (rolled(own + i * 5 + 2) - 0.5) * 2.2 * shining[ray + 1]);
    const x = spot.x + Math.cos(way) * d;
    const y = spot.y + Math.sin(way) * d;
    let clear = 1;
    for (let j = 0; j < keeps.length; j++) {
      const [left, top, right, bottom] = keeps[j];
      clear = Math.min(clear, Math.min(1, away(x, y, left, top, right, bottom) / 34));
    }
    const twinkle = 0.4 + 0.6 * Math.sin(age * (2 + 3 * rolled(own + i * 5 + 3)) + rolled(own + i * 5 + 4) * TAU) ** 2;
    const ends = Math.min(1, u / 0.15) * Math.min(1, (1 - u) / 0.25);
    const at_ = (first + i) * MOTE;
    into[at_] = x;
    into[at_ + 1] = y;
    into[at_ + 2] = 0;
    into[at_ + 3] = 0;
    into[at_ + 4] = 1.4 + 1.8 * rolled(own + i * 7);
    into[at_ + 5] = 2.2 * shining[ray + 3] * twinkle * ends * clear * level;
    into[at_ + 6] = 0;
    into[at_ + 7] = 0;
  }
  return many;
}

/** Numbers of their own, drawn once. */
const rolls = Float32Array.from({ length: 1024 }, chance(5081));
const rolled = (at_: number) => rolls[at_ & 1023];
const fract = (x: number) => x - Math.floor(x);
