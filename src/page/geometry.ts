/** Where a box is on the page, in page units, and where its lines lie inside it. */
import { textHeight } from "@/book/new";
import { PAGE_HEIGHT, PAGE_WIDTH, type Paper, type TextBox } from "@/book/types";
import { LAST_RULE, RULES } from "./rules";

export type Point = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number; tilt: number };

export const MIN_WIDTH = 120;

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

/**
 * The box with another size, a point of its upper side where it was: at `across` of its width,
 * its left corner (0), its middle (0.5), or its right corner (1). Text grows away from where
 * it is held.
 */
export function sizedFromTop<T extends Box>(box: T, width: number, height: number, across = 0): T {
  const held = offset(box, (across - 0.5) * box.width, -box.height / 2);
  const by = turned({ x: (0.5 - across) * width, y: height / 2 }, box.tilt);
  return { ...box, width, height, x: held.x + by.x, y: held.y + by.y };
}

export const grownFromTop = <T extends Box>(box: T, height: number) => sizedFromTop(box, box.width, height);

/**
 * The least width a box can be given. One that follows a few words is narrower than any that
 * is made so: it is not widened for that, and goes down to one letter's room.
 */
export const leastWidth = ({ width, size }: { width: number; size: number }) =>
  width < MIN_WIDTH ? Math.min(width, size) : MIN_WIDTH;

export const resized = <T extends Box & { size: number }>(box: T, width: number, height: number) =>
  sizedFromTop(box, Math.min(PAGE_WIDTH, Math.max(leastWidth(box), width)), height);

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
  const tilt = ((((Math.round(degrees) + 180) % 360) + 360) % 360) - 180;
  return keptOnPage({ ...box, tilt });
}

export type FontMetrics = { ascent: number; descent: number };
export type Line = { text: string; x: number; baseline: number; anchor: "start" | "middle" | "end" };

/**
 * How far below the top of its line a baseline lies. The browser gives the half above the
 * words whole units only; the field follows it, so this does too.
 */
const baselineIn = (height: number, { ascent, descent }: FontMetrics) =>
  Math.floor((height - (ascent + descent)) / 2) + ascent;

/** On lined and squared paper the letters stand this far above the line (DESIGN.md, Typography). */
const ABOVE = 6;
/** The largest letters one line of the paper holds; larger ones take two lines each, or more. */
const PER_LINE = 50;

/** Whether a box stands on lines here: on lined and squared paper, while it is not tilted. */
export const ruledUnder = (box: TextBox, paper: Paper) =>
  box.tilt === 0 && (paper.kind === "lined" || paper.kind === "squared");

/**
 * A box as it lies on a paper. On lined and squared paper its lines keep the paper's pace,
 * its letters standing above the lines and never on them: this is derived whenever a page is
 * drawn and never stored, so the box keeps its own spacing for the day it lies elsewhere.
 * Tilted text goes free. Where the wider pace would pass the page's bottom the box moves
 * up, or, with `stay`, is left to pass it; one too long for that keeps its own spacing.
 */
export function onPaper(box: TextBox, paper: Paper, metrics: FontMetrics, stay = false): TextBox {
  if (!ruledUnder(box, paper)) return box;
  const pace = RULES.pitch * Math.max(1, Math.ceil(box.size / PER_LINE));
  const height = pace * Math.max(1, box.lines.length);
  const down = baselineIn(pace, metrics);
  const topAt = (line: number) => RULES.first + line * RULES.pitch - ABOVE - down;
  // Lined paper has no line above its first; squared paper is ruled up to the page's top.
  const lowest = paper.kind === "lined" ? 0 : Math.ceil((down + ABOVE - RULES.first) / RULES.pitch);
  const within = Math.floor((PAGE_HEIGHT - height - topAt(0)) / RULES.pitch);
  // On lined paper nothing is written below the last line: the first of so many stands that
  // many paces above it.
  const highest = paper.kind === "lined" ? Math.min(within, (LAST_RULE - RULES.first - height + pace) / RULES.pitch) : within;
  if (!stay && highest < lowest) return box;
  // The line its first letters are nearest to.
  const own = box.y - box.height / 2 + baselineIn(box.size * box.lineSpacing, metrics);
  const nearest = Math.max(lowest, Math.round((own + ABOVE - RULES.first) / RULES.pitch));
  const line = stay ? nearest : Math.min(highest, nearest);
  return { ...box, lineSpacing: pace / box.size, height, y: topAt(line) + height / 2 };
}

/** Whether the last line of a box, as shown, would stand below the last of lined paper. */
export function pastLastLine(shown: TextBox, paper: Paper, metrics: FontMetrics): boolean {
  if (paper.kind !== "lined" || !ruledUnder(shown, paper)) return false;
  const pace = shown.size * shown.lineSpacing;
  return shown.y + shown.height / 2 - pace + baselineIn(pace, metrics) + ABOVE > LAST_RULE + 1e-6;
}

/**
 * A box as it is kept, from how it was shown: its own spacing again, its first line where
 * it stood.
 */
export function offPaper(shown: TextBox, lineSpacing: number, metrics: FontMetrics): TextBox {
  if (shown.lineSpacing === lineSpacing) return shown;
  const height = textHeight({ ...shown, lineSpacing });
  const lower = baselineIn(shown.size * shown.lineSpacing, metrics) - baselineIn(shown.size * lineSpacing, metrics);
  const y = shown.y - shown.height / 2 + lower + height / 2;
  return { ...shown, lineSpacing, height, y: Math.min(PAGE_HEIGHT, Math.max(0, y)) };
}

const ANCHORS = { left: "start", centre: "middle", right: "end" } as const;
/** Where across a box its lines are held, by their alignment. */
export const ACROSS = { left: 0, centre: 0.5, right: 1 } as const;

/**
 * Where each stored line is drawn, in the box's own units. The baseline is where a browser
 * puts it: the font's height in the middle of the line. The flat page and drawPage both
 * take it from here, and so does the text field's own layout.
 */
export function layoutLines(box: TextBox, { ascent, descent }: FontMetrics): Line[] {
  const height = box.size * box.lineSpacing;
  const baseline = baselineIn(height, { ascent, descent });
  return box.lines.map((text, index) => ({
    text,
    x: box.width * ACROSS[box.align],
    baseline: index * height + baseline,
    anchor: ANCHORS[box.align],
  }));
}
