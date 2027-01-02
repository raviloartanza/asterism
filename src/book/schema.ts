/**
 * The schema a stored or imported book is read through (docs/SECURITY.md, Input Validation):
 * every field is listed with its range or its length, an unknown field is dropped, and a
 * wrong one stops the reading.
 */
import { FIGURE_MAX, FIGURE_MIN, SQUARE, type Constellation, type Line, type Point } from "./constellation";
import type { BookRecord } from "./record";
import { TYPEFACES } from "./typefaces";
import { MAX_CUT_POINTS } from "./cut-line";
import { ALIGNMENTS, DRAWING_POINTS, DRAWING_STROKES, LINE_WIDTHS, METALS, PAGE_POINTS, PLANE, STROKE_POINTS, strideOf, TENTHS, type Drawing, type Stroke, CUTOUT_NAME, MAX_CUTOUTS, DESCRIPTION, FINISHES, LETTER_SPACING, LINE_SPACING, MAX_PAGES, MOUNTS, NAMED_COLOURS, PAGE_HEIGHT, PAGE_WIDTH, PAPER_KINDS, PAPER_TONES, PAPER_INK, PHOTO_EDGE, SCHEMA_VERSION, type Book, type Colour, type Crop, type Cutout, type Item, type Page, type Paper, type Photo, type Sticker, type TextBox, SIZE } from "./types";

export type Read<T> = { ok: true; value: T } | { ok: false; at: string };

class Refused {
  constructor(readonly at: string) {}
}

type Reader<T> = (value: unknown, at: string) => T;

const refuseUnless = (fits: boolean, at: string) => {
  if (!fits) throw new Refused(at);
};

const number =
  (min: number, max: number, whole = false): Reader<number> =>
  (value, at) => {
    refuseUnless(typeof value === "number" && value >= min && value <= max, at);
    refuseUnless(!whole || Number.isInteger(value), at);
    return value as number;
  };

const text =
  (max: number, min = 0): Reader<string> =>
  (value, at) => {
    refuseUnless(typeof value === "string" && value.length >= min && value.length <= max, at);
    return value as string;
  };

const flag: Reader<boolean> = (value, at) => {
  refuseUnless(typeof value === "boolean", at);
  return value as boolean;
};

const oneOf =
  <const T extends string | number>(...allowed: readonly T[]): Reader<T> =>
  (value, at) => {
    refuseUnless(allowed.includes(value as T), at);
    return value as T;
  };

const list =
  <T>(item: Reader<T>, max: number, min = 0): Reader<T[]> =>
  (value, at) => {
    refuseUnless(Array.isArray(value) && value.length >= min && value.length <= max, at);
    return (value as unknown[]).map((entry, index) => item(entry, join(at, String(index))));
  };

const record =
  <T>(fields: { [K in keyof T]: Reader<T[K]> }): Reader<T> =>
  (value, at) => {
    refuseUnless(typeof value === "object" && value !== null && !Array.isArray(value), at);
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(fields) as (keyof T & string)[]) {
      const read = fields[key](source[key], join(at, key));
      // A field that may be left out is left out.
      if (read !== undefined) out[key] = read;
    }
    return out as T;
  };

const optional =
  <T>(reader: Reader<T>): Reader<T | undefined> =>
  (value, at) =>
    value === undefined ? undefined : reader(value, at);

/** A field a book written before there was one does not have: it reads as it looked then. */
const since =
  <T>(reader: Reader<T>, before: T): Reader<T> =>
  (value, at) =>
    value === undefined ? before : reader(value, at);

const join = (at: string, key: string) => (at ? `${at}.${key}` : key);

const id = text(64, 1);
const time = number(0, Number.MAX_SAFE_INTEGER);

const colour: Reader<Colour> = (value, at) => {
  refuseUnless(
    typeof value === "string" &&
      ((NAMED_COLOURS as readonly string[]).includes(value) || value === PAPER_INK || /^#[0-9a-f]{6}$/i.test(value)),
    at,
  );
  return value as Colour;
};

/** What every item has: where it is, how large, and how it is turned. */
const placed = {
  id,
  x: number(0, PAGE_WIDTH),
  y: number(0, PAGE_HEIGHT),
  width: number(1, PAGE_WIDTH * 2),
  height: number(0, PAGE_HEIGHT * 2),
  tilt: number(-180, 180),
};

const textBox = record<TextBox>({
  ...placed,
  kind: oneOf("text"),
  text: text(5000),
  lines: list(text(500), 200),
  typeface: oneOf(...TYPEFACES.map((face) => face.id)),
  size: number(SIZE.min, SIZE.max),
  weight: number(100, 900, true),
  italic: flag,
  underline: flag,
  colour,
  finish: since(oneOf(...FINISHES), "ink"),
  align: oneOf(...ALIGNMENTS),
  letterSpacing: since(number(LETTER_SPACING.min, LETTER_SPACING.max), 0),
  lineSpacing: number(LINE_SPACING.min, LINE_SPACING.max),
  follows: since(flag, false),
});

/** A piece of a stored photo: whole pixels, none of them beyond the longest side one can have. */
const crop: Reader<Crop> = (value, at) => {
  const read = record<Crop>({
    x: number(0, PHOTO_EDGE, true),
    y: number(0, PHOTO_EDGE, true),
    width: number(1, PHOTO_EDGE, true),
    height: number(1, PHOTO_EDGE, true),
  })(value, at);
  refuseUnless(read.x + read.width <= PHOTO_EDGE && read.y + read.height <= PHOTO_EDGE, at);
  return read;
};

const photo = record<Photo>({
  ...placed,
  kind: oneOf("photo"),
  height: number(1, PAGE_HEIGHT * 2),
  photo: id,
  crop,
  mount: oneOf(...MOUNTS),
  seed: number(0, 0xffffffff, true),
  description: text(DESCRIPTION),
});

const sticker = record<Sticker>({
  ...placed,
  kind: oneOf("sticker"),
  height: number(1, PAGE_HEIGHT * 2),
  cutout: id,
});

const onPhoto = number(0, PHOTO_EDGE);
const cutPoint: Reader<readonly [number, number]> = (value, at) => list(onPhoto, 2, 2)(value, at) as [number, number];

const cutout = record<Cutout>({
  id,
  bookId: id,
  photo: id,
  line: list(cutPoint, MAX_CUT_POINTS, 3),
  name: text(CUTOUT_NAME),
  kept: flag,
  added: time,
});

/**
 * The places of a stroke: whole numbers, by their thousands, so that none is named for
 * itself where one of them is wrong.
 */
const places =
  (stride: 2 | 3): Reader<number[]> =>
  (value, at) => {
    refuseUnless(Array.isArray(value) && value.length >= stride && value.length % stride === 0, at);
    const entries = value as unknown[];
    refuseUnless(entries.length <= STROKE_POINTS * stride, at);
    const far = PLANE * TENTHS;
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index] as number;
      const pressure = stride === 3 && index % 3 === 2;
      refuseUnless(Number.isInteger(entry) && entry >= (pressure ? 0 : -far) && entry <= (pressure ? 100 : far), at);
    }
    return entries.slice() as number[];
  };

const lineWidth = number(LINE_WIDTHS.min, LINE_WIDTHS.max);
const strokeOf = {
  pen: record<Extract<Stroke, { tool: "pen" }>>({ tool: oneOf("pen"), width: lineWidth, colour, finish: oneOf(...FINISHES), points: places(strideOf("pen")) }),
  marker: record<Extract<Stroke, { tool: "marker" }>>({ tool: oneOf("marker"), width: lineWidth, colour, points: places(strideOf("marker")) }),
  gold: record<Extract<Stroke, { tool: "gold" }>>({ tool: oneOf("gold"), width: lineWidth, finish: oneOf(...METALS), points: places(strideOf("gold")) }),
  eraser: record<Extract<Stroke, { tool: "eraser" }>>({ tool: oneOf("eraser"), width: lineWidth, points: places(strideOf("eraser")) }),
};

const stroke: Reader<Stroke> = (value, at) => {
  const tool = (value as { tool?: unknown } | null | undefined)?.tool;
  const reader = typeof tool === "string" && Object.hasOwn(strokeOf, tool) ? strokeOf[tool as Stroke["tool"]] : null;
  refuseUnless(reader !== null, join(at, "tool"));
  return (reader as Reader<Stroke>)(value, at);
};

/** How many places its strokes hold. */
const placesOf = (strokes: Stroke[]) => strokes.reduce((sum, one) => sum + one.points.length / strideOf(one.tool), 0);

const across = number(-PLANE, PLANE);
const span = number(0.1, PLANE * 2);
const drawingFields = record<Drawing>({
  ...placed,
  kind: oneOf("drawing"),
  height: number(0.1, PAGE_HEIGHT * 2),
  frame: record<Drawing["frame"]>({ x: across, y: across, width: span, height: span }),
  strokes: list(stroke, DRAWING_STROKES, 1),
  description: text(DESCRIPTION),
});

const drawing: Reader<Drawing> = (value, at) => {
  const read = drawingFields(value, at);
  refuseUnless(placesOf(read.strokes) <= DRAWING_POINTS, join(at, "strokes"));
  return read;
};

const item: Reader<Item> = (value, at) => {
  const kind = (value as { kind?: unknown } | null | undefined)?.kind;
  if (kind === "drawing") return drawing(value, at);
  return kind === "photo" ? photo(value, at) : kind === "sticker" ? sticker(value, at) : textBox(value, at);
};

const star = record<Point>({ x: number(0, SQUARE), y: number(0, SQUARE) });
const starNumber = number(0, FIGURE_MAX - 1, true);
const line: Reader<Line> = (value, at) => list(starNumber, 2, 2)(value, at) as Line;
/** As many lines as twelve stars have between them. */
const LINES = (FIGURE_MAX * (FIGURE_MAX - 1)) / 2;

/** Stars in their square, each on a line; lines between two of them, none laid twice. */
const constellation: Reader<Constellation> = (value, at) => {
  const read = record<Constellation>({
    stars: list(star, FIGURE_MAX, FIGURE_MIN),
    lines: list(line, LINES, 1),
  })(value, at);
  const { stars, lines } = read;
  refuseUnless(new Set(stars.map(({ x, y }) => `${x} ${y}`)).size === stars.length, join(at, "stars"));
  const laid = new Set(lines.map(([a, b]) => `${Math.min(a, b)} ${Math.max(a, b)}`));
  const fit = lines.every(([a, b]) => a !== b && a < stars.length && b < stars.length);
  refuseUnless(fit && laid.size === lines.length && new Set(lines.flat()).size === stars.length, join(at, "lines"));
  return read;
};

const paper = record<Paper>({ kind: oneOf(...PAPER_KINDS), tone: oneOf(...PAPER_TONES) });

const distinct = (entries: { id: string }[], at: string) => {
  refuseUnless(new Set(entries.map((entry) => entry.id)).size === entries.length, at);
};

const page: Reader<Page> = (value, at) => {
  const read = record<Page>({ id, bookId: id, paper, items: list(item, 500) })(value, at);
  distinct(read.items, join(at, "items"));
  const drawn = read.items.reduce((sum, one) => sum + (one.kind === "drawing" ? placesOf(one.strokes) : 0), 0);
  refuseUnless(drawn <= PAGE_POINTS, join(at, "items"));
  return read;
};

/** What a book and its record share. */
const cover = {
  id,
  title: text(120),
  constellation: optional(constellation),
  lastPage: number(0, MAX_PAGES - 1, true),
  createdAt: time,
  openedAt: time,
  backedUpAt: ((entry, at) => (entry === null ? null : time(entry, at))) as Reader<number | null>,
  changedSinceBackup: list(id, MAX_PAGES * 4),
  schemaVersion: oneOf(SCHEMA_VERSION),
};

const book: Reader<Book> = (value, at) => {
  const read = record<Book>({ ...cover, pages: list(page, MAX_PAGES, 1), cutouts: since(list(cutout, MAX_CUTOUTS), []) })(value, at);
  distinct(read.pages, join(at, "pages"));
  distinct(read.cutouts, join(at, "cutouts"));
  read.pages.forEach((entry, index) => {
    refuseUnless(entry.bookId === read.id, join(at, `pages.${index}.bookId`));
  });
  return read;
};

const bookRecord: Reader<BookRecord> = (value, at) => {
  const read = record<BookRecord>({ ...cover, pageIds: list(id, MAX_PAGES, 1) })(value, at);
  refuseUnless(new Set(read.pageIds).size === read.pageIds.length, join(at, "pageIds"));
  return read;
};

function reading<T>(reader: Reader<T>) {
  return (value: unknown): Read<T> => {
    try {
      return { ok: true, value: reader(value, "") };
    } catch (problem) {
      if (problem instanceof Refused) return { ok: false, at: problem.at };
      throw problem;
    }
  };
}

export const readColour = reading(colour);
export const readBook = reading(book);
export const readRecord = reading(bookRecord);
export const readPage = reading(page);
export const readItem = reading(item);
export const readCutout = reading(cutout);
export const readPaper = reading(paper);
export const readConstellation = reading(constellation);
