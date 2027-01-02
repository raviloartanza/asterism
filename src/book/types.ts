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
/** The most items a page holds. */
export const PAGE_ITEMS = 500;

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

/** How long the name of a cut-out may be, and how many a book may hold. */
export const CUTOUT_NAME = 60;
export const MAX_CUTOUTS = 2000;

/**
 * A piece cut out of a photo: a closed line over it, never a second picture (GLOSSARY.md,
 * Cut-out).
 */
export type Cutout = {
  id: string;
  /** The book it was cut in. */
  bookId: string;
  /** The stored photo it lies over. */
  photo: string;
  /** In the photo's own pixels, its last point joined to its first. */
  line: (readonly [number, number])[];
  name: string;
  /** "My stickers" lists it, and it outlives the book. */
  kept: boolean;
  added: number;
};

/** A sticker on the page: its place and size are its subject's, without the edge round it. */
export type Sticker = ItemBase & {
  kind: "sticker";
  /** The cut-out it shows. */
  cutout: string;
};

/** What draws, and what takes away (DESIGN.md, Drawing). */
export const DRAW_TOOLS = ["pen", "marker", "gold", "eraser"] as const;
export type DrawTool = (typeof DRAW_TOOLS)[number];

/** The metals of foil. */
export const METALS = ["gold", "silver"] as const;
export type Metal = (typeof METALS)[number];

/** Each tool's widths in page units: the slider's range, and what it has at first. */
export const TOOL_WIDTHS = {
  pen: { min: 4, max: 24, first: 8 },
  marker: { min: 16, max: 80, first: 40 },
  gold: { min: 6, max: 30, first: 12 },
  eraser: { min: 16, max: 120, first: 48 },
} as const satisfies Record<DrawTool, { min: number; max: number; first: number }>;

/** A stroke is stored in its drawing's own plane, in tenths of a unit: whole numbers. */
export const TENTHS = 10;
/**
 * The limits of what is drawn (docs/SECURITY.md, Input Validation). The hand is held to
 * none of them: a line as long as one may be goes on as another, and a drawing near its
 * own is left as it is while a new one is begun (drawing.ts).
 */
export const STROKE_POINTS = 4000;
export const DRAWING_STROKES = 2000;
export const DRAWING_POINTS = 60_000;
export const PAGE_POINTS = 240_000;
/** Of a page's places, the most that are ink: the rest is left for the eraser, which must
    never be refused on a full page. */
export const PAGE_INK_POINTS = 200_000;
/** How far a drawing's plane reaches from its middle, in units, and how wide a line of it may be. */
export const PLANE = 100_000;
export const LINE_WIDTHS = { min: 0.1, max: 2000 } as const;

/**
 * One line of a drawing (GLOSSARY.md, Stroke), from where the hand comes down to where it
 * lifts. `points` is a flat list: of the pen and of gold each place is across, down, and how
 * hard the hand bore on, 0 to 100; of the marker and the eraser, across and down alone.
 */
export type Stroke =
  | { tool: "pen"; width: number; colour: Colour; finish: Finish; points: number[] }
  | { tool: "marker"; width: number; colour: Colour; points: number[] }
  | { tool: "gold"; width: number; finish: Metal; points: number[] }
  /** It takes away what it passes over of the strokes before it, in its own drawing. */
  | { tool: "eraser"; width: number; points: number[] };

export const strideOf = (tool: Stroke["tool"]) => (tool === "pen" || tool === "gold" ? 3 : 2);
/** How many places some strokes have, which a drawing and a page may hold only so many of. */
export const placesOf = (strokes: readonly Stroke[]) =>
  strokes.reduce((sum, one) => sum + one.points.length / strideOf(one.tool), 0);

/** What was drawn on one page from taking up Draw until "Done" (GLOSSARY.md, Drawing). */
export type Drawing = ItemBase & {
  kind: "drawing";
  /** The part of the drawing's own plane that its box on the page shows. */
  frame: { x: number; y: number; width: number; height: number };
  /** In the order they were drawn. */
  strokes: Stroke[];
  description: string;
};

/** Tape joins this union with its part. */
export type Item = TextBox | Photo | Sticker | Drawing;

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
  /** Those cut in it, and those "My stickers" keeps from books before. */
  cutouts: Cutout[];
  lastPage: number;
  createdAt: number;
  openedAt: number;
  backedUpAt: number | null;
  changedSinceBackup: string[];
  schemaVersion: typeof SCHEMA_VERSION;
};
