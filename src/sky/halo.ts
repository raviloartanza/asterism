/**
 * The rainbow halo (DESIGN.md, Effects: Rainbow halo): when it stands, and how strongly. Only
 * the canvas needs it, so it stays out of the first load, which sun.ts is part of.
 */
import { own, smooth } from "./sun.ts";

/** The halo: one showing about every `every` s, the first about `first` s in, lasting `lasts`. */
const HALO = { first: 10, every: 60, sway: 14, lasts: 12, comes: 3, goes: 4 };

const haloFrom = (k: number) => HALO.first + HALO.every * k + (own(k) - 0.5) * HALO.sway;

/** How strongly the rainbow halo stands at `time` s of the sky, 0 to 1. */
export function haloAt(time: number) {
  const near = Math.floor((time - HALO.first) / HALO.every);
  for (let k = Math.max(0, near - 1); k <= near + 1; k++) {
    const age = time - haloFrom(k);
    if (age <= 0 || age >= HALO.lasts) continue;
    return smooth(0, HALO.comes, age) * smooth(0, HALO.goes, HALO.lasts - age);
  }
  return 0;
}
