/**
 * The Opening as numbers (DESIGN.md, Effects: Pop-up unfold + scroll scrub): which piece
 * moves in which stretch of the scroll, and how far it has got at any place in it. Plain
 * logic of the place alone, so that scrolling back folds the room as it unfolded.
 */
import type { Ease } from "./motion";

/** Where each of the five steps starts, and the end. */
export const STEPS = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;

/** The opening played through without a hand on it lasts this long, in milliseconds. */
export const NOMINAL = 6000;

export type Move = {
  from: number;
  to: number;
  /** "pop" rises past its place and settles; "open" only slows into it. */
  ease: "pop" | "open";
};

const pop = (from: number, lasts = 0.1): Move => ({ from, to: from + lasts, ease: "pop" });
const open = (from: number, lasts: number): Move => ({ from, to: from + lasts, ease: "open" });

export const MOVES = {
  // The folded sheet opens like a book and lies down.
  cover: open(0.012, 0.15),
  sheet: open(0.075, 0.13),
  // The floor flattens and the walls stand up.
  floorMid: open(0.155, 0.1),
  // The side panels turn over one after another, outward from the middle.
  floorLeft: open(0.215, 0.085),
  floorRight: open(0.225, 0.085),
  floorLeft1: open(0.255, 0.085),
  floorRight1: open(0.265, 0.085),
  floorLeft2: open(0.295, 0.085),
  floorRight2: open(0.305, 0.085),
  // The near panel comes last, over floor already laid.
  floorFront: open(0.36, 0.1),
  wallMid: pop(0.22),
  wallLeft: pop(0.24),
  wallRight: pop(0.25),
  // The window folds open, with the camera close to it.
  // What is outside comes up behind a wall that already stands.
  outside: pop(0.335),
  cloudNear: pop(0.365),
  cloudFar: pop(0.37),
  shutterLeft: pop(0.375, 0.1),
  shutterRight: pop(0.385, 0.1),
  // The camera draws back: the lamp comes down, and the plants rise.
  lamp: pop(0.48, 0.1),
  cactus: pop(0.48),
  rug: open(0.465, 0.11),
  pot: pop(0.475),
  frondsLeft: pop(0.48, 0.11),
  frondsRight: pop(0.49, 0.11),
  ladder: pop(0.495),
  // The shelf stands up out of its crease hard on their heels, so that the wall below the
  // window is never left bare as the camera comes down it, and the camera goes in to it.
  shelf: pop(0.5, 0.116),
  boardLow: pop(0.56),
  boardHigh: pop(0.57),
  boardTop: pop(0.58),
  pediment: pop(0.64),
} satisfies Record<string, Move>;

export type GroupName = keyof typeof MOVES;
export const GROUPS = Object.keys(MOVES) as GroupName[];

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A move is over a hair before its sum says so, so that the ends are exact. */
const over = (p: number, move: Move) => p >= move.to - 1e-9;

/** 0 folded, 1 in place; a popping piece passes 1 on its way. */
export function unfolded(name: GroupName, p: number, popEase: Ease, openEase: Ease): number {
  const move: Move = MOVES[name];
  if (p <= move.from) return 0;
  if (over(p, move)) return 1;
  return (move.ease === "pop" ? popEase : openEase)((p - move.from) / (move.to - move.from));
}

/** Whether a piece has begun to show at all. */
export const isUp = (name: GroupName, p: number) => p > MOVES[name].from;

/**
 * The camera's way, leg by leg, each 0 to 1: from the sheet back to see the floor open, close
 * to the window while that opens, back again as the furniture arrives, and in to the shelf.
 */
export type Travel = { away: number; atWindow: number; back: number; toShelf: number };

const leg = (p: number, from: number, to: number) => smooth(clamp01((p - from) / (to - from)));

export function travel(p: number, out: Travel = { away: 0, atWindow: 0, back: 0, toShelf: 0 }): Travel {
  out.away = leg(p, 0.02, 0.3);
  out.atWindow = leg(p, 0.14, 0.38);
  out.back = leg(p, 0.45, 0.63);
  out.toShelf = leg(p, 0.5, 0.86);
  return out;
}
