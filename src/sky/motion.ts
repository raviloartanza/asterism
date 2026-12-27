/**
 * How a star of the sky moves (DESIGN.md, Effects: Star trails, Race of stars, Comets, The sky
 * surges): where its head stands at a moment is a function of its own pace and the sky's time,
 * of the surges gone by, and of the lap it may be running. Nothing is kept, so that any moment
 * can be drawn again. The shaders reckon the same (shaders.ts).
 */
import type { Trail } from "./trails";

const TURN = 2 * Math.PI;
const turned = (angle: number) => ((angle % TURN) + TURN) % TURN;

/** One lap more than a star's own way, from `start` over `length` seconds of the sky's time. */
export type Run = { start: number; length: number };

/**
 * The share of a lap gone at share `s` of its time: it sets off from the pace it had, is at
 * its fastest a third of the way, and comes to rest in its own place with no jump.
 */
export const lapWay = (s: number) => s * s * (6 + s * (-8 + 3 * s));

/** How fast it goes then, 0 to 1. */
export const lapSpeed = (s: number) => 6.75 * s * (1 - s) * (1 - s);

export const lapShare = (run: Run | null, time: number) =>
  run ? Math.min(1, Math.max(0, (time - run.start) / run.length)) : 0;

/** A surge of the sky goes the way a lap does. */
export const surgeWay = lapWay;
export const surgeSpeed = lapSpeed;

/** How far a surge carries a star on beyond its own pace: 25 to 70 degrees, by its seed. */
export const surgeOf = (seed: number) => ((25 + 45 * ((seed * 7.31) % 1)) * Math.PI) / 180;

/** Where a star's head stands: a growing angle turns clockwise on a screen. */
export const headAngle = (trail: Trail, time: number, surged: number, run: Run | null) =>
  turned(trail.head + trail.pace * time + surged * surgeOf(trail.seed) + TURN * lapWay(lapShare(run, time)));
