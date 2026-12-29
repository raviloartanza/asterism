/**
 * Where the closed book stands on the screen and what stands where on it (docs/ARCHITECTURE.md,
 * Components): the picture of it is placed by these numbers and the camera of the 3D book is
 * derived from them, so that one takes the other's place without a visible step. All in page
 * units, x from the spine's edge of the front board and y from its head.
 */
import { BINDING } from "./open-book";
import { PAGE_HEIGHT, PAGE_WIDTH } from "./types";

const RIM = BINDING.block + BINDING.cover;
/** Its front cover seen straight: the board under one half of the open book. */
const WIDTH = BINDING.gutter + PAGE_WIDTH + RIM;
const HEIGHT = PAGE_HEIGHT + 2 * RIM;
/** The strip that the spine's leather takes on the sheet of gold, across its round. */
const SPINE = 270;
const BETWEEN = 25;

export const CLOSED_BOOK = {
  width: WIDTH,
  height: HEIGHT,
  /** What the picture of the closed book shows below its cover: the pages and the back board. */
  tail: 42,
  /** DESIGN.md, Layout: its share of the window's height on a laptop... */
  heightShare: 0.62,
  /** ...on a tablet, and on a larger one with touch, for the sky round it... */
  tabletShare: 0.6,
  /** ...and of its width on a phone. In the middle of the window on all three. */
  widthShare: 0.72,
  /**
   * The square the figure's stars stand in (`SQUARE` units each way): in the upper part of
   * the board, to the right of the hinge.
   */
  figure: { x: 147, y: 100, side: 940 },
  /**
   * The title below it, about its middle: its lettering, the room it has across, and the
   * step from one line to the next as a multiple of the size. Three lines never touch a star.
   */
  title: { x: 617, y: 1262, width: 862, size: 84, leading: 1.12 },
  /**
   * The clasp on the fore edge: the middle of it from the head, how broad its tongue is, and
   * how far onto the board the tongue reaches. It touches no star and no title.
   */
  clasp: { y: 1020, width: 130, reach: 150 },
  /**
   * The spine: where its round ends on the front, the joint the board turns in, its five
   * raised bands from the head, and the panel its title runs down.
   */
  spine: {
    round: 66,
    joint: [68, 100] as const,
    bands: [170, 330, 1060, 1220, 1380] as const,
    title: { from: 370, to: 1020 },
  },
  /**
   * How far round the cover the picture of the book and its 3D canvas reach: for the bands
   * at the spine, the edges seen at a slant, the clasp, and the shadow it throws by day.
   */
  frame: { left: 50, right: 140, top: 40, bottom: 150 },
  /**
   * The one sheet the gold is drawn on (src/cover/gold.ts): the front board's, and beside it
   * the spine's, unrolled.
   */
  sheet: {
    width: WIDTH + BETWEEN + SPINE,
    height: HEIGHT,
    front: { x: 0, width: WIDTH },
    spine: { x: WIDTH + BETWEEN, width: SPINE },
  },
} as const;
