/**
 * The clocks of the day's sky (DESIGN.md, Effects): the sunrise, the wave of gold, and the
 * strangers that fly through. Each is a function of a moment alone, so
 * that any moment of the sky can be drawn again (docs/ARCHITECTURE.md, The living sky).
 */
import { chance } from "./chance.ts";

/** A sunrise or a sunset takes this long, ms. */
export const SUNRISE = 2000;

/** The light that goes out over all the sky once the figure is gold: how long its front
    takes to the window's far corner, s, and how much it gives way at the end of its way. */
export const WAVE_CROSSES = 1.4;
export const WAVE_EASE = 1.6;
/** By night it is told for this long, s: the front has crossed, and every star it passed has
    flared, leapt ahead, and settled. */
export const WAVE_LASTS = 2.6;
/** By day it is over only after this long, s: its front has crossed the window well before,
    and the birds it put up and the halo it raised settle in what is left. */
export const WAVE_BY_DAY = 3;
/** The quick ring of a later opening: over within the clasp's time, s, and a third as strong. */
export const RING_LASTS = 0.5;
export const RING_STRENGTH = 1 / 3;
/** How much of a surge the great wave leaves every star ahead (motion.ts, surgeOf). */
export const WAVE_LEAP = 0.14;

/** How far the front has come at `share` of its time: it sets out fast. The shaders reckon the
    same. */
export const frontShare = (share: number) => 1 - (1 - Math.min(1, Math.max(0, share))) ** WAVE_EASE;

/** The sky on its way from `p` (0 night, 1 day) toward `to`, `dt` ms later. Turned round, it
    goes back from where it stands. */
export function turnSun(p: number, to: number, dt: number) {
  const by = dt / SUNRISE;
  return p < to ? Math.min(to, p + by) : Math.max(to, p - by);
}

export const smooth = (from: number, to: number, at: number) => {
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

/** A number of its own for each `k`, 0 to 1. */
export const own = (k: number) => chance(917 + k * 7919)();

/** Seconds from the `k`th flight of strangers behind the open book to the next: about half a
    minute. By day they are one of the moments (moments.ts). */
export const strangersGap = (k: number) => 27 + 6 * own(1000 + k);
