/**
 * The clocks of the day's sky (DESIGN.md, Effects): the sunrise, the drift of the colours, the
 * rainbow halo, and the strangers that fly through. Each is a function of a moment alone, so
 * that any moment of the sky can be drawn again (docs/ARCHITECTURE.md, The living sky).
 */
import { chance } from "./chance.ts";

/** A sunrise or a sunset takes this long, ms. */
export const SUNRISE = 2000;

/** By day the wave of gold is over only after this long, s: its front has crossed the window
    well before, and the birds it put up and the halo it raised settle in what is left. */
export const WAVE_BY_DAY = 3;

/** The sky on its way from `p` (0 night, 1 day) toward `to`, `dt` ms later. Turned round, it
    goes back from where it stands. */
export function turnSun(p: number, to: number, dt: number) {
  const by = dt / SUNRISE;
  return p < to ? Math.min(to, p + by) : Math.max(to, p - by);
}

const smooth = (from: number, to: number, at: number) => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * How much of a night star is left at `p` of a sunrise: `away` is its share of the way from
 * the pole to the window's corner, `strength` its own. The middle pales first and the faint
 * before the bright, so that at sunset the bright come back first. The shaders reckon the same
 * (shaders.ts).
 */
export function paleAt(p: number, away: number, strength: number) {
  const at = 0.14 + 0.4 * Math.min(1, away) + 0.3 * strength;
  return 1 - smooth(at - 0.13, at + 0.13, p);
}

/** From a golden dawn to a bluer morning and back, s. */
const DRIFT = 240;

/** How far the colours are toward the bluer morning at `time` s of the sky, 0 to 1. */
export const morningAt = (time: number) => 0.5 - 0.5 * Math.cos((2 * Math.PI * time) / DRIFT);

/** A number of its own for each `k`, 0 to 1. */
const own = (k: number) => chance(917 + k * 7919)();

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

/** Seconds from the `k`th flight of strangers to the next: on a touch screen they are rarer,
    and behind the open book they come about every half minute. */
export function strangersGap(k: number, touch: boolean, open: boolean) {
  const h = own(1000 + k);
  if (open) return 27 + 6 * h;
  return (touch ? 40 : 30) + 20 * h;
}
