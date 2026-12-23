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
  wallLeft: pop(0.27),
  wallRight: pop(0.28),
  // The window folds open.
  outside: pop(0.36),
  cloudNear: pop(0.42),
  cloudFar: pop(0.43),
  shutterLeft: pop(0.44, 0.11),
  shutterRight: pop(0.45, 0.11),
  lamp: pop(0.5, 0.11),
  // The plants rise.
  rug: open(0.58, 0.11),
  pot: pop(0.62),
  frondsLeft: pop(0.64, 0.11),
  frondsRight: pop(0.65, 0.11),
  cactus: pop(0.66),
  ladder: pop(0.69),
  // The shelf stands up out of its crease.
  shelf: pop(0.76, 0.11),
  boardLow: pop(0.8),
  boardHigh: pop(0.81),
  boardTop: pop(0.82),
  pediment: pop(0.87),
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

export type Travel = { away: number; toShelf: number };

/** How far the camera has drawn back from the sheet, and how far it has come to the shelf. */
export function travel(p: number, out: Travel = { away: 0, toShelf: 0 }): Travel {
  out.away = smooth(clamp01((p - 0.02) / 0.28));
  out.toShelf = smooth(clamp01((p - 0.72) / 0.28));
  return out;
}
