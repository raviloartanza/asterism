/**
 * The steps of the living sky's quality (docs/ARCHITECTURE.md, The living sky): what each
 * draws, and at which one a browser starts.
 */

/** Each step: how much smaller than the canvas the night's haze is drawn (0, not at all), the
    share of the dust drawn, the most pixels to a CSS px, and the most stars. The haze gives way
    first, then the dust, then the pixels, and at the last the haze altogether and the fainter
    stars.

    And by day: CSS px to a pixel of the buffer the soft sky is drawn on (0, none: the still
    picture of the clouds turns as a whole), how many frames it stands, and the shares of the
    streaks and the seeds. The buffer gives way first, then how often, then streaks and seeds. */
export const STEPS = [
  { small: 4, dust: 1, ratio: 2, stars: 900, day: { soft: 1.5, every: 2, streaks: 1, seeds: 1 } },
  { small: 6, dust: 1, ratio: 2, stars: 900, day: { soft: 1.9, every: 2, streaks: 1, seeds: 1 } },
  { small: 8, dust: 0.65, ratio: 2, stars: 900, day: { soft: 2.3, every: 2, streaks: 1, seeds: 1 } },
  { small: 8, dust: 0.45, ratio: 1.25, stars: 900, day: { soft: 2.3, every: 3, streaks: 1, seeds: 1 } },
  { small: 8, dust: 0.45, ratio: 1, stars: 900, day: { soft: 2.8, every: 3, streaks: 0.6, seeds: 0.6 } },
  { small: 0, dust: 0.3, ratio: 1, stars: 350, day: { soft: 0, every: 3, streaks: 0, seeds: 0.5 } },
] as const;

/** Where the processor does the drawing, having no use of a graphics chip, the sky starts at
    its lightest, so that it takes no time from the book. `renderer` is what WebGL says draws. */
export const startingStep = (renderer: string) =>
  /swiftshader|llvmpipe|softpipe|software/i.test(renderer) ? STEPS.length - 1 : 0;
