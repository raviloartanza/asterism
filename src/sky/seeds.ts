/**
 * The dandelion seeds that float past near the visitor (DESIGN.md, Effects: Dandelion seeds).
 * Where each is, is a function of the sky's time, of the places the pointer has passed, which
 * blow it aside, and of the gusts, each of which sends a few more up from where it was blown.
 * Eight numbers to a seed: x, y (CSS px), turn, size, which of the drawn ones, how soft, how
 * strongly it is seen, and one left over.
 */
import { chance } from "./chance.ts";
import type { View } from "./flock";
import { GUSTS } from "./gust";
import type { Stirred } from "./hand";

export const SEED = 8;
/** How many different ones are drawn (sprites.ts). */
export const SEED_KINDS = 4;
/** The most a click sends up. */
const BURST = 10;
export const MOST_SEEDS = 20 + GUSTS * BURST;

export const seedsFor = (touch: boolean) => (touch ? 10 : 20);

/** A pointer within this blows them aside, px; and how far at the most. */
const REACH = 160;
const ASIDE = 90;
const TAU = 2 * Math.PI;

const OWN = Array.from({ length: 20 }, (_, at) => {
  const next = chance(7411 + at * 613);
  return Array.from({ length: 9 }, next);
});
const SENT = Array.from({ length: BURST }, (_, at) => {
  const next = chance(8819 + at * 271);
  return Array.from({ length: 5 }, next);
});

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Writes the seed `index` of those that are drawn. */
function put(into: Float32Array, index: number, x: number, y: number, turn: number, size: number, kind: number, soft: number, seen: number) {
  const at = index * SEED;
  into[at] = x;
  into[at + 1] = y;
  into[at + 2] = turn;
  into[at + 3] = size;
  into[at + 4] = kind;
  into[at + 5] = soft;
  into[at + 6] = seen;
}

/** `count` seeds of the sky, then those the gusts have sent up. A part of one in `count` shows
    the last as faintly, so that they can thin out. `gusts` and `ebb` are as gust.ts reads
    them. Gives how many were written. */
export function placeSeeds(
  into: Float32Array,
  time: number,
  view: View,
  count: number,
  hand: Stirred,
  gusts: Float32Array,
  ebb?: Float32Array,
) {
  let written = 0;

  for (let index = 0; index < count; index++) {
    const own = OWN[index % OWN.length];
    // Spread from near the book to past the window's edge, round an oval as the window is.
    const out = 0.34 + 0.76 * ((index * 0.618034 + own[0] * 0.3) % 1);
    const angle = own[1] * TAU + (TAU * time) / (80 + 100 * own[2]);
    let x = view.x + (Math.cos(angle) * out * view.width) / 2 + 7 * Math.sin(time * 0.24 + own[3] * TAU);
    let y = view.y + (Math.sin(angle) * out * view.height) / 2 + 7 * Math.cos(time * 0.19 + own[4] * TAU);
    const size = 14 + 46 * own[5] ** 2.4;

    let ax = 0;
    let ay = 0;
    for (let place = 0; place < hand.glow.length; place++) {
      const light = hand.glow[place];
      if (light <= 0) continue;
      const dx = x - hand.wake[place * 4];
      const dy = y - hand.wake[place * 4 + 1];
      const d = Math.hypot(dx, dy);
      if (d >= REACH || d === 0) continue;
      const push = (1 - d / REACH) ** 2 * ASIDE * Math.min(1, light * 1.4);
      // The strongest of the places says how far, so that a trail of them does not add up.
      if (push <= Math.hypot(ax, ay)) continue;
      ax = (dx / d) * push;
      ay = (dy / d) * push;
    }
    x += ax;
    y += ay;

    const turn = own[6] * TAU + time * (own[7] - 0.5) * 0.3 + 0.25 * Math.sin(time * 0.6 + own[8] * TAU) + (ax - ay) * 0.012;
    put(into, written++, x, y, turn, size, Math.floor(own[8] * SEED_KINDS), clamp((size - 30) / 20), 0.95 * Math.min(1, count - index));
  }

  for (let gust = 0; gust < GUSTS; gust++) {
    const age = gusts[gust * 4 + 2];
    if (age < 0) continue;
    const bx = gusts[gust * 4];
    const by = gusts[gust * 4 + 1];
    const life = gusts[gust * 4 + 3];
    const many = 6 + (Math.abs(Math.round(bx * 7 + by * 13)) % 5);
    const seen = smooth(clamp(age / 0.25)) * (1 - smooth(clamp((age - 2.6) / (life - 2.6)))) * (ebb ? ebb[gust] : 1);
    for (let index = 0; index < many; index++) {
      const own = SENT[index];
      const way = (index / many + own[0] * 0.12) * TAU;
      // Flung out, and soon only drifting.
      const gone = ((110 + 90 * own[1]) * (1 - Math.exp(-0.9 * age))) / 0.9;
      const round = Math.atan2(by - view.y, bx - view.x) + Math.PI / 2;
      put(
        into,
        written++,
        bx + Math.cos(way) * gone + Math.cos(round) * age * 9,
        by + Math.sin(way) * gone + Math.sin(round) * age * 9 - age * age,
        own[2] * TAU + age * (own[3] - 0.5) * 2.4,
        13 + 17 * own[4],
        (index + gust) % SEED_KINDS,
        0,
        seen,
      );
    }
  }
  return written;
}
