/** What the sky and what is asked of it share. */

/** How far each depth shifts as the pointer crosses the window, or a finger does, px. */
export const SHIFT = [4, 10, 22] as const;

/** Left, top, right, bottom, in CSS pixels of the sky. */
export type Box = readonly [number, number, number, number];
