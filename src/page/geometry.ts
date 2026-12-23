/** Where a box is on the page, in page units, and where its lines lie inside it. */
import { PAGE_HEIGHT, PAGE_WIDTH, type TextBox } from "@/book/types";

export type Point = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number; tilt: number };

export const MIN_WIDTH = 120;
/** Degrees either side of level where a tilt settles level. */
const SNAP = 3;

/** Turns an offset by a tilt in degrees, clockwise as the page is seen. */
export function turned({ x, y }: Point, tilt: number): Point {
  const angle = (tilt * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

const offset = (box: Box, x: number, y: number): Point => {
  const by = turned({ x, y }, box.tilt);
  return { x: box.x + by.x, y: box.y + by.y };
};

/** Top left, top right, bottom right, bottom left. */
export function corners(box: Box): Point[] {
  const w = box.width / 2;
  const h = box.height / 2;
  return [offset(box, -w, -h), offset(box, w, -h), offset(box, w, h), offset(box, -w, h)];
}

export const topLeft = (box: Box) => offset(box, -box.width / 2, -box.height / 2);

export function bounds(box: Box) {
  const all = corners(box);
  const xs = all.map((point) => point.x);
  const ys = all.map((point) => point.y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

export const withinBottom = (box: Box) => bounds(box).bottom <= PAGE_HEIGHT + 1e-6;

/** The box with another size, its first corner where it was: text grows away from its start. */
function sizedFromTop<T extends Box>(box: T, width: number, height: number): T {
  const start = topLeft(box);
  const half = turned({ x: width / 2, y: height / 2 }, box.tilt);
  return { ...box, width, height, x: start.x + half.x, y: start.y + half.y };
}

export const grownFromTop = <T extends Box>(box: T, height: number) => sizedFromTop(box, box.width, height);

export const resized = <T extends Box>(box: T, width: number, height: number) =>
  sizedFromTop(box, Math.min(PAGE_WIDTH, Math.max(MIN_WIDTH, width)), height);

/** Shifts the box until it lies on the page; one longer than the page is centred that way. */
export function keptOnPage<T extends Box>(box: T): T {
  const { left, top, right, bottom } = bounds(box);
  const shift = (from: number, to: number, size: number) => {
    if (to - from > size) return size / 2 - (from + to) / 2;
    if (from < 0) return -from;
    return to > size ? size - to : 0;
  };
  const x = box.x + shift(left, right, PAGE_WIDTH);
  const y = box.y + shift(top, bottom, PAGE_HEIGHT);
  // The centre is what is stored, and it has to be on the page.
  return {
    ...box,
    x: Math.min(PAGE_WIDTH, Math.max(0, x)),
    y: Math.min(PAGE_HEIGHT, Math.max(0, y)),
  };
}

export const moved = <T extends Box>(box: T, dx: number, dy: number) =>
  keptOnPage({ ...box, x: box.x + dx, y: box.y + dy });

export function tilted<T extends Box>(box: T, degrees: number): T {
  let tilt = ((((Math.round(degrees) + 180) % 360) + 360) % 360) - 180;
  if (Math.abs(tilt) < SNAP) tilt = 0;
  return keptOnPage({ ...box, tilt });
}

export type FontMetrics = { ascent: number; descent: number };
export type Line = { text: string; x: number; baseline: number; anchor: "start" | "middle" | "end" };

const ANCHORS = { left: "start", centre: "middle", right: "end" } as const;
const ACROSS = { left: 0, centre: 0.5, right: 1 } as const;

/**
 * Where each stored line is drawn, in the box's own units. The baseline is where a browser
 * puts it: the font's height in the middle of the line. The flat page and drawPage both
 * take it from here, and so does the text field's own layout.
 */
export function layoutLines(box: TextBox, { ascent, descent }: FontMetrics): Line[] {
  const height = box.size * box.lineSpacing;
  // The browser gives the half above the words whole units only; the field follows it, so this does too.
  const baseline = Math.floor((height - (ascent + descent)) / 2) + ascent;
  return box.lines.map((text, index) => ({
    text,
    x: box.width * ACROSS[box.align],
    baseline: index * height + baseline,
    anchor: ANCHORS[box.align],
  }));
}
