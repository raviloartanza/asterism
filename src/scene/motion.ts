/**
 * How the closed book moves (DESIGN.md, Effects: Gold foil; PRD FR-47): where the pointer is as
 * the book sees it, the tilt that answers it, and the weight that movement has. No Three.js and
 * no page, so that it is tested by itself.
 */

/** The book turns this far toward the pointer at most. */
export const TILT_MAX = (6 * Math.PI) / 180;

export type Toward = { x: number; y: number };
type Box = { left: number; top: number; width: number; height: number };

/** A pair written into one that is already there. */
function write(into: Toward, x: number, y: number) {
  into.x = x;
  into.y = y;
  return into;
}

/** Held within a circle of one: the corners of the window ask for no more than its sides. */
function within(x: number, y: number, into: Toward = { x: 0, y: 0 }) {
  const length = Math.max(1, Math.hypot(x, y));
  return write(into, x / length, y / length);
}

/** Where a pointer is from the book's middle, in halves of the window, x rightward and y down. */
export const toward = (point: Toward, book: Box, window_: { width: number; height: number }): Toward =>
  within(
    (point.x - book.left - book.width / 2) / (window_.width / 2),
    (point.y - book.top - book.height / 2) / (window_.height / 2),
  );

/**
 * The turns about the two axes that bring the face round toward where the pointer is. Written
 * into `into` where that is given: it is asked for in every frame.
 */
export const tiltFor = ({ x, y }: Toward, into: Toward = { x: 0, y: 0 }) => {
  within(x, y, into);
  return write(into, into.y * TILT_MAX, into.x * TILT_MAX);
};

/** A pair of values that are as good as there. */
const NEAR = 0.0006;

/**
 * Follows an aim with weight: two equal lags one after the other, so that it sets off gently,
 * slows as it arrives, and never passes what it goes to. A step of any length lands where
 * many short ones would.
 */
export function createFollower(lag: number) {
  const aim = [0, 0];
  const first = [0, 0];
  const second = [0, 0];
  let resting = true;
  return {
    get x() {
      return second[0];
    },
    get y() {
      return second[1];
    },
    get resting() {
      return resting;
    },
    aim(x: number, y: number) {
      if (x === aim[0] && y === aim[1]) return;
      aim[0] = x;
      aim[1] = y;
      resting = false;
    },
    put(x: number, y: number) {
      aim[0] = first[0] = second[0] = x;
      aim[1] = first[1] = second[1] = y;
      resting = true;
    },
    /** `passed` in milliseconds. */
    step(passed: number) {
      if (resting) return;
      const share = passed / lag;
      const decay = Math.exp(-share);
      let there = true;
      for (let at = 0; at < 2; at++) {
        const off = first[at] - aim[at];
        second[at] = aim[at] + (second[at] - aim[at] + off * share) * decay;
        first[at] = aim[at] + off * decay;
        there &&= Math.abs(first[at] - aim[at]) < NEAR && Math.abs(second[at] - aim[at]) < NEAR;
      }
      if (there) this.put(aim[0], aim[1]);
    },
  };
}

/** The one slow sway a finger is given on arriving: up and to the left, and back. */
export function sway(share: number, into: Toward = { x: 0, y: 0 }): Toward {
  if (share <= 0 || share >= 1) return write(into, 0, 0);
  const swell = Math.sin(Math.PI * share) ** 2;
  return write(into, -0.75 * swell, -0.55 * swell);
}

/** Where the light over a title just written is across the cover, 0 at the spine, and how strong. */
export type Shine = { across: number; glow: number };

/** `share` of the way of that light: from beyond the spine to beyond the fore edge (DESIGN.md, Title). */
export function shineAt(share: number, into: Shine = { across: 0, glow: 0 }): Shine {
  const at = Math.min(1, Math.max(0, share));
  into.across = -0.2 + 1.4 * at * at * (3 - 2 * at);
  into.glow = Math.sin(Math.PI * at) ** 2;
  return into;
}
