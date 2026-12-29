/**
 * The birds of the day's sky (DESIGN.md, Effects: Birds): now and then strangers fly one lap
 * through. Where each is, is a function of the flight's age; it is written into an array that
 * the canvas draws, eight numbers to a bird: x, y (CSS px), heading, size (px across), wing
 * pose (0 gliding), how strongly it is seen, and two left over.
 */
import { chance } from "./chance.ts";
import { STRANGERS_LAST } from "./flight.ts";
import type { Stirred } from "./hand";
import type { Box } from "./time";

export { STRANGERS_LAST } from "./flight.ts";
/** No more birds than this fly at once. */
export const MOST_BIRDS = 9;

export const BIRD = 8;
/** The wing poses of one beat (sprites.ts), besides the glide. */
export const BEATS = 7;

/** Where the chart lies on a window: the pole, px for one of its units, and the window. */
export type View = { x: number; y: number; scale: number; width: number; height: number };

const TAU = 2 * Math.PI;
/** One that a text hid comes back over this long, s. */
const RETURNS = 0.8;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** 0 under a text, 1 well clear of it. */
function clearOf(keeps: readonly Box[], x: number, y: number) {
  let clear = 1;
  for (let at = 0; at < keeps.length; at++) {
    const [left, top, right, bottom] = keeps[at];
    const dx = Math.max(left - x, x - right, 0);
    const dy = Math.max(top - y, y - bottom, 0);
    clear = Math.min(clear, smooth(clamp((Math.hypot(dx, dy) - 6) / 40)));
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

/** A bird on a phone is a little smaller. */
const sizeFor = (share: number, scale: number) => Math.max(8, (8.5 + 11.5 * share) * (scale < 0.45 ? 0.85 : 1));

/** A flight's own numbers, made when it first comes and kept, so that a frame makes nothing;
    and how clear of the texts each of its birds was last seen, and when. */
const flight = { seed: -1, count: 0, away: 0, from: 0, own: new Float32Array(9 * 4), clear: new Float32Array(9), looked: 0 };

function flightOf(seed: number) {
  if (flight.seed === seed) return flight;
  const next = chance(5003 + seed * 977);
  flight.seed = seed;
  flight.count = 5 + Math.floor(next() * 5);
  flight.away = 640 + 240 * next();
  flight.from = next() * TAU;
  flight.clear.fill(1);
  flight.looked = 0;
  for (let at = 0; at < flight.count * 4; at++) flight.own[at] = next();
  return flight;
}

/** A flight takes this long from beyond the window's edge to its lap, and as long back, s. */
const ENTERS = 2.4;
/** This far beyond the edge nothing of a bird of the flight is seen, px. */
const BEYOND = 80;

/** Where a bird of the flight is, written over for each. */
const spot = { x: 0, y: 0 };

/** From the pole along `angle` to beyond the window's edge, px: round its corners, so that
    a way that follows it has none. */
function beyond(view: View, angle: number) {
  const x = Math.cos(angle) / ((Math.cos(angle) > 0 ? view.width - view.x : view.x) + BEYOND);
  const y = Math.sin(angle) / ((Math.sin(angle) > 0 ? view.height - view.y : view.y) + BEYOND);
  // The fourth root of two further out than the rounded shape, it holds the whole window.
  return 1.19 * (x * x * x * x + y * y * y * y) ** -0.25;
}

/** Where the bird `index` of the flight is at `age`: beyond the edge as it begins and ends. */
function fly(index: number, age: number, view: View) {
  const { away, from, own } = flight;
  const a = own[index * 4];
  const b = own[index * 4 + 1];
  const c = own[index * 4 + 2];
  // They come in where the window is narrowest, so that the way in is short.
  const start = view.width > view.height ? (from < Math.PI ? -1 : 1) * (Math.PI / 2) : from < Math.PI ? 0 : Math.PI;
  const angle = start + (from % 0.6) - 0.3 + (TAU * age) / 9 - index * 0.045 - a * 0.07;
  const lap = (away + ((index % 2) * 2 - 1) * Math.ceil(index / 2) * 11 + (b - 0.5) * 34) * view.scale;
  const within = smooth(clamp(age / ENTERS)) * smooth(clamp((STRANGERS_LAST - age) / ENTERS));
  // How much further out the edge is than the lap, and never less than nothing.
  const gap = beyond(view, angle) - lap;
  const more = (gap + Math.hypot(gap, 60)) / 2;
  const r = lap + more * (1 - within) + 5 * view.scale * Math.sin(age * 2 + c * TAU);
  spot.x = view.x + r * Math.cos(angle);
  spot.y = view.y + r * Math.sin(angle);
}

/** The strangers of the flight `seed`, `age` s after it came; none before or after. */
export function placeStrangers(
  into: Float32Array,
  age: number,
  seed: number,
  view: View,
  keeps: readonly Box[],
  hand: Stirred,
) {
  if (age < 0 || age > STRANGERS_LAST) return 0;
  const { count, own } = flightOf(seed);
  const passed = age - flight.looked;
  flight.looked = age;
  for (let index = 0; index < count; index++) {
    const c = own[index * 4 + 2];
    const d = own[index * 4 + 3];
    fly(index, age + 0.02, view);
    const aheadX = spot.x;
    const aheadY = spot.y;
    fly(index, age, view);
    let { x, y } = spot;
    let heading = Math.atan2(aheadY - y, aheadX - x);
    let pose = beat(age, 1.5 + c, d, 0.45);
    const { hard, x: awayX, y: awayY } = shies(hand, x, y);
    if (hard > 0) {
      x += awayX * SHIES * hard;
      y += awayY * SHIES * hard;
      heading = banked(heading, Math.atan2(awayY, awayX), hard);
      pose = beat(age, 0.45, d, 1);
    }
    const at = index * BIRD;
    into[at] = x;
    into[at + 1] = y;
    into[at + 2] = heading;
    into[at + 3] = sizeFor(0.15 + 0.5 * d, view.scale);
    into[at + 4] = pose;
    flight.clear[index] = returned(flight.clear[index], clearOf(keeps, x, y), passed);
    into[at + 5] = 0.85 * flight.clear[index];
  }
  return count;
}
