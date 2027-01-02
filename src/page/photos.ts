/**
 * The pictures of photo items, decoded when a page is about to be drawn and kept within a
 * budget of memory: a book of a hundred photos is never decoded at once. The stored small copy
 * serves thumbnails and the page overview, a copy of middle size most of an open page, and the
 * whole picture only what is drawn large.
 */
import type { Item, Photo, Sticker } from "@/book/types";
import { shapeFor } from "./cutouts";
import { SMALL_EDGE } from "./photo-rewrite";

/** A stored photo, as whoever keeps them gives it. */
export type PhotoSource = { blob: Blob; small: Blob; width: number; height: number };
export type Level = "small" | "mid" | "whole";
/** A decoded picture, and how many of its pixels a pixel of the stored photo has become. */
export type Decoded = { image: ImageBitmap; scale: number };

type Entry = { decoded: Decoded | null; bytes: number; held: number; ready: Promise<void> };

const MB = 1024 * 1024;
/** The longer side of the copy made in memory for a print of middle size, on an open page. */
const MID = 1280;
/** A copy serves while it has this many pixels to each one drawn, so that none of it is soft. */
const TO_SPARE = 1.5;

let read: (id: string) => Promise<PhotoSource | null> = async () => null;
let budget = 0;
/** By id and level, the least lately used first. */
const entries = new Map<string, Entry>();
const sources = new Map<string, Promise<PhotoSource | null>>();
/** The sources that have arrived, for what has to be painted in the same frame. */
const arrived = new Map<string, PhotoSource>();
let bytes = 0;

const phone = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/** Where the photos come from, told by the application; told the same again, nothing is let go. */
export function servePhotos(from: typeof read, most = (phone() ? 128 : 256) * MB) {
  if (from === read) return;
  read = from;
  budget = most;
  for (const entry of entries.values()) entry.decoded?.image.close();
  entries.clear();
  sources.clear();
  arrived.clear();
  bytes = 0;
}

const sourceOf = (id: string) => {
  let source = sources.get(id);
  if (!source) {
    sources.set(id, (source = read(id).catch(() => null)));
    // What was not there may be there at the next asking.
    void source.then((found) => void (found ? arrived.set(id, found) : sources.delete(id)));
  }
  return source;
};

/** The size of a stored photo in its own pixels; null where there is none. */
export async function naturalSize(id: string) {
  const source = await sourceOf(id);
  return source && { width: source.width, height: source.height };
}

const key = (id: string, level: Level) => `${level} ${id}`;

/** What an item draws of a stored photo: which one, and how many of its pixels go across it. */
type Shown = { photo: string; across: number };

function shownFrom(item: Item): Shown | null {
  if (item.kind === "photo") return { photo: item.photo, across: item.crop.width };
  const shape = item.kind === "sticker" ? shapeFor(item.cutout) : null;
  return shape && { photo: shape.photo, across: shape.box.width };
}

/** The copy that has pixels enough for an item drawn with `pixels` to a page unit. */
function levelOf(item: Item, { across }: Shown, source: PhotoSource, pixels: number): Level {
  const longer = Math.max(source.width, source.height);
  /** How long the whole picture's longer side would be, drawn as this of it is. */
  const drawn = ((item.width * pixels) / across) * longer;
  if (drawn <= SMALL_EDGE / TO_SPARE) return "small";
  return drawn <= MID / TO_SPARE && longer > MID ? "mid" : "whole";
}

function decode(level: Level, source: PhotoSource) {
  if (level === "small") return createImageBitmap(source.small);
  if (level === "whole") return createImageBitmap(source.blob);
  const by = MID / Math.max(source.width, source.height);
  return createImageBitmap(source.blob, {
    resizeWidth: Math.round(source.width * by),
    resizeHeight: Math.round(source.height * by),
    resizeQuality: "high",
  });
}

function entryOf(id: string, level: Level, source: PhotoSource) {
  const name = key(id, level);
  let entry = entries.get(name);
  if (!entry) {
    const made: Entry = { decoded: null, bytes: 0, held: 0, ready: Promise.resolve() };
    made.ready = decode(level, source).then(
      (image) => {
        made.decoded = { image, scale: image.width / source.width };
        made.bytes = image.width * image.height * 4;
        bytes += made.bytes;
      },
      () => void entries.delete(name),
    );
    entry = made;
  }
  entries.delete(name);
  entries.set(name, entry);
  return entry;
}

function trim() {
  for (const [name, entry] of entries) {
    if (bytes <= budget) return;
    if (entry.held || !entry.decoded) continue;
    entry.decoded.image.close();
    bytes -= entry.bytes;
    entries.delete(name);
  }
}

const LARGER: Record<Level, readonly Level[]> = { small: ["small", "mid", "whole"], mid: ["mid", "whole"], whole: ["whole"] };

/** What is decoded of a photo now: a larger copy serves wherever a smaller one would. */
export function decodedPhoto(id: string, level: Level): Decoded | null {
  for (const one of LARGER[level]) {
    const found = entries.get(key(id, one))?.decoded;
    if (found) return found;
  }
  return null;
}

export type Held = {
  /** The picture to draw an item's print from; null where it cannot be had. */
  of(item: Photo | Sticker, pixels: number): Decoded | null;
  /** Whether any of them is not there. */
  missing: boolean;
  release(): void;
};

/**
 * Decodes what the photos among `items` need to be drawn with `pixels` to a page unit, and
 * keeps it until released.
 */
export async function holdPhotos(items: readonly Item[], pixels: number): Promise<Held> {
  const taken: Entry[] = [];
  const got = new Map<string, Decoded | null>();
  let missing = false;
  await Promise.all(
    items.map(async (item) => {
      const shown = shownFrom(item);
      if (!shown) return;
      const source = await sourceOf(shown.photo);
      if (!source) return void (missing = true);
      const entry = entryOf(shown.photo, levelOf(item, shown, source, pixels), source);
      entry.held++;
      taken.push(entry);
      await entry.ready;
      if (entry.decoded) got.set(item.id, entry.decoded);
      else missing = true;
    }),
  );
  let released = false;
  return {
    of: (item) => got.get(item.id) ?? null,
    missing,
    release() {
      if (released) return;
      released = true;
      for (const entry of taken) entry.held--;
      trim();
    },
  };
}

/**
 * The same, at once, where all of it is decoded already: a page that comes to rest paints its
 * photos in the frame it appears in. Null where any of them has still to be fetched.
 */
export function peekPhotos(items: readonly Item[], pixels: number): Held | null {
  const got = new Map<string, Decoded>();
  for (const item of items) {
    const shown = shownFrom(item);
    if (!shown) continue;
    const source = arrived.get(shown.photo);
    const found = source && decodedPhoto(shown.photo, levelOf(item, shown, source, pixels));
    if (!found) return null;
    got.set(item.id, found);
  }
  return { of: (item) => got.get(item.id) ?? null, missing: false, release: () => {} };
}
