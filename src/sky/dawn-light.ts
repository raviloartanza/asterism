/**
 * The light of the day's sky at a moment: the drift of its colours, the ramp the graphics card
 * reads them from, and the rainbow halo. Only the canvas needs it, so it stays out of the
 * first load, which dawn.ts is part of.
 */
import { own, smooth } from "./dawn.ts";

/** From a golden dawn to a bluer morning and back, s. */
const DRIFT = 240;

/** How far the colours are toward the bluer morning at `time` s of the sky, 0 to 1. */
export const morningAt = (time: number) => 0.5 - 0.5 * Math.cos((2 * Math.PI * time) / DRIFT);

/** Where the dawn's colours lie, as shares of the way from the sun to the window's farthest
    corner; sky.css lays the first paint with the same ones. */
export const DAWN_STOPS = [0, 0.18, 0.36, 0.52, 0.74, 1];
export const RAMP = 256;

/** The dawn's colours as two rows for the graphics card, the golden end of the drift over the
    bluer one: each mixed evenly from stop to stop, as the styles mix them. Colours are red,
    green, blue, 0 to 1. */
export function dawnRamp(golden: ArrayLike<number>[], morning: ArrayLike<number>[]) {
  const made = new Uint8Array(RAMP * 2 * 4);
  [golden, morning].forEach((stops, row) => {
    for (let at = 0; at < RAMP; at++) {
      const away = at / (RAMP - 1);
      let next = 1;
      while (next < DAWN_STOPS.length - 1 && away > DAWN_STOPS[next]) next++;
      const t = (away - DAWN_STOPS[next - 1]) / (DAWN_STOPS[next] - DAWN_STOPS[next - 1]);
      const into = (row * RAMP + at) * 4;
      for (let channel = 0; channel < 3; channel++)
        made[into + channel] = Math.round(255 * (stops[next - 1][channel] * (1 - t) + stops[next][channel] * t));
      made[into + 3] = 255;
    }
  });
  return made;
}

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
