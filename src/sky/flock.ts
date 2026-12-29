/**
 * The birds of the day's sky (DESIGN.md, Effects: Birds): a group comes out of one heaped
 * cloud, rides the stream clockwise, and goes into another; one, two, or three of them, now and
 * then a whole flock that swells, thins, and turns as one. Its way is laid once, as it sets
 * out; where each bird is then is a function of its age alone, written into an array that the
 * canvas draws, eight numbers to a bird: x, y (CSS px), heading, size (px across), wing pose
 * (0 gliding), how strongly it is seen, how much a cloud there hides it, and one left over.
 */
import { chance } from "./chance.ts";
import type { Stirred } from "./hand";
import { aSpot, heapsOf, spotOf, type Stands } from "./heaps.ts";
import type { Box } from "./time";
import { BOOK, DRIFT, periodOf, RINGS } from "./whirl.ts";

/** No more birds than this fly at once: two flocks. */
export const MOST_BIRDS = 40;
/** As many as a flock has at most. */
const FLOCK = 20;

export const BIRD = 8;
/** The wing poses of one beat (sprites.ts), besides the glide. */
export const BEATS = 7;

/** Where the chart lies on a window: the pole, px for one of its units, and the window. */
export type View = { x: number; y: number; scale: number; width: number; height: number };

const TAU = 2 * Math.PI;
/** One that a text hid comes back over this long, s. */
const RETURNS = 0.8;
/** What is kept of each bird: where in the group it flies, how far behind, and numbers of its
    own. */
const OWN = 6;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (from: number, to: number, at: number) => {
  const t = clamp((at - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** 0 under a text, 1 well clear of it. */
function clearOf(keeps: readonly Box[], x: number, y: number) {
  let clear = 1;
  for (let at = 0; at < keeps.length; at++) {
    const [left, top, right, bottom] = keeps[at];
    clear = Math.min(clear, smooth(6, 46, Math.hypot(Math.max(left - x, x - right, 0), Math.max(top - y, y - bottom, 0))));
  }
  return clear;
}

/** How much of a bird is seen for the texts: hidden at once, back over a moment. */
const returned = (was: number, clear: number, since: number) => Math.min(clear, was + Math.max(0, since) / RETURNS);

/** The wing pose at `time` for a bird that beats its wings `share` of each `every` s. */
function beat(time: number, every: number, at: number, share: number) {
  const phase = (time / every + at) % 1;
  return phase < share ? 1 + (Math.floor((phase / share) * 2.5 * BEATS) % BEATS) : 0;
}

/** How far a bird turns away from the hand, px. */
const SHIES = 60;

/** How hard the hand bears on what flies at `x`, `y`, 0 to 1, and which way is away from it. */
const shy = { hard: 0, x: 0, y: 0 };

function shies(hand: Stirred, x: number, y: number) {
  shy.hard = shy.x = shy.y = 0;
  for (let place = 0; place < hand.glow.length; place++) {
    const light = hand.glow[place];
    if (light <= 0) continue;
    const dx = x - hand.wake[place * 4];
    const dy = y - hand.wake[place * 4 + 1];
    const d = Math.hypot(dx, dy);
    if (d >= hand.reach || d === 0) continue;
    const hard = (1 - d / hand.reach) * Math.min(1, light * 1.4);
    // The strongest of the places says which way, so that a trail of them does not add up.
    if (hard <= shy.hard) continue;
    shy.hard = hard;
    shy.x = dx / d;
    shy.y = dy / d;
  }
  return shy;
}

/** The heading `share` of the way round from `from` to `to`, the short way. */
const banked = (from: number, to: number, share: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/** A group's way: round the pole, its angle in radians from where it sets out, `turn` farther
    clockwise by its end, and its distance as ln(distance / eye). */
export type Path = {
  /** Which group in the list; below 0, none. */
  k: number;
  at: number;
  turn: number;
  from: number;
  to: number;
  bow: number;
  lasts: number;
  count: number;
  flock: boolean;
  /** How far apart its birds fly, px, and how large they are. */
  apart: number;
  size: number;
  /** The group's own numbers, and each bird's, so that a frame makes nothing; how clear of the
      texts each was last seen, and when. */
  own: Float32Array;
  laid: Float32Array;
  clear: Float32Array;
  looked: number;
};

export const aPath = (): Path => ({
  k: -1,
  at: 0,
  turn: 0,
  from: 0,
  to: 0,
  bow: 0,
  lasts: 0,
  count: 0,
  flock: false,
  apart: 0,
  size: 0,
  own: new Float32Array(4),
  laid: new Float32Array(FLOCK * OWN),
  clear: new Float32Array(FLOCK),
  looked: 0,
});

/** The rings whose clouds a group goes from and to: all but the smallest, by the eye. */
const RIDDEN = [0, 1, 2];
const at = aSpot();
const later: Stands = { turn: 0, drawn: 0, asideX: 0, asideY: 0, carried: 0 };

/** A cloud that will do, as likely as each other: where it stands, as angle and distance. */
const found = { at: 0, v: 0 };

/**
 * Picks one of the heaped clouds that stand in the window `after` s from now, clear of the book
 * and the texts, and, where `ahead` is given, so far clockwise of that angle and not much
 * nearer or farther than `beside`. False where none does.
 */
function cloud(
  next: () => number,
  stands: readonly Stands[],
  view: View,
  eye: number,
  keeps: readonly Box[],
  after: number,
  ahead: number | null,
  beside = 0,
) {
  let passing = 0;
  const reach = Math.log(Math.hypot(view.width, view.height) / eye);
  for (const ring of RIDDEN) {
    const { sheet, band, turn } = RINGS[ring];
    const period = periodOf(sheet);
    const stood = stands[ring];
    later.turn = stood.turn + after / turn;
    later.drawn = stood.drawn + (DRIFT * after) / period;
    later.asideX = stood.asideX;
    later.asideY = stood.asideY;
    later.carried = stood.carried;
    const whole = (band[0] + band[1]) / 2;
    const until = Math.min((band[2] + band[3]) / 2, reach);
    for (const heap of heapsOf(sheet)) {
      for (let n = Math.ceil(whole / period + later.drawn - heap.t); (heap.t + n - later.drawn) * period <= until; n++) {
        spotOf(at, sheet, heap, n, later, view.x, view.y, eye);
        const { x, y } = at;
        if (x < view.width * 0.02 || x > view.width * 0.98 || y < view.height * 0.04 || y > view.height * 0.96) continue;
        if (Math.abs(x - view.x) < BOOK.half * view.scale + 8 && Math.abs(y - view.y) < BOOK.tall * view.scale + 8) continue;
        if (!keeps.every(([l, t, r, b]) => Math.hypot(Math.max(l - x, x - r, 0), Math.max(t - y, y - b, 0)) > 46)) continue;
        const angle = Math.atan2(y - view.y, x - view.x);
        const v = Math.log(Math.hypot(x - view.x, y - view.y) / eye);
        if (ahead !== null) {
          const round = (((angle - ahead) % TAU) + TAU) % TAU;
          if (round < 0.7 || round > 2.7 || Math.abs(v - beside) > 0.6) continue;
        }
        if (next() * ++passing >= 1) continue;
        found.at = angle;
        found.v = v;
      }
    }
  }
  return passing > 0;
}

/** How much of a way is looked at, and how much of it must be in sight. */
const LOOKS = 19;
const SIGHT = 17;

/** At how many of `LOOKS` places along its way a group's middle is in the window and not behind
    the book. */
function inSight(path: Path, view: View, eye: number) {
  let seen = 0;
  for (let step = 1; step <= LOOKS; step++) {
    const s = step / (LOOKS + 1);
    const angle = path.at + path.turn * s;
    const r = eye * Math.exp(path.from + (path.to - path.from) * s + path.bow * Math.sin(Math.PI * s));
    const x = view.x + r * Math.cos(angle);
    const y = view.y + r * Math.sin(angle);
    // The birds stray from the group's way, so it keeps a little clear of both edges.
    if (x < 14 || x > view.width - 14 || y < 14 || y > view.height - 14) continue;
    if (Math.abs(x - view.x) < BOOK.half * view.scale + 14 && Math.abs(y - view.y) < BOOK.tall * view.scale + 14) continue;
    seen++;
  }
  return seen;
}

/** The best way yet, while one is looked for. */
const best = { at: 0, turn: 0, from: 0, to: 0, score: 0 };

/** Keeps the way `into` now has, if it is better than the best: more of it in sight, and, of
    two much alike, the one that sets out from a cloud. */
function weigh(into: Path, view: View, eye: number, clouded: boolean) {
  const seen = inSight(into, view, eye);
  const score = seen + (clouded ? 0.5 : 0);
  if (score > best.score) {
    best.score = score;
    best.at = into.at;
    best.turn = into.turn;
    best.from = into.from;
    best.to = into.to;
  }
  return seen >= SIGHT;
}

/**
 * A way from one cloud to another that will stand ahead of it when it arrives, nearly all of it
 * in sight. Where the window allows none, as beside the book on a narrow one, the best of those
 * tried, or a shorter way over the open sky.
 */
function seek(into: Path, next: () => number, stands: readonly Stands[], view: View, eye: number, keeps: readonly Box[]) {
  best.score = -1;
  for (let go = 0; go < 8; go++) {
    if (!cloud(next, stands, view, eye, keeps, 0, null)) break;
    into.at = found.at;
    into.from = found.v;
    if (cloud(next, stands, view, eye, keeps, into.lasts, found.at, found.v)) {
      into.turn = (((found.at - into.at) % TAU) + TAU) % TAU;
      into.to = found.v;
      if (weigh(into, view, eye, true)) return;
    }
    // From that cloud, a way of its own.
    for (let other = 0; other < 6; other++) {
      into.turn = 0.7 + 1.4 * next();
      into.to = into.from + (next() - 0.5) * 0.6;
      if (weigh(into, view, eye, true)) return;
    }
  }
  for (let go = 0; go < 240; go++) {
    into.at = next() * TAU;
    into.from = -0.4 + next();
    into.turn = 0.65 + 0.9 * next();
    into.to = into.from + (next() - 0.5) * 0.6;
    if (weigh(into, view, eye, false)) return;
  }
  into.at = best.at;
  into.turn = best.turn;
  into.from = best.from;
  into.to = best.to;
}

/**
 * Lays the way of the `k`th group, the rings standing as `stands` says now. With `burst`, as
 * the great wave breaks them out: from the clouds by the eye outward.
 */
export function layPath(
  into: Path,
  k: number,
  group: { count: number; flock: boolean; lasts: number },
  stands: readonly Stands[],
  view: View,
  eye: number,
  keeps: readonly Box[],
  small: boolean,
  burst = false,
) {
  const next = chance(5003 + k * 977);
  into.k = k;
  into.count = group.count;
  into.flock = group.flock;
  into.lasts = group.lasts;
  into.looked = 0;
  into.clear.fill(1);
  into.bow = (next() - 0.5) * 0.3;
  if (burst) {
    into.from = 0.05;
    into.turn = 1.1 + 0.4 * next();
    into.to = 0.95 + 0.2 * next();
    into.lasts = 7;
    // Out by whichever side of the book it is seen best.
    best.score = -1;
    for (let go = 0; go < 24; go++) {
      into.at = next() * TAU;
      if (weigh(into, view, eye, false)) break;
    }
    into.at = best.at;
  } else {
    seek(into, next, stands, view, eye, keeps);
  }
  // Near ones are large and far apart; far ones small and close.
  const near = next();
  const scale = small ? 0.75 : 1;
  into.apart = (into.flock ? 54 + 26 * near : 26 + 16 * near) * scale;
  into.size = (into.flock ? 12.6 + 3.6 * near : 15 + 5 * near) * (small ? 0.85 : 1);
  for (let i = 0; i < 4; i++) into.own[i] = next() * TAU;
  for (let i = 0; i < into.count; i++) {
    // A loose shape, longer along the way than across; one, two, or three stand well apart.
    const round = into.flock ? next() * TAU : (i * TAU) / 3 + next() * 0.7;
    const out = into.flock ? Math.sqrt(next()) * 1.35 : 0.65 + 0.45 * next();
    into.laid.set(
      [Math.cos(round) * out * 1.2, Math.sin(round) * out * 0.85, next() * (into.flock ? 1.1 : 0.4), next() * TAU, next(), next()],
      i * OWN,
    );
  }
  return into;
}

/** Where a bird is, written over for each. */
const spot = { x: 0, y: 0 };

/** Where the bird `i` of a group is `age` s after the group set out. */
function place(path: Path, i: number, age: number, view: View, eye: number) {
  const from = i * OWN;
  const { laid, own, turn, lasts, apart } = path;
  const s = clamp((age - laid[from + 2]) / lasts);
  const angle = path.at + turn * s;
  const r = eye * Math.exp(path.from + (path.to - path.from) * s + path.bow * Math.sin(Math.PI * s));
  // The group swells and thins, and turns about itself, all of it together.
  const roll = 0.5 * Math.sin(age * 0.42 + own[0]);
  const along = laid[from] * (1 + 0.34 * Math.sin(age * 0.8 + own[1]));
  const across = laid[from + 1] * (1 + 0.3 * Math.sin(age * 0.65 + own[2]));
  const way = angle + Math.PI / 2 + roll;
  const wobble = 3.5 * Math.sin(age * 2.1 + laid[from + 3]);
  spot.x = view.x + r * Math.cos(angle) + (along * Math.cos(way) - across * Math.sin(way)) * apart + wobble;
  spot.y = view.y + r * Math.sin(angle) + (along * Math.sin(way) + across * Math.cos(way)) * apart - wobble;
}

/** The birds of a group, `age` s after it set out, written from the bird `first` of `into` on
    and seen as strongly as `strength` says; returns how many. */
export function placeBirds(
  into: Float32Array,
  first: number,
  path: Path,
  age: number,
  strength: number,
  view: View,
  eye: number,
  keeps: readonly Box[],
  hand: Stirred,
) {
  const { count, laid, lasts } = path;
  const passed = age - path.looked;
  path.looked = age;
  for (let i = 0; i < count; i++) {
    const from = i * OWN;
    const s = (age - laid[from + 2]) / lasts;
    place(path, i, age + 0.02, view, eye);
    const aheadX = spot.x;
    const aheadY = spot.y;
    place(path, i, age, view, eye);
    let { x, y } = spot;
    let heading = Math.atan2(aheadY - y, aheadX - x);
    // Wings mostly still, a few beats now and then.
    let pose = beat(age, 2.3 + laid[from + 4] * 1.8, laid[from + 5], 0.26);
    const { hard, x: awayX, y: awayY } = shies(hand, x, y);
    if (hard > 0) {
      x += awayX * SHIES * hard;
      y += awayY * SHIES * hard;
      heading = banked(heading, Math.atan2(awayY, awayX), hard);
      pose = beat(age, 0.45, laid[from + 5], 1);
    }
    path.clear[i] = returned(path.clear[i], clearOf(keeps, x, y), passed);
    const there = smooth(0, 0.05, s) * smooth(0, 0.05, 1 - s);
    const o = (first + i) * BIRD;
    into[o] = x;
    into[o + 1] = y;
    into[o + 2] = heading;
    into[o + 3] = Math.min(20, Math.max(8, path.size * (0.88 + 0.24 * laid[from + 4])));
    into[o + 4] = pose;
    into[o + 5] = 0.95 * path.clear[i] * there * strength;
    into[o + 6] = Math.max(1 - smooth(0.04, 0.26, s), smooth(0.74, 0.96, s));
    into[o + 7] = 0;
  }
  return count;
}
