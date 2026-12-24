/**
 * The quality steps of the room (docs/ARCHITECTURE.md, Quality steps): pixel ratio first,
 * then depth of field, the shadow map, and the small paper pieces.
 */
export type Quality = {
  /** The most device pixels drawn for each CSS pixel. */
  ratio: number;
  depthOfField: boolean;
  /** The side of the shadow map. */
  shadow: number;
  /** The small paper pieces: wall cuttings, tufts, the second cloud. */
  small: boolean;
  /** Whether what hangs may sway while nothing else moves. */
  idle: boolean;
};

export const QUALITY: readonly Quality[] = [
  { ratio: 2, depthOfField: true, shadow: 2048, small: true, idle: true },
  { ratio: 1.5, depthOfField: true, shadow: 2048, small: true, idle: true },
  { ratio: 1, depthOfField: false, shadow: 2048, small: true, idle: true },
  { ratio: 1, depthOfField: false, shadow: 1024, small: true, idle: true },
  { ratio: 1, depthOfField: false, shadow: 512, small: false, idle: false },
];

/** The device pixels drawn for each CSS pixel at a step, on a device with `device` of them. */
export const ratioAt = (step: number, device: number) => Math.min(device, QUALITY[step].ratio);

/** What only sways is drawn every other frame, so it is judged by that pace and a little. */
const SWAY = 1000 / 24;

/** The time a frame may take: the frame rates of the workspace STACK.md, 60 on a laptop and 30 below. */
export function budgetFor(width: number, moving: boolean): number {
  if (!moving) return SWAY;
  return width >= 1024 ? 1000 / 60 : 1000 / 30;
}

/** A frame this slow, in milliseconds, means a device far under the bar. */
const HOPELESS = 100;

/** The step after a stretch of frames that took `frameMs` each. */
export function stepFor(step: number, frameMs: number, budgetMs: number): number {
  const last = QUALITY.length - 1;
  if (frameMs > HOPELESS) return last;
  return frameMs > budgetMs * 1.3 ? Math.min(last, step + 1) : step;
}

const ENOUGH = 6;

/** The last frame times, kept without allocating. */
export function createFrameTimes(size = 40) {
  const times = new Float32Array(size);
  let added = 0;
  return {
    add(milliseconds: number) {
      times[added++ % size] = milliseconds;
    },
    average(): number | null {
      const count = Math.min(added, size);
      if (count < ENOUGH) return null;
      let total = 0;
      for (let i = 0; i < count; i++) total += times[i];
      return total / count;
    },
    clear() {
      added = 0;
    },
  };
}
