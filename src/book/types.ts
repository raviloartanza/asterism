/**
 * What a book is (docs/ARCHITECTURE.md, Data Model). Positions and sizes are in page units
 * (GLOSSARY.md, Unit); an item's place is its centre, and it tilts about that centre.
 */
import type { TypefaceId } from "./typefaces";

export const SCHEMA_VERSION = 1;
export const PAGE_WIDTH = 1080;
export const PAGE_HEIGHT = 1440;
export const NEW_BOOK_PAGES = 12;
export const MAX_PAGES = 60;

/** Each model brings its own cover, binding, and first paper (DESIGN.md, Book Models). */
export const MODELS = ["linen", "leather", "flannel", "kraft", "marbled", "ring", "patchwork", "board"] as const;
export type Model = (typeof MODELS)[number];

export const PAPER_KINDS = ["plain", "lined", "dotted", "squared", "gingham", "kraft"] as const;
/** The card a sheet is made of; of gingham, the thread its bands are woven in. */
export const PAPER_TONES = ["white", "kraft", "sky"] as const;
export type Paper = {
  kind: (typeof PAPER_KINDS)[number];
  tone: (typeof PAPER_TONES)[number];
};

/** Black, white, and the card colours by name, or any colour from the picker. */
export const CARD_COLOURS = [
  "black",
  "white",
  "sky",
  "chili",
  "corn",
  "pandan",
  "aubergine",
  "kraft",
] as const;
export type Colour = (typeof CARD_COLOURS)[number] | `#${string}`;

export const ALIGNMENTS = ["left", "centre", "right"] as const;
export type Alignment = (typeof ALIGNMENTS)[number];

type ItemBase = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees, clockwise. */
  tilt: number;
};

export type TextBox = ItemBase & {
  kind: "text";
  text: string;
  /** The line breaks the browser made when editing ended; every drawing uses these. */
  lines: string[];
  typeface: TypefaceId;
  size: number;
  weight: number;
  italic: boolean;
  underline: boolean;
  colour: Colour;
  align: Alignment;
  /** A multiple of the size. */
  lineSpacing: number;
};

/** Stickers, tape, photos, and drawings join this union with their parts. */
export type Item = TextBox;

export type Page = {
  id: string;
  bookId: string;
  paper: Paper;
  /** In drawing order: the last lies on top. */
  items: Item[];
};

export type Book = {
  id: string;
  title: string;
  model: Model;
  /** In the order of the book. */
  pages: Page[];
  lastPage: number;
  mostFilledPages: number;
  createdAt: number;
  openedAt: number;
  backedUpAt: number | null;
  changedSinceBackup: string[];
  isExample: boolean;
  schemaVersion: typeof SCHEMA_VERSION;
};
