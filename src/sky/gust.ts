/**
 * The breath of wind a click sends over the day's sky (DESIGN.md, Effects: Gust): the clouds
 * open at that place and close again. This keeps where and when; the canvas draws it.
 */
import { chance } from "./chance.ts";

/** At most so many at once; a further one sends the oldest away, quickly but not at once, for
    which there is a place more. */
const AT_ONCE = 3;
export const GUSTS = AT_ONCE + 1;
/** A gust sent away is gone this long after, ms. */
const HURRIED = 400;

/** How broad a click's gust is, px; a tap's is narrower. */
const ACROSS = 240;
/** It opens in this long and closes over this long, s. */
const OPENS = 0.5;
const CLOSES = 1.6;

type Gust = { x: number; y: number; at: number; life: number; across: number; cut: number };

export type Gusts = {
  list: Gust[];
  /** How many were ever blown: each has its own length. */
  blown: number;
};

export const aGusts = (): Gusts => ({
  list: Array.from({ length: GUSTS }, () => ({ x: 0, y: 0, at: -Infinity, life: 4, across: ACROSS, cut: Infinity })),
  blown: 0,
});

const runs = (one: Gust, now: number) => now - one.at < one.life * 1000 && now - one.cut < HURRIED;

/** `across`: how broad it opens, px. */
export function blow(gusts: Gusts, x: number, y: number, now: number, across = ACROSS) {
  const open = gusts.list.filter((one) => runs(one, now) && one.cut === Infinity);
  if (open.length >= AT_ONCE) open.reduce((a, b) => (b.at < a.at ? b : a)).cut = now;
  // A free place; else that of the one longest on its way out.
  const one = gusts.list.find((each) => !runs(each, now)) ?? gusts.list.reduce((a, b) => (b.cut < a.cut ? b : a));
  one.x = x;
  one.y = y;
  one.at = now;
  one.across = across;
  one.cut = Infinity;
  // Closed after 4 to 5 s.
  one.life = 4 + chance(311 + gusts.blown++)();
}

/** Writes each gust into `into` at `now` (ms): x, y, its age in s (below 0, none), and how
    long it lasts; its breadth into `across`; and into `ebb` how much of it is left, 1 unless it
    was sent away. True while any runs. */
export function readGusts(gusts: Gusts, now: number, into: Float32Array, across?: Float32Array, ebb?: Float32Array) {
  let running = false;
  for (let at = 0; at < GUSTS; at++) {
    const { x, y, at: from, life, cut } = gusts.list[at];
    if (across) across[at] = gusts.list[at].across;
    if (ebb) ebb[at] = 1 - smooth((now - cut) / HURRIED);
    const age = (now - from) / 1000;
    const on = age >= 0 && runs(gusts.list[at], now);
    into[at * 4] = x;
    into[at * 4 + 1] = y;
    into[at * 4 + 2] = on ? age : -1;
    into[at * 4 + 3] = life;
    running ||= on;
  }
  return running;
}

const smooth = (t: number) => {
  const at = Math.min(1, Math.max(0, t));
  return at * at * (3 - 2 * at);
};

/** How far open a gust is at `age` s of its `life`, 0 to 1. The shader reckons the same. */
export const gustShape = (age: number, life: number) => smooth(age / OPENS) * (1 - smooth((age - (life - CLOSES)) / CLOSES));
