/**
 * How much the living sky draws (docs/ARCHITECTURE.md, The living sky): the night's steps and
 * the day's on a graphics chip, and the lighter night of a browser that has none.
 */

/** A night sky: canvas px to a pixel of the haze's buffer, each way (0, no haze), how many frames
    a drawing of the haze stands, the most pixels to a CSS px, the share of the dust drawn, and
    the most stars. */
export type Night = { small: number; every: number; ratio: number; dust: number; stars: number };

const ALL = { dust: 1, stars: 900 };

/** The night on a graphics chip. A step gives up only what the eye does not miss: how finely and
    how often the haze is drawn, and after that pixels. Haze, dust, and stars all stay. Each step
    has to prove itself (judge.ts), so there are few, each as large as it may be. */
export const NIGHT: readonly Night[] = [
  { small: 4, every: 2, ratio: 2, ...ALL },
  // The haze on a quarter of the pixels and less often: a sixth of its work.
  { small: 8, every: 3, ratio: 2, ...ALL },
  // Only a screen of more than one and a half pixels to a CSS px has these to give.
  { small: 8, every: 3, ratio: 1.5, ...ALL },
];

/** Where the processor does the drawing, having no use of a graphics chip: a sky of its own, from
    the first frame, so that it takes no time from the book. */
export const LIGHT: Night = { small: 0, every: 2, ratio: 1, dust: 0.3, stars: 350 };

/** The day: the most pixels to a CSS px, CSS px to a pixel of the buffer the soft sky is drawn on
    (0, none: the still picture of the clouds turns as a whole), how many frames it stands, and the
    shares of the streaks and the seeds. The buffer gives way first, then how often, then streaks
    and seeds. A browser with no graphics chip starts at the last. */
export const DAY = [
  { ratio: 2, soft: 1.5, every: 2, streaks: 1, seeds: 1 },
  { ratio: 2, soft: 1.9, every: 2, streaks: 1, seeds: 1 },
  { ratio: 2, soft: 2.3, every: 2, streaks: 1, seeds: 1 },
  { ratio: 1.25, soft: 2.3, every: 3, streaks: 1, seeds: 1 },
  { ratio: 1, soft: 2.8, every: 3, streaks: 0.6, seeds: 0.6 },
  { ratio: 1, soft: 0, every: 3, streaks: 0, seeds: 0.5 },
] as const;

/** The night's next step that changes anything on a screen that gives `most` pixels to a CSS px,
    from step `at`; -1 where none does. */
export const nightAfter = (at: number, most: number) =>
  NIGHT.findIndex(
    ({ small, every, ratio }, next) =>
      next > at &&
      (small !== NIGHT[at].small || every !== NIGHT[at].every || Math.min(most, ratio) !== Math.min(most, NIGHT[at].ratio)),
  );

/** `renderer` is what WebGL says draws. */
export const byProcessor = (renderer: string) => /swiftshader|llvmpipe|softpipe|software/i.test(renderer);
