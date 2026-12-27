/**
 * The stars (trails.ts), the laps they run (laps.ts), and the dust as the arrays the graphics
 * card draws from, and the grain the haze is made of. Plain arithmetic, the same every time:
 * no graphics here (canvas.ts).
 */
import { chance } from "./chance";
import type { Lap } from "./laps";
import { onEveryScreen, type Trail } from "./trails";

/** Numbers to a star: distance, head, sweep, width; strength, hue, wash, seed; pace, depth,
    surge, and flags (1: in the first paint; 2: cut with a cross). */
export const STAR = 12;
/** Numbers to a star's lap: start, length, tail, until. None where the length is 0. */
export const LAP = 4;
/** Numbers to a grain of dust: distance, turn, size in CSS px, seed. */
export const DUST = 4;

/** Nearer the pole than this the closed book hides a grain; and the dust thins out beyond. */
const NEAREST = 340;

export function packStars(trails: readonly Trail[], drawn: readonly number[], crosses: number): Float32Array {
  const printed = onEveryScreen(trails).length;
  const crossed = new Set([...drawn].sort((a, b) => trails[b].strength - trails[a].strength).slice(0, crosses));
  const made = new Float32Array(drawn.length * STAR);
  drawn.forEach((at, slot) => {
    const { r, head, sweep, width, strength, hue, wash, seed, pace, depth } = trails[at];
    const flags = (at < printed ? 1 : 0) + (crossed.has(at) ? 2 : 0);
    made.set([r, head, sweep, width, strength, hue, wash ?? -1, seed, pace, depth, 0, flags], slot * STAR);
  });
  return made;
}

/** Writes the laps into `out`, each at its star's place among those drawn. */
export function packLaps(laps: readonly Lap[], drawn: readonly number[], out: Float32Array) {
  out.fill(0);
  for (const { star, start, length, tail, until } of laps) {
    const slot = drawn.indexOf(star);
    if (slot >= 0) out.set([start, length, tail, until], slot * LAP);
  }
}

/** `count` grains scattered from the pole out to `far`, somewhat thicker near it. */
export function dust(count: number, far: number): Float32Array {
  const next = chance(271);
  const made = new Float32Array(count * DUST);
  const low = NEAREST ** 1.5;
  const high = Math.max(far, NEAREST + 100) ** 1.5;
  for (let at = 0; at < made.length; at += DUST) {
    const r = (low + next() * (high - low)) ** (1 / 1.5);
    const turn = next() * 2 * Math.PI;
    // Most are the finest; a few are the size of a faint star.
    const size = 0.5 + 1.5 * next() ** 3;
    made.set([r, turn, size, next()], at);
  }
  return made;
}

/** A square of chance, four to a texel: the haze's shader reads its noise from it. */
export function grain(side: number) {
  const made = new Uint8Array(side * side * 4);
  const next = chance(4096);
  for (let at = 0; at < made.length; at++) made[at] = next() * 256;
  return made;
}
