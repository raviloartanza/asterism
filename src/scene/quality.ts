/**
 * The quality steps of the scene (docs/ARCHITECTURE.md, Quality steps): pixel ratio first,
 * then the shadow map.
 */
export type Quality = {
  /** The most device pixels drawn for each CSS pixel. */
  ratio: number;
  /** The side of the shadow map. */
  shadow: number;
};

export const QUALITY: readonly Quality[] = [
  { ratio: 2, shadow: 2048 },
  { ratio: 1.5, shadow: 2048 },
  { ratio: 1, shadow: 2048 },
  { ratio: 1, shadow: 1024 },
  { ratio: 1, shadow: 512 },
];

/** The device pixels drawn for each CSS pixel at a step, on a device with `device` of them. */
export const ratioAt = (step: number, device: number) => Math.min(device, QUALITY[step].ratio);

/** The time a frame may take: the frame rates of the workspace STACK.md, 60 on a laptop and 30 below. */
export const budgetFor = (width: number) => (width >= 1024 ? 1000 / 60 : 1000 / 30);

/** A frame this slow, in milliseconds, means a device far under the bar. */
const HOPELESS = 100;

/** The step after a stretch of frames that took `frameMs` each. */
export function stepFor(step: number, frameMs: number, budgetMs: number): number {
  const last = QUALITY.length - 1;
  if (frameMs > HOPELESS) return last;
  return frameMs > budgetMs * 1.3 ? Math.min(last, step + 1) : step;
}
