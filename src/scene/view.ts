/**
 * The closed book's measures in the scene, and the camera that looks at it. One unit is a
 * page's width; the front board's face lies at z = 0, from the spine at x = 0 to the fore edge,
 * its middle of height at y = 0.
 *
 * The camera looks straight at that face, but from a little to the right of the fore edge and
 * below the tail, its picture shifted as a view camera shifts its lens: the board stays the very
 * rectangle the drawing has (src/book/closed-book.ts), and the gilt of the edges shows.
 */
import type { PerspectiveCamera } from "three/webgpu";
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

/** Places the camera so that the picture it takes is the frame round the closed book. */
export function frameCamera(camera: PerspectiveCamera) {
  const left = -frame.left / PAGE_WIDTH;
  const right = (width + frame.right) / PAGE_WIDTH;
  const top = (height / 2 + frame.top) / PAGE_WIDTH;
  const bottom = -(height / 2 + frame.bottom) / PAGE_WIDTH;
  const x = BOOK.width + past(EYE.right);
  const y = -BOOK.height / 2 - past(EYE.below);
  // The narrowest window about the eye's own axis that holds the frame: it is a part of it.
  const across = Math.max(x - left, right - x);
  const up = Math.max(top - y, y - bottom);

  camera.position.set(x, y, EYE.distance);
  camera.rotation.set(0, 0, 0);
  camera.fov = (2 * Math.atan(up / EYE.distance) * 180) / Math.PI;
  camera.aspect = across / up;
  camera.near = EYE.distance / 2;
  camera.far = EYE.distance + 2;
  camera.setViewOffset(2 * across, 2 * up, left - (x - across), y + up - top, right - left, top - bottom);
}
