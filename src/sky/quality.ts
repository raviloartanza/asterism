/**
 * The steps of the living sky's quality (docs/ARCHITECTURE.md, The living sky): what each
 * draws, and at which one a browser starts.
 */

/** Each step: how much smaller than the canvas the haze is drawn (0, not at all), the share of
    the dust drawn, the most pixels to a CSS px, and the most stars. The haze gives way first,
    then the dust, then the pixels, and at the last the haze altogether and the fainter stars. */
export const STEPS = [
  { small: 4, dust: 1, ratio: 2, stars: 900 },
  { small: 6, dust: 1, ratio: 2, stars: 900 },
  { small: 8, dust: 0.65, ratio: 2, stars: 900 },
  { small: 8, dust: 0.45, ratio: 1.25, stars: 900 },
  { small: 8, dust: 0.45, ratio: 1, stars: 900 },
  { small: 0, dust: 0.3, ratio: 1, stars: 350 },
] as const;

/** Where the processor does the drawing, having no use of a graphics chip, the sky starts at
    its lightest, so that it takes no time from the book. `renderer` is what WebGL says draws. */
export const startingStep = (renderer: string) =>
  /swiftshader|llvmpipe|softpipe|software/i.test(renderer) ? STEPS.length - 1 : 0;
