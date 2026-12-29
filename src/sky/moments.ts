/**
 * The moments of the day (DESIGN.md, Effects: Rays from behind a cloud, Birds): what comes by
 * itself now and then, each kind from a seeded list of its own on the sky's time. When each
 * comes, and what it is, is a function of its place in the list alone, so that any moment of
 * the sky can be drawn again (docs/ARCHITECTURE.md, The living sky).
 */
import { own, smooth } from "./sun.ts";

/** The first comes about this far into the sky's time, and one about every `every` s after it,
    out of its place by up to half of `sway` either way: so two are `every` apart, give or take
    less than `sway`. */
type Beat = { first: number; every: number; sway: number; from: number };
const RAYS: Beat = { first: 9, every: 16, sway: 4, from: 2000 };
const BIRDS: Beat = { first: 5, every: 18.5, sway: 6.4, from: 3000 };
const at = ({ first, every, sway, from }: Beat, k: number) => first + every * k + (own(from + k) - 0.5) * sway;

/** The sky's time at which the rays break out for the `k`th time, s. */
export const raysAt = (k: number) => at(RAYS, k);
/** How long after the `k`th a second burst follows it, from a cloud on the other side of the
    book, s; 0 where none does. One in each three has one, at no fixed place among the three. */
export const pairAfter = (k: number) =>
  k % 3 === Math.floor(own(7000 + Math.floor(k / 3)) * 3) ? 1 + 2.9 * own(7100 + k) : 0;
/** The second burst of a pair stands this much farther along the list, so that it has a cloud
    and a fan of its own. */
export const SECOND = 1000;
/** And at which the `k`th group of birds sets out. */
export const birdsAt = (k: number) => at(BIRDS, k);

/** Seconds from the `k`th group behind the open book to the next: about half a minute. */
export const openGap = (k: number) => 27 + 6 * own(1000 + k);

/** How long a burst of rays lasts, s; it takes 2 s to come and 3 to go. */
export const RAYS_LAST = 9;
/** Where no cloud will do when a burst is due, as on a narrow window, the rings turn on for a
    little until one does: at most this long, s. */
export const RAYS_WAIT = 10;

/** How strongly the rays stand `age` s into it, 0 to 1: nothing of them is there, or gone, all
    at once. */
export const raysLevel = (age: number) =>
  age <= 0 || age >= RAYS_LAST ? 0 : smooth(0, 2, age) * smooth(0, 3, RAYS_LAST - age);

/** One group in each three is a flock: the second or the third of them, so that a flock comes
    about once a minute, at no fixed beat, and never two in a row. */
const isFlock = (k: number) => k % 3 === 1 + Math.floor(own(4000 + Math.floor(k / 3)) * 2);

/** What the `k`th group of birds is: how many, whether a flock, and how long it is in sight, s.
    `small`, on a phone, a flock is a smaller one. */
export function groupOf(k: number, small: boolean) {
  const flock = isFlock(k);
  const share = own(5000 + k);
  const count = flock ? (small ? 8 + Math.floor(share * 5) : 12 + Math.floor(share * 9)) : 1 + Math.floor(share * 3);
  return { count, flock, lasts: 8 + 6 * own(6000 + k) };
}
