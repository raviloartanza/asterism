/**
 * What a book is (docs/ARCHITECTURE.md, Data Model). Positions and sizes are in page units
 * (GLOSSARY.md, Unit); an item's place is its centre, and it tilts about that centre.
 */
import type { Constellation } from "./constellation";
import type { TypefaceId } from "./typefaces";

export const SCHEMA_VERSION = 1;
export const PAGE_WIDTH = 1080;
export const PAGE_HEIGHT = 1440;
export const NEW_BOOK_PAGES = 12;
export const MAX_PAGES = 60;

/** The five papers and their four colours (PRD FR-16). */
export const PAPER_KINDS = ["plain", "textured", "lined", "squared", "dotted"] as const;
export const PAPER_TONES = ["white", "cream", "grey", "black"] as const;
export type Paper = {
  kind: (typeof PAPER_KINDS)[number];
  tone: (typeof PAPER_TONES)[number];
};

/** Black, white, and the map colours by name (DESIGN.md, Color), or any colour from the picker. */
export const NAMED_COLOURS = [
  "black",
  "white",
  "rubric",
  "rose",
  "ochre",
  "verdigris",
  "dusk",
  "midnight",
  // A light and a deep tone of each map colour (colour.ts).
  "rubric-light",
  "rubric-deep",
  "rose-light",
  "rose-deep",
  "ochre-light",
  "ochre-deep",
  "verdigris-light",
  "verdigris-deep",
  "dusk-light",
  "dusk-deep",
  "midnight-light",
  "midnight-deep",
] as const;
/** Writing left in the ink of its paper, which follows the paper when that changes (DESIGN.md, Papers). */
export const PAPER_INK = "paper-ink";
export type Colour = (typeof NAMED_COLOURS)[number] | typeof PAPER_INK | `#${string}`;

/** The colour writing is shown in on a paper of this colour: its own ink is black, and white on black. */
export const inkOn = (colour: Colour, tone: Paper["tone"]): Colour =>
  colour !== PAPER_INK ? colour : tone === "black" ? "white" : "black";

/** What writing is made of: ink in its colour, or foil, which has a colour of its own. */
export const FINISHES = ["ink", "gold", "silver"] as const;
export type Finish = (typeof FINISHES)[number];

/** Room between letters, as a share of their size: the slider's range and the schema's. */
export const LETTER_SPACING = { min: -0.05, max: 0.4 } as const;
/** A line's height as a multiple of its size. */
export const LINE_SPACING = { min: 0.8, max: 3 } as const;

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

/** The sizes letters may have, in page units. */
export const SIZE = { min: 8, max: 400 } as const;

/** What a box can be given from its bar and its panel: everything but its words and its place. */
export type Look = Pick<
  TextBox,
  "typeface" | "size" | "weight" | "italic" | "underline" | "colour" | "finish" | "align" | "letterSpacing" | "lineSpacing"
>;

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
  finish: Finish;
  align: Alignment;
  /** Room between letters, as a share of the size. */
  letterSpacing: number;
  /** A multiple of the size. */
  lineSpacing: number;
  /** Its width follows its words, up to the page's margin; else it has the width it was given. */
  follows: boolean;
};

/** How a photo is held on the page (GLOSSARY.md, Mount; DESIGN.md, Photos and Mounts). */
export const MOUNTS = ["none", "border", "corners", "taped", "torn"] as const;
export type Mount = (typeof MOUNTS)[number];

/** A stored photo's longer side, at most (docs/SECURITY.md, Input Validation). */
export const PHOTO_EDGE = 2048;
/** How long a photo's description for screen readers may be. */
export const DESCRIPTION = 500;

/** A rectangle in a photo's own measure, its pixels. */
export type Crop = { x: number; y: number; width: number; height: number };

/** A print on the page: its place and size are the print's, without what its mount adds round it. */
export type Photo = ItemBase & {
  kind: "photo";
  /** The stored photo. */
  photo: string;
  /** The piece of it the print shows; it has the print's shape. */
  crop: Crop;
  mount: Mount;
  /** What is irregular about its torn edge and its tape comes from this. */
  seed: number;
  description: string;
};

/** Stickers, tape, and drawings join this union with their parts. */
export type Item = TextBox | Photo;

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
  /** The figure on the cover; absent while the book is unopened. */
  constellation?: Constellation;
  /** In the order of the book. */
  pages: Page[];
  lastPage: number;
  createdAt: number;
  openedAt: number;
  backedUpAt: number | null;
  changedSinceBackup: string[];
  schemaVersion: typeof SCHEMA_VERSION;
};
