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
  /** The label on the spine: how long it is, and how much of the spine's width it takes. */
  spine: { length: number; share: number; raised: number };
  lettering: TypefaceId;
  /** What the labels are: a sewn patch, or an upright slip of paper. */
  shape: "patch" | "slip";
  /** How thick the book stands beside a book of the usual thickness. */
  thickness: number;
  /** The paint of the label, and of the letters on it. */
  paint: { label: string; ink: string; stitch: string };
};

export const DESCRIPTIONS: Record<Model, ModelDescription> = {
  linen: {
    name: "Linen",
    label: { width: 0.6, height: 0.34, raised: 0.2 },
    spine: { length: 0.66, share: 0.74, raised: 0.14 },
    lettering: "courier-prime",
    shape: "patch",
    thickness: 1,
    paint: { label: "cream", ink: "ink", stitch: "kraft-deep" },
  },
  kraft: {
    name: "Kraft",
    // Clear of the thread that binds it, down the side by the spine.
    label: { width: 0.46, height: 0.66, raised: 0.1, aside: 0.07 },
    spine: { length: 0.68, share: 0.7, raised: 0 },
    lettering: "special-elite",
    shape: "slip",
    thickness: 0.96,
    paint: { label: "cream", ink: "ink", stitch: "chili-deep" },
  },
};
