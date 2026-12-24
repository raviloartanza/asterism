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
  /** The paint of the label, and of the letters on it. */
  paint: { label: string; ink: string; stitch: string };
};

export const DESCRIPTIONS: Record<Model, ModelDescription> = {
  linen: {
    name: "Linen",
    label: { width: 0.6, height: 0.34, raised: 0.2 },
    spine: { length: 0.66, share: 0.74, raised: 0.14 },
    lettering: "courier-prime",
    paint: { label: "cream", ink: "ink", stitch: "kraft-deep" },
  },
};
