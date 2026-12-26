/**
 * The closed book's measures in the scene, and the camera that looks at it. One unit is a
 * page's width; the front board's face lies at z = 0, from the spine at x = 0 to the fore edge,
 * its middle of height at y = 0.
 *
 * The camera looks straight at that face, but from a little to the right of the fore edge and
 * below the tail, its picture shifted as a view camera shifts its lens: the board stays the very
 * rectangle the drawing has (src/book/closed-book.ts), and the gilt of the edges shows.
 */
import { CLOSED_BOOK } from "@/book/closed-book";
import { PAGE_WIDTH } from "@/book/types";

const { width, height, frame } = CLOSED_BOOK;
const BOARD = 0.034;
const BLOCK = 0.12;

export const BOOK = {
  width: width / PAGE_WIDTH,
  height: height / PAGE_WIDTH,
  /** A board's thickness, and the text block's between them. */
  board: BOARD,
  block: BLOCK,
  thickness: 2 * BOARD + BLOCK,
  /** How far the boards stand out beyond the block at head, tail, and fore edge. */
  squares: 0.011,
  /** How far left of x = 0 the spine with its raised bands reaches, and the clasp beyond the fore edge. */
  bands: 0.024,
  clasp: 0.024,
} as const;

/** How far the eye stands off the face, and how far past the fore edge and below the tail it looks. */
const EYE = { distance: 4.5, right: 11, below: 13 };

const past = (degrees: number) => EYE.distance * Math.tan((degrees * Math.PI) / 180);

/** The eye of the closed book, and the frame round it that its picture shows, at the face. */
export function closedWindow() {
  return {
    x: BOOK.width + past(EYE.right),
    y: -BOOK.height / 2 - past(EYE.below),
    z: EYE.distance,
    left: -frame.left / PAGE_WIDTH,
    right: (width + frame.right) / PAGE_WIDTH,
    top: (height / 2 + frame.top) / PAGE_WIDTH,
    bottom: -(height / 2 + frame.bottom) / PAGE_WIDTH,
  };
}
