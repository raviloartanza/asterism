/**
 * What each model is, as words and measures (DESIGN.md, Book Models): its name, its label,
 * and its lettering. Its geometry and materials are the scene's (`src/scene/books`); the
 * label is painted by the page, which has the typefaces.
 */
import type { TypefaceId } from "./typefaces";
import type { Model } from "./types";

export type ModelDescription = {
  name: string;
  /**
   * The label on the front cover, in page units, where its middle stands above the book's, and
   * how far toward the fore edge of it.
   */
  label: { width: number; height: number; raised: number; aside?: number };
  /**
   * The label on the spine: how long it is, and how much of the spine's width it takes. Where
   * the label is a slip on a strip of the model's own paper, `slip` is the share of the strip
   * the slip takes, across and along.
   */
  spine: { length: number; share: number; raised: number; slip?: { across: number; along: number } };
  lettering: TypefaceId;
  /**
   * What the labels are: a sewn patch, a slip of paper, an oval bookplate, masking tape, a
   * plate pressed into the hide, a patch of felt, a sticker and an index tab of card, or a
   * quilted piece of cloth.
   */
  shape: "patch" | "slip" | "oval" | "tape" | "plate" | "felt" | "tab" | "quilt";
  /** The label is pressed into what covers the book, and so is lit by night as the book is. */
  pressed?: boolean;
  /**
   * The channel it keeps on each side of the spine, open, where a fold's width is not enough;
   * and the strip of each leaf inside it that is punched for a wire. Both in page units.
   */
  channel?: number;
  punch?: number;
  /** What holds it shut, if anything does: it is undone before the cover opens. */
  fastened?: "strap" | "loop";
  /** How thick the book stands beside a book of the usual thickness. */
  thickness: number;
  /** The paint of the label, and of the letters on it. */
  paint: { label: string; ink: string; stitch: string };
};

/**
 * The shares of the opening of a book that is held shut: by `undone` it has been undone, and
 * its cover, from `free` on, swings. Closing is the same the other way.
 */
export const FASTENING = { undone: 0.24, free: 0.18 };

export const DESCRIPTIONS: Record<Model, ModelDescription> = {
  linen: {
    name: "Linen",
    label: { width: 0.6, height: 0.34, raised: 0.2 },
    spine: { length: 0.76, share: 0.86, raised: 0.05 },
    lettering: "courier-prime",
    shape: "patch",
    thickness: 1,
    paint: { label: "cream", ink: "black", stitch: "kraft-deep" },
  },
  leather: {
    name: "Leather",
    // Above the strap, which crosses the cover below its middle.
    label: { width: 0.6, height: 0.36, raised: 0.22 },
    spine: { length: 0.7, share: 0.84, raised: 0.02 },
    lettering: "im-fell-english",
    shape: "plate",
    pressed: true,
    fastened: "strap",
    thickness: 1.08,
    paint: { label: "aubergine", ink: "cream", stitch: "kraft" },
  },
  flannel: {
    name: "Flannel",
    // Above the loop and its button.
    label: { width: 0.58, height: 0.38, raised: 0.2 },
    spine: { length: 0.76, share: 0.86, raised: 0.05 },
    lettering: "caveat",
    shape: "felt",
    fastened: "loop",
    thickness: 1.1,
    paint: { label: "cream", ink: "black", stitch: "chili" },
  },
  kraft: {
    name: "Kraft",
    // Clear of the thread that binds it, down the side by the spine.
    label: { width: 0.46, height: 0.66, raised: 0.1, aside: 0.07 },
    spine: { length: 0.74, share: 0.86, raised: 0 },
    lettering: "special-elite",
    shape: "slip",
    thickness: 0.96,
    paint: { label: "cream", ink: "black", stitch: "chili-deep" },
  },
  marbled: {
    name: "Marbled",
    // Past the strip of cloth along the hinge.
    label: { width: 0.66, height: 0.46, raised: 0.16, aside: 0.04 },
    spine: { length: 0.76, share: 0.92, raised: 0.06, slip: { across: 0.82, along: 0.86 } },
    lettering: "playfair-display",
    shape: "oval",
    thickness: 1.05,
    paint: { label: "cream", ink: "black", stitch: "night" },
  },
  ring: {
    name: "Ring",
    // A sticker on the cover, clear of the holes the wire goes through.
    label: { width: 0.6, height: 0.36, raised: 0.2, aside: 0.04 },
    spine: { length: 0.72, share: 0.82, raised: 0 },
    lettering: "permanent-marker",
    shape: "tab",
    thickness: 1.02,
    channel: 32,
    punch: 26,
    // The index tab is a card of the cover's own corn; the sticker on the cover is cream.
    paint: { label: "corn", ink: "black", stitch: "chili" },
  },
  patchwork: {
    name: "Patchwork",
    label: { width: 0.54, height: 0.54, raised: 0.1, aside: 0.06 },
    // Short, so that the scraps above and below it read at the shelf's size.
    spine: { length: 0.68, share: 0.8, raised: 0.02 },
    lettering: "bagel-fat-one",
    shape: "quilt",
    thickness: 1.1,
    paint: { label: "cream", ink: "black", stitch: "chili" },
  },
  board: {
    name: "Board",
    // Between the two bands of tape, clear of the ends that lap round from the spine.
    label: { width: 0.72, height: 0.28, raised: 0.02, aside: 0.05 },
    spine: { length: 0.68, share: 0.9, raised: 0 },
    lettering: "rock-salt",
    shape: "tape",
    thickness: 1.12,
    // Masking tape: pale paper with a little yellow in it.
    paint: { label: "cream-deep", ink: "black", stitch: "corn" },
  },
};
