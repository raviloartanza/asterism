/**
 * The moments of the day (DESIGN.md, Effects: Moments of the day): what comes by itself, one
 * after another, from one seeded list on the sky's own time. Which comes when is a function of
 * its place in the list alone, so that any moment of the sky can be drawn again
 * (docs/ARCHITECTURE.md, The living sky).
 */
import { STRANGERS_LAST } from "./flight.ts";
import { own, smooth } from "./sun.ts";

export const SHAFTS = 0;
export const SHOWER = 1;
export const STRANGERS = 2;
export const HALO = 3;

/** How long each lasts, s, and how long it takes to come and to go. */
export const MOMENT_LASTS = [10, 6, STRANGERS_LAST, 12] as const;
const COMES = [2.5, 1.5, 0.01, 3] as const;
const GOES = [3, 1.5, 0.01, 4] as const;

/** The first comes about this far into the sky's time, and one about every `every` s after it,
    out of its place by up to half of `sway` either way: farther apart on a touch screen. */
const BEAT = {
  fine: { every: 20, sway: 5 },
  touch: { every: 27.5, sway: 7.5 },
} as const;
const FIRST = 9;

/** The sky's time at which the `k`th moment comes, s. */
export function momentAt(k: number, touch: boolean) {
  const { every, sway } = touch ? BEAT.touch : BEAT.fine;
  return FIRST + every * k + (own(2000 + k) - 0.5) * sway;
}

/** Every order the four can come in. */
const ALL = [0, 1, 2, 3];
const ORDERS = ALL.flatMap((a) =>
  ALL.filter((b) => b !== a).flatMap((b) => ALL.filter((c) => c !== a && c !== b).map((c) => [a, b, c, 6 - a - b - c])),
);
const orderOf = (round: number) => ORDERS[Math.floor(own(3000 + round) * ORDERS.length)];

/** Which the `k`th moment is: all four in every round of four, in an order of the round's own,
    and never one twice in a row. */
export function momentKind(k: number): number {
  const round = Math.floor(k / 4);
  const order = orderOf(round);
  const at = k % 4;
  // Where a round would open with what closed the one before, its first two change places.
  if (at < 2 && round > 0 && order[0] === orderOf(round - 1)[3]) return order[1 - at];
  return order[at];
}

/** How strongly a moment of `kind` stands `age` s into it, 0 to 1: nothing of it is there, or
    gone, all at once. */
export function momentLevel(kind: number, age: number) {
  const lasts = MOMENT_LASTS[kind];
  if (age <= 0 || age >= lasts) return 0;
  return smooth(0, COMES[kind], age) * smooth(0, GOES[kind], lasts - age);
}
