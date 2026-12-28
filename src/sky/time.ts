/**
 * What the sky and what is asked of it share, and the one thing of it that is a function of
 * time alone outside its shaders: where the shadows of clouds lie by day. Nothing here keeps
 * anything, so that the sky can be drawn at any moment, the same each time
 * (docs/ARCHITECTURE.md, The living sky).
 */

/** How far each depth shifts as the pointer crosses the window, or a finger does, px. */
export const SHIFT = [4, 10, 22] as const;

/** Left, top, right, bottom, in CSS pixels of the sky. */
export type Box = readonly [number, number, number, number];

export type Cloud = { x: number; y: number; rx: number; ry: number };

/** The two shadows, to be written into. */
export const twoClouds = (): Cloud[] => [0, 1].map(() => ({ x: 0, y: 0, rx: 0, ry: 0 }));

/** How fast a shadow crosses, px a second. */
const DRIFT = 20;

/** The two shadows of clouds at `time`: each crosses, stays away a while, and comes again. */
export function cloudsAt(time: number, width: number, height: number, out = twoClouds()): Cloud[] {
  const rx = Math.max(200, width * 0.34);
  const way = width + 2 * rx;
  const span = way * 1.5;
  for (let at = 0; at < 2; at++) {
    const cloud = out[at];
    // The first is half way over as the page arrives.
    cloud.x = ((time * DRIFT + way * 0.45 + (at * span) / 2) % span) - rx;
    // Held upright, the book takes the whole width: one crosses above it and one below.
    cloud.y = height * (height > width ? (at ? 0.86 : 0.14) : at ? 0.72 : 0.28);
    cloud.rx = rx * (at ? 0.8 : 1);
    cloud.ry = rx * (at ? 0.5 : 0.62);
  }
  return out;
}
