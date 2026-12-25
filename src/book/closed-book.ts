/**
 * Where the closed book stands on the screen (docs/ARCHITECTURE.md, Components): the drawing of
 * it is placed by these numbers, and the camera of the 3D book is to be derived from them, so
 * that one can take the other's place without a visible step.
 */
import { BINDING } from "./open-book";
import { PAGE_HEIGHT, PAGE_WIDTH } from "./types";

const RIM = BINDING.block + BINDING.cover;

export const CLOSED_BOOK = {
  /** Its front cover seen straight, in page units: the board under one half of the open book. */
  width: BINDING.gutter + PAGE_WIDTH + RIM,
  height: PAGE_HEIGHT + 2 * RIM,
  /** DESIGN.md, Layout: its share of the window's height on a laptop and a tablet... */
  heightShare: 0.68,
  /** ...and of its width on a phone, where it stands in the upper two thirds. */
  widthShare: 0.82,
} as const;
