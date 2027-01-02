/**
 * The rules of a photo on a page (DESIGN.md, Photos and Mounts): how large it lands, where its
 * mount ends, and how it is cropped. A crop never opens a gap: the frame is always full.
 *
 * A place or a movement given here is in page units along the photo's own axes, from the
 * middle of its print; a crop is in the photo's pixels.
 */
import type { Book, Crop, Mount, Photo } from "./types";

export type Measure = { width: number; height: number };

/** A landing photo's longer side, and the least it may be. */
const LANDS = { long: 560, least: 160 };
/** The shortest side a crop may have: any nearer and there is nothing left to see. */
const LEAST_PIXELS = 64;
/** The least a pulled frame may measure on the page, a side. */
const LEAST_FRAME = 80;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** A hundredth of a unit is finer than any screen or export shows. */
const fine = (value: number) => Math.round(value * 100) / 100;

/** How large a photo lies when it arrives: never larger than its own pixels allow. */
export function landed({ width, height }: Measure): Measure {
  const long = Math.max(width, height);
  const scale = Math.max(LANDS.least, Math.min(LANDS.long, long)) / long;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function newPhoto({
  natural,
  ...given
}: Pick<Photo, "id" | "photo" | "x" | "y" | "mount" | "seed"> & { natural: Measure }): Photo {
  const { id, photo, x, y, mount, seed } = given;
  return {
    id,
    kind: "photo",
    photo,
    x,
    y,
    ...landed(natural),
    tilt: 0,
    crop: { x: 0, y: 0, width: natural.width, height: natural.height },
    mount,
    seed,
    description: "",
  };
}

/** How far a mount reaches beyond the print, on every side: tape and corners lie on it. */
export function mountMargin({ mount, width, height }: Measure & { mount: Mount }): number {
  const short = Math.min(width, height);
  if (mount === "border") return Math.max(16, short * 0.06);
  // The white core of the paper, 6 to 18 units wide: this is its usual width.
  return mount === "torn" ? clamp(short * 0.028, 8, 14) : 0;
}

/** The largest piece of a photo that has this shape (width by height), from its middle. */
export function cover({ width, height }: Measure, shape: number): Crop {
  const w = Math.max(1, Math.round(Math.min(width, height * shape)));
  const h = Math.max(1, Math.round(Math.min(height, width / shape)));
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), width: w, height: h };
}

/** Another picture in the same print. Its description said what the other one showed. */
export function replaced(item: Photo, photo: string, natural: Measure): Photo {
  return { ...item, photo, crop: cover(natural, item.width / item.height), description: "" };
}

/** Page units per pixel of the photo, as it lies. */
const scaleOf = (item: Photo) => item.width / item.crop.width;

/** A crop put inside its photo, in whole pixels. */
function within({ x, y, width, height }: Crop, natural: Measure): Crop {
  const w = clamp(Math.round(width), 1, natural.width);
  const h = clamp(Math.round(height), 1, natural.height);
  return { x: clamp(Math.round(x), 0, natural.width - w), y: clamp(Math.round(y), 0, natural.height - h), width: w, height: h };
}

/** The picture moved under its frame. */
export function slid(item: Photo, natural: Measure, dx: number, dy: number): Photo {
  const scale = scaleOf(item);
  const { crop } = item;
  return { ...item, crop: within({ ...crop, x: crop.x - dx / scale, y: crop.y - dy / scale }, natural) };
}

/** As much of the photo as the frame can hold: nought of it enlarged. */
const whole = (item: Photo, natural: Measure) => cover(natural, item.crop.width / item.crop.height);

/** How far the picture is enlarged: 1 where the frame holds as much of it as it can. */
export const zoomOf = (item: Photo, natural: Measure) => whole(item, natural).width / item.crop.width;

export function zoomRange(item: Photo, natural: Measure) {
  const full = whole(item, natural);
  return { min: 1, max: Math.max(1, Math.min(full.width, full.height) / LEAST_PIXELS) };
}

/** The picture made larger or smaller about a point of the frame, which keeps its pixel. */
export function enlarged(item: Photo, natural: Measure, by: number, at = { x: 0, y: 0 }): Photo {
  return zoomedTo(item, natural, zoomOf(item, natural) * by, at);
}

export function zoomedTo(item: Photo, natural: Measure, zoom: number, at = { x: 0, y: 0 }): Photo {
  const { min, max } = zoomRange(item, natural);
  const { crop } = item;
  const scale = scaleOf(item);
  const width = whole(item, natural).width / clamp(zoom, min, max);
  const height = (width * crop.height) / crop.width;
  // The pixel under the point, and where that point lies across the frame.
  const across = 0.5 + at.x / item.width;
  const down = 0.5 + at.y / item.height;
  const px = crop.x + crop.width / 2 + at.x / scale;
  const py = crop.y + crop.height / 2 + at.y / scale;
  return { ...item, crop: within({ x: px - across * width, y: py - down * height, width, height }, natural) };
}

export type Side = "nw" | "n" | "ne" | "east" | "se" | "s" | "sw" | "west";

/** Which edges a handle moves: -1 the left or upper one, 1 the right or lower one. */
const PULLS: Record<Side, [number, number]> = {
  nw: [-1, -1],
  n: [0, -1],
  ne: [1, -1],
  east: [1, 0],
  se: [1, 1],
  s: [0, 1],
  sw: [-1, 1],
  west: [-1, 0],
};

/** A print given another piece of its picture, the pixels staying where they lie on the page. */
function cut(item: Photo, next: Crop): Photo {
  const { crop, tilt } = item;
  const scale = scaleOf(item);
  // The middle of the new piece from that of the old one, then turned with the print.
  const dx = (next.x + next.width / 2 - crop.x - crop.width / 2) * scale;
  const dy = (next.y + next.height / 2 - crop.y - crop.height / 2) * scale;
  const turn = (tilt * Math.PI) / 180;
  return {
    ...item,
    x: fine(item.x + dx * Math.cos(turn) - dy * Math.sin(turn)),
    y: fine(item.y + dx * Math.sin(turn) + dy * Math.cos(turn)),
    width: fine(next.width * scale),
    height: fine(next.height * scale),
    crop: next,
  };
}

/**
 * The frame pulled by a side or a corner, over a picture that lies still. A movement given on
 * the page is turned into the print's own axes first. `shape`, width by height, is kept.
 */
export function pulled(item: Photo, natural: Measure, side: Side, dx: number, dy: number, shape: number | null): Photo {
  const turn = (item.tilt * Math.PI) / 180;
  const scale = scaleOf(item);
  const along = (dx * Math.cos(turn) + dy * Math.sin(turn)) / scale;
  const down = (-dx * Math.sin(turn) + dy * Math.cos(turn)) / scale;
  const [h, v] = PULLS[side];
  const { crop } = item;
  const least = Math.min(LEAST_FRAME / scale, crop.width, crop.height);
  // Room from the edge that stays to the photo's own edge; both ways where no edge is held.
  const room = (start: number, size: number, of: number, way: number) =>
    way > 0 ? of - start : way < 0 ? start + size : 2 * Math.min(start + size / 2, of - start - size / 2);
  const wide = room(crop.x, crop.width, natural.width, h);
  const high = room(crop.y, crop.height, natural.height, v);
  let width = clamp(crop.width + h * along, least, wide);
  let height = clamp(crop.height + v * down, least, high);
  if (shape) {
    // The side that was pulled leads; of a corner, the one pulled further.
    const byWidth = v === 0 || (h !== 0 && Math.abs(h * along) >= Math.abs(v * down) * shape);
    width = byWidth ? width : height * shape;
    const most = Math.min(wide, high * shape);
    width = clamp(width, Math.min(Math.max(least, least * shape), most), most);
    height = width / shape;
  }
  const w = clamp(Math.round(width), 1, natural.width);
  const t = clamp(Math.round(height), 1, natural.height);
  const from = (start: number, size: number, next: number, way: number) =>
    way > 0 ? start : way < 0 ? start + size - next : start + (size - next) / 2;
  return cut(item, within({ x: from(crop.x, crop.width, w, h), y: from(crop.y, crop.height, t, v), width: w, height: t }, natural));
}

/**
 * Another shape for the frame, over about the same piece of the picture: the area it showed,
 * as far as the photo has it, about the same middle, its pixels as large as they were.
 */
export function shaped(item: Photo, natural: Measure, shape: number): Photo {
  const { crop } = item;
  const area = crop.width * crop.height;
  const fit = Math.min(1, natural.width / Math.sqrt(area * shape), natural.height / Math.sqrt(area / shape));
  const width = Math.sqrt(area * shape) * fit;
  const height = width / shape;
  const next = within(
    { x: crop.x + (crop.width - width) / 2, y: crop.y + (crop.height - height) / 2, width, height },
    natural,
  );
  return cut(item, next);
}

/** The shapes a crop may take (DESIGN.md, Photos and Mounts, Cropping). */
export const SHAPES = ["free", "taken", "square", "upright", "wide"] as const;
export type Shape = (typeof SHAPES)[number];

/** Width by height; null where the frame may have any. "taken" is the picture's own. */
export const ratioOf = (shape: Shape, natural: Measure) =>
  ({ free: null, taken: natural.width / natural.height, square: 1, upright: 3 / 4, wide: 4 / 3 })[shape];

/** The cut-outs a sticker on some page of the book shows. */
export const usedCutouts = (book: Book) =>
  new Set(book.pages.flatMap((page) => page.items.flatMap((item) => (item.kind === "sticker" ? [item.cutout] : []))));

/** The stored photos the book's pages show, whole or as a piece cut out of them. */
export function usedPhotos(book: Book) {
  const cut = usedCutouts(book);
  return new Set([
    ...book.pages.flatMap((page) => page.items.flatMap((item) => (item.kind === "photo" ? [item.photo] : []))),
    ...book.cutouts.flatMap((cutout) => (cut.has(cutout.id) ? [cutout.photo] : [])),
  ]);
}
