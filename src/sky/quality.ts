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

/** The day: the most pixels of the canvas to a CSS px, the most pixels to a CSS px of the
    buffer the whirl is drawn on (0, none: the still picture of the clouds turns as a whole), and
    how many frames it stands. A step gives up only what the eye does not miss: how finely and
    how often the whirl is drawn, and never a ring of it, a cloud, or a bird. A browser with no
    graphics chip starts at the last, and no other comes to it. */
export const DAY = [
  // As fine as the screen shows it, where `sharpOf` finds the reads for it.
  { ratio: 2, sharp: 1.5, every: 2 },
  { ratio: 2, sharp: 1, every: 2 },
  { ratio: 2, sharp: 0.8, every: 2 },
  { ratio: 1.25, sharp: 0.8, every: 3 },
  { ratio: 1, sharp: 0, every: 3 },
] as const;

/** Of the canvas's own fineness the whirl's buffer takes this much at most where it is finer
    than a CSS px: its reads to a canvas pixel then stay under those of the dawn that the phone
    drew at its full rate. */
const SPARE = 0.75;

/** Pixels of the whirl's buffer to a CSS px at step `at`, on a canvas of `ratio` to a CSS px. */
export const sharpOf = (at: number, ratio: number) => Math.min(DAY[at].sharp, Math.max(1, SPARE * ratio));

/** The night's next step that changes anything on a screen that gives `most` pixels to a CSS px,
    from step `at`; -1 where none does. */
export const nightAfter = (at: number, most: number) =>
  NIGHT.findIndex(
    ({ small, every, ratio }, next) =>
      next > at &&
      (small !== NIGHT[at].small || every !== NIGHT[at].every || Math.min(most, ratio) !== Math.min(most, NIGHT[at].ratio)),
  );

/** The day's next step on a graphics chip that changes anything on a screen that gives `most`
    pixels to a CSS px, from step `at`; -1 where none does. The still picture is not one. */
export const dayAfter = (at: number, most: number) => {
  const drawn = (step: number) => {
    const ratio = Math.min(most, DAY[step].ratio);
    return `${ratio} ${sharpOf(step, ratio)} ${DAY[step].every}`;
  };
  for (let next = at + 1; next < DAY.length - 1; next++) if (drawn(next) !== drawn(at)) return next;
  return -1;
};

/** `renderer` is what WebGL says draws. */
export const byProcessor = (renderer: string) => /swiftshader|llvmpipe|softpipe|software/i.test(renderer);
