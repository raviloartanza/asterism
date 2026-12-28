/**
 * What the sky's controller keeps of the day's birds. Where each of them is, is worked out in
 * flock.ts, which only the canvas needs and which so stays out of the first load.
 */
import { MAX_PAGES } from "@/book/types";

export const MOST_BIRDS = MAX_PAGES;
/** A flight of strangers is gone after this long, s. */
export const STRANGERS_LAST = 9.5;

export type Flock = {
  /** The filled pages. */
  count: number;
  /** Birds from this one on fly out of the book, which closed at `since` s of the sky. */
  from: number;
  since: number;
  /** How far they have flown off as a new book is started, 0 to 1. */
  gone: number;
  /** How many there were before the count changed, at `changed` s of the sky, without any
      flying out of the book. */
  was: number;
  changed: number;
  /** How clear of the texts each bird was last seen, and when, s of the sky: one that a text
      hid comes back over a moment. */
  clear: Float32Array;
  looked: number;
};

export const aFlock = (): Flock => ({
  count: 0,
  from: MOST_BIRDS,
  since: -Infinity,
  gone: 0,
  was: 0,
  changed: -Infinity,
  clear: new Float32Array(MOST_BIRDS).fill(1),
  looked: -Infinity,
});
