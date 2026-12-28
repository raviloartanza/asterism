/**
 * The weather of the day's moments (DESIGN.md, Effects: Shafts of sun, Sunshower): where each
 * shaft, drop, mote, and glint is. All of them are functions of the moment's place in the list
 * and of how far into it the sky is, written into arrays that are kept: nothing is made here.
 */
import { chance } from "./chance.ts";
import type { View } from "./flock";
import type { Box } from "./time";
import { BOOK } from "./whirl.ts";

/** Numbers of their own, drawn once. */
const ROLLS = 2048;
const roll = Float32Array.from({ length: ROLLS }, chance(5081));
const own = (at: number) => roll[at & (ROLLS - 1)];

const TAU = 2 * Math.PI;
const frac = (x: number) => x - Math.floor(x);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (from: number, to: number, at: number) => {
  const t = clamp((at - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** The way round from one angle to another, in turns, never more than half. */
const round = (from: number, to: number) => frac(to - from + 0.5) - 0.5;

/* ——— The shafts of sun ——— */

export const MOST_SHAFTS = 5;
/** A shaft sweeps once round in this long, s: as the wall it falls through turns. */
export const SHAFT_TURNS = 170;
/** A shaft's way over its ten seconds, turns. */
const SWEEP = 10 / SHAFT_TURNS;
/** How many places round the eye are tried for those that no text stands in. */
const PLACES = 36;
const clearPlaces = new Float32Array(PLACES);
/** Of the window's height, how far a shaft has to show past the closed book. */
const SEEN = 0.07;
/** A shaft widens on its way: what is kept clear of a text on each side of it, of its width. */
const WIDENED = 1.3;

/** How clear of the texts the way from `from` to `to` turns is, seen from the pole: below 0 by
    as much as it lies over one of them. */
function clearway(from: number, to: number, view: View, keeps: readonly Box[]) {
  let clear = 1;
  const middle = (from + to) / 2;
  for (let k = 0; k < keeps.length; k++) {
    const [left, top, right, bottom] = keeps[k];
    let low = 1;
    let high = -1;
    for (let corner = 0; corner < 4; corner++) {
      const x = corner & 1 ? right : left;
      const y = corner & 2 ? bottom : top;
      const at = round(middle, Math.atan2(y - view.y, x - view.x) / TAU);
      low = Math.min(low, at);
      high = Math.max(high, at);
    }
    // A box that is seen across the far side of the turn is not one the shafts come near.
    if (high - low > 0.5) continue;
    const half = (to - from) / 2;
    clear = Math.min(clear, Math.max(low - half, -high - half));
  }
  return clear;
}

/** How much of the way from the pole at `turn` to the window's edge lies past the closed book,
    less what is wanted of it for a shaft to be seen there, px. */
function shows(turn: number, view: View) {
  const c = Math.cos(turn * TAU);
  const s = Math.sin(turn * TAU);
  const along = Math.max(Math.abs(c), 1e-6);
  const up = Math.max(Math.abs(s), 1e-6);
  const out = Math.min((c > 0 ? view.width - view.x : view.x) / along, (s > 0 ? view.height - view.y : view.y) / up);
  const book = Math.min((BOOK.half * view.scale) / along, (BOOK.tall * view.scale) / up);
  return out - book - SEEN * view.height;
}

/**
 * Lays the shafts of the `k`th moment as they stand when it begins: for each its angle about
 * the pole and half its width, both in turns, how strong it is, and a number of its own.
 * Returns how many.
 */
export function layShafts(into: Float32Array, k: number, view: View, keeps: readonly Box[], small: boolean) {
  const count = small ? 2 + Math.floor(own(k * 3) * 2) : 3 + Math.floor(own(k * 3) * 3);
  // On a phone the fan is closer: the window is narrow, and the book takes its sides.
  const span = small ? 0.04 + 0.03 * count : 0.07 + 0.038 * count;
  // No two of one width: each takes a rank of its own among them.
  const stride = count === 4 ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const at = k * 17 + i * 3;
    const rank = count === 2 ? i : (i * stride) % count;
    // Its place within the fan, until the fan has its own.
    into[i * 4] = (i / (count - 1) - 0.5) * span + (own(at + 40) - 0.5) * 0.03;
    into[i * 4 + 1] = 0.012 + (0.024 * rank) / (count - 1);
    into[i * 4 + 2] = 0.7 + 0.3 * own(at + 41);
    into[i * 4 + 3] = own(at + 42) * 97;
  }
  // Another place each time, of all round the eye where no text would stand in a shaft and
  // the book would not hide it.
  let free = 0;
  let best = 0;
  let clearest = -Infinity;
  for (let j = 0; j < PLACES; j++) {
    const place = j / PLACES;
    let clear = 1;
    for (let i = 0; i < count; i++) {
      const angle = place + into[i * 4];
      const reach = into[i * 4 + 1] * WIDENED;
      clear = Math.min(clear, clearway(angle - reach, angle + reach + SWEEP, view, keeps), shows(angle, view) / view.height);
    }
    if (clear > 0) clearPlaces[free++] = place;
    if (clear > clearest) {
      best = place;
      clearest = clear;
    }
  }
  if (free) best = clearPlaces[Math.floor(frac(k * 0.618 + own(k * 3 + 1) * 0.1) * free)];
  for (let i = 0; i < count; i++) into[i * 4] += best;
  return count;
}

/** The shafts `age` s into their moment, as strongly as `level` lets them: swept on. */
export function sweepShafts(into: Float32Array, laid: Float32Array, count: number, age: number, level: number) {
  into.fill(0, count * 4);
  for (let i = 0; i < count; i++) {
    into[i * 4] = laid[i * 4] + age / SHAFT_TURNS;
    into[i * 4 + 1] = laid[i * 4 + 1];
    into[i * 4 + 2] = laid[i * 4 + 2] * level;
    into[i * 4 + 3] = laid[i * 4 + 3];
  }
}

/* ——— Drops, motes, and glints ——— */

/** One of them: x, y, the way back to its tail, its width, how strong it is, its colour
    (0 the sun's own; above, a place in the rainbow), and its glint: 1 for one of the glitter
    after the shower, which has to show against the white; for a drop, how the sun sparks on
    it just now, 0 to 1. */
export const DROP = 8;
export const MOST_DROPS = 180;
const DROPS = { many: 120, few: 50 };
/** One drop in so many falls close by: broader, longer, and more strongly seen than the fine
    ones far off. */
const CLOSE = 6;
/** How high the sine of a close drop's turning has to stand for the sun to spark on it. */
const SPARKS = 0.93;
const GLINTS = { many: 46, few: 24 };
const MOTES = { many: 66, few: 34 };

/** A drop's way from far to near takes this long at its slowest and quickest, s. */
const FALL = { slow: 2.3, quick: 1.4 };
/** How near a drop ends, as a share of how far off it begins; on a phone, whose window it
    would leave at once, not so near. */
const NEAR = { many: 0.2, few: 0.45 };
/** How much of its way its streak shows: what it falls while the eye holds it. */
const HELD = 0.055;
/** Which way from that point a drop lies, of a number 0 to 1: mostly below it, since it falls.
    A phone is narrow and the book takes its sides: most there go down past the book, and some
    up over it. */
const wayOf = (at: number, small: boolean) =>
  !small ? TAU * (0.25 + (at - 0.5) * 0.78) : at < 0.7 ? TAU * (0.25 + (at - 0.35) * 0.45) : TAU * (0.75 + (at - 0.85) * 0.7);

/** How clear of the texts a point is: 0 in one, 1 well away. */
function clearOf(keeps: readonly Box[], x: number, y: number) {
  let clear = 1;
  for (let at = 0; at < keeps.length; at++) {
    const [left, top, right, bottom] = keeps[at];
    const away = Math.hypot(Math.max(left - x, x - right, 0), Math.max(top - y, y - bottom, 0));
    clear = Math.min(clear, smooth(4, 34, away));
  }
  return clear;
}

/** Where the drop now at `u` of its way stands: seen from below, what is far lies close about
    one point high in the eye, and comes apart and grows as it nears; its weight bows its way
    down. */
let atX = 0;
let atY = 0;
/** How far from that point the closed book still hides what goes `way`: 0 where the point
    stands clear of it. */
function hidden(way: number, view: View, eye: number) {
  const x = -eye * 0.12;
  const y = -eye * 0.8;
  const half = BOOK.half * view.scale;
  const tall = BOOK.tall * view.scale;
  if (Math.abs(x) >= half || Math.abs(y) >= tall) return 0;
  const c = Math.cos(way);
  const s = Math.sin(way);
  return Math.min((half - Math.sign(c) * x) / Math.max(Math.abs(c), 1e-6), (tall - Math.sign(s) * y) / Math.max(Math.abs(s), 1e-6));
}
function fall(u: number, way: number, far: number, view: View, eye: number, near: number) {
  const deep = 1 - (1 - near) * u;
  atX = view.x - eye * 0.12 + (Math.cos(way) * far) / deep;
  atY = view.y - eye * 0.8 + (Math.sin(way) * far) / deep + view.height * 0.16 * u * u;
}

const write = (
  into: Float32Array,
  n: number,
  x: number,
  y: number,
  tx: number,
  ty: number,
  width: number,
  alpha: number,
  tint: number,
  glint = 0,
) => {
  const at = n * DROP;
  into[at] = x;
  into[at + 1] = y;
  into[at + 2] = tx;
  into[at + 3] = ty;
  into[at + 4] = width;
  into[at + 5] = alpha;
  into[at + 6] = tint;
  into[at + 7] = glint;
};

/**
 * The sunshower of the `k`th moment, `age` s into it: its drops, and after the last the
 * glitter in the air, as strongly as `level` lets them. Returns how many were written; one
 * that is not to be seen is written too, at nothing, so that each keeps its place.
 */
export function placeShower(
  into: Float32Array,
  k: number,
  age: number,
  level: number,
  view: View,
  eye: number,
  keeps: readonly Box[],
  small: boolean,
) {
  const many = small ? DROPS.few : DROPS.many;
  const near = small ? NEAR.few : NEAR.many;
  let n = 0;
  // Thin at both ends: the drops come one by one, and leave so.
  const falling = level * smooth(0, 1.6, age) * (1 - smooth(3.6, 5.2, age));
  for (let i = 0; i < many; i++) {
    const at = (i * 11 + k * 131) | 0;
    const lasts = FALL.quick + (FALL.slow - FALL.quick) * own(at);
    const u = frac(own(at + 1) + age / lasts);
    const way = wayOf(own(at + 2), small);
    // No drop spends its life behind the book: each comes out from it while it is still near.
    const far = Math.max(eye * (0.14 + 0.72 * Math.sqrt(own(at + 3))), hidden(way, view, eye) * (0.75 + 0.3 * own(at + 3)));
    fall(u, way, far, view, eye, near);
    const x = atX;
    const y = atY;
    fall(u - HELD, way, far, view, eye, near);
    const back = Math.hypot(atX - x, atY - y) || 1;
    const close = i % CLOSE === 2;
    const length = Math.min(close ? 52 : 40, Math.max(6, back * (close ? 1.5 : 1)));
    const tx = ((atX - x) / back) * length;
    const ty = ((atY - y) / back) * length;
    // Each catches the sun in its own moment.
    const glint = 0.85 + 0.15 * Math.sin(age * (5 + 6 * own(at + 4)) + own(at + 5) * TAU) ** 2;
    const there = clamp((falling - own(at + 6) * 0.8) * 5);
    const turned = close ? Math.sin(age * (3.1 + 2 * own(at + 8)) + own(at + 9) * TAU) : 0;
    const spark = clamp((turned - SPARKS) / (1 - SPARKS));
    const alpha =
      (close ? 0.75 : 0.55) *
      there *
      glint *
      smooth(0, 0.14, u) *
      (1 - smooth(0.86, 1, u)) *
      clearOf(keeps, x, y) *
      clearOf(keeps, x + tx, y + ty) *
      clearOf(keeps, x + tx / 2, y + ty / 2);
    const width = close ? 2.1 + 0.9 * u : 1.05 + 0.55 * u;
    write(into, n++, x, y, tx, ty, width, alpha, i % 11 === 3 ? 0.15 + 0.85 * own(at + 7) : 0, spark);
  }
  const glints = small ? GLINTS.few : GLINTS.many;
  for (let i = 0; i < glints; i++) {
    const at = (i * 13 + k * 71 + 900) | 0;
    const when = 4.1 + 1.4 * own(at);
    const flash = level * clamp(1.4 * (1 - Math.abs(age - when) / 0.45));
    const way = wayOf(own(at + 1), small);
    // Out where the sky is blue enough to show them, and past the book.
    const far = Math.max(eye * (0.45 + 0.75 * own(at + 2)), hidden(way, view, eye) * (0.85 + 0.3 * own(at + 2)));
    fall(0.55 + 0.35 * own(at + 3), way, far, view, eye, near);
    write(into, n++, atX, atY, 0, 0, 3 + own(at + 4), 0.95 * flash * clearOf(keeps, atX, atY), i % 5 === 0 ? own(at + 5) : 0, 1);
  }
  return n;
}

/**
 * The fine motes in the shafts, drifting outward, toward the one who looks up: `shafts` as
 * `sweepShafts` left them.
 */
export function placeMotes(
  into: Float32Array,
  shafts: Float32Array,
  count: number,
  k: number,
  age: number,
  view: View,
  eye: number,
  keeps: readonly Box[],
  small: boolean,
) {
  const many = small ? MOTES.few : MOTES.many;
  const far = Math.hypot(Math.max(view.x, view.width - view.x), Math.max(view.y, view.height - view.y));
  for (let i = 0; i < many; i++) {
    const at = (i * 7 + k * 53 + 1500) | 0;
    const shaft = (i % count) * 4;
    const u = frac(own(at) + age * (0.035 + 0.035 * own(at + 1)));
    const away = eye * 0.62 + u * u * (far - eye * 0.62) + u * eye * 0.3;
    const sway = 0.25 * Math.sin(age * (0.6 + own(at + 2)) + own(at + 3) * TAU);
    const turn = shafts[shaft] + (own(at + 4) - 0.5 + sway * 0.2) * 2 * shafts[shaft + 1];
    const x = view.x + Math.cos(turn * TAU) * away;
    const y = view.y + Math.sin(turn * TAU) * away;
    const twinkle = 0.45 + 0.55 * Math.sin(age * (2 + 3 * own(at + 5)) + own(at + 6) * TAU) ** 2;
    const alpha = 0.8 * shafts[shaft + 2] * twinkle * smooth(0, 0.12, u) * (1 - smooth(0.8, 1, u)) * clearOf(keeps, x, y);
    write(into, i, x, y, 0, 0, 1.2 + 1.6 * u, alpha, 0);
  }
  return count ? many : 0;
}
