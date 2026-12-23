/**
 * What moves while the room rests (DESIGN.md, Effects: Idle sway + pointer parallax), and
 * how a value follows another with a lag.
 */
export type Ease = (t: number) => number;

const DEGREE = Math.PI / 180;

/** What hangs on a thread: how far it turns, and how long one swing takes in seconds. */
export const SWAYS = {
  lamp: { angle: 1.5 * DEGREE, period: 5.3, phase: 0 },
  cloudNear: { angle: 1.7 * DEGREE, period: 6.7, phase: 2.1 },
  cloudFar: { angle: 1.2 * DEGREE, period: 8.3, phase: 4 },
  moon: { angle: 1 * DEGREE, period: 9.7, phase: 1.3 },
  fronds: { angle: 0.6 * DEGREE, period: 7.6, phase: 3.2 },
} as const;

export const sway = (name: keyof typeof SWAYS, seconds: number) => {
  const { angle, period, phase } = SWAYS[name];
  return angle * Math.sin((2 * Math.PI * seconds) / period + phase);
};

const ASIDE = 1.3 * DEGREE;
const UPWARD = 0.7 * DEGREE;
const within = (value: number) => Math.min(1, Math.max(-1, value));

/** The view's turn for a pointer at (x, y), each from -1 to 1 across the window. */
export const parallax = (x: number, y: number, out = { yaw: 0, pitch: 0 }) => {
  out.yaw = within(x) * ASIDE;
  out.pitch = within(y) * UPWARD;
  return out;
};

/** Nearer than this a follower has arrived. */
const ARRIVED = 2e-4;

/** `value` after `elapsed` ms on its way to `goal`, closing on it with the time `tau`. */
export function lag(value: number, goal: number, elapsed: number, tau: number): number {
  const next = goal + (value - goal) * Math.exp(-elapsed / tau);
  return Math.abs(next - goal) < ARRIVED ? goal : next;
}
