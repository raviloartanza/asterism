/**
 * The selection frame and its handles (DESIGN.md, Selection frame): where the frame lies, what
 * each handle takes to be touched, and what a drag of each makes of the item. Plain sums, so
 * that they are tried without a browser and cost nothing while a pointer moves.
 */
import { PAGE_HEIGHT, PAGE_WIDTH, SIZE, type Item, type TextBox } from "@/book/types";
import { leastWidth, MIN_WIDTH, turned, type Point } from "./geometry";

/** The handles, and where each sits on the frame's edge: across and down. */
export const GRIPS = {
  nw: [-1, -1],
  ne: [1, -1],
  se: [1, 1],
  sw: [-1, 1],
  west: [-1, 0],
  east: [1, 0],
  tilt: [0, -1],
} as const;

export type Grip = keyof typeof GRIPS;

type Box = { x: number; y: number; width: number; height: number; tilt: number };
/** The frame, in CSS pixels of its page: its middle, its sides, and its tilt. */
export type Frame = Box & {
  /** Where a handle lies on a shape of its own, from the middle; else on the frame's edge. */
  places?: Partial<Record<Grip, Point>>;
  /** The line round a shape: its path, and the CSS pixels to one of its measure. */
  line?: { d: string; x: number; y: number };
};

/**
 * What a handle takes to be touched (`target`), how far outward of the frame its middle lies
 * (`out`), and the smallest frame whose targets then leave each other free (`least`).
 */
export const REACH = {
  mouse: { target: 24, out: 6, least: 44 },
  finger: { target: 44, out: 14, least: 60 },
} as const;
/** How far out of the item the frame lies, so that its gold covers none of it. */
const CLEAR = 3;

const reachFor = (touch: boolean) => REACH[touch ? "finger" : "mouse"];

/** On the item's own edge, or as far out of a small one as its handles need. */
export function frameOf(box: Box, scale: number, touch: boolean): Frame {
  const { least } = reachFor(touch);
  return {
    x: box.x * scale,
    y: box.y * scale,
    width: Math.max(least, box.width * scale + CLEAR * 2),
    height: Math.max(least, box.height * scale + CLEAR * 2),
    tilt: box.tilt,
  };
}

/** Where a handle's target lies from the frame's middle, before the frame is tilted. */
export function placeOfGrip({ width, height, places }: Pick<Frame, "width" | "height" | "places">, grip: Grip, touch: boolean): Point {
  const [across, down] = GRIPS[grip];
  const { out } = reachFor(touch);
  const on = places?.[grip] ?? { x: (across * width) / 2, y: (down * height) / 2 };
  return { x: on.x + across * out, y: on.y + down * out };
}

export function targetsOf(frame: Frame, touch: boolean) {
  return (Object.keys(GRIPS) as Grip[]).map((grip) => {
    const by = turned(placeOfGrip(frame, grip, touch), frame.tilt);
    return { grip, x: frame.x + by.x, y: frame.y + by.y };
  });
}

/** The room the handles take, for what must never lie over one. */
export function reachOf(frame: Frame, touch: boolean) {
  const half = reachFor(touch).target / 2;
  const all = targetsOf(frame, touch);
  const xs = all.map((one) => one.x);
  const ys = all.map((one) => one.y);
  return {
    left: Math.min(...xs) - half,
    top: Math.min(...ys) - half,
    right: Math.max(...xs) + half,
    bottom: Math.max(...ys) + half,
  };
}

/** The least a photo's longer side is made: smaller, there is nothing left to take hold of. */
export const PHOTO_LEAST = 80;

/** An item at `by` times its size about the point `anchor`, its shape kept. */
const about = <T extends Item>(item: T, by: number, anchor: Point): T => ({
  ...item,
  width: item.width * by,
  height: item.height * by,
  x: anchor.x + (item.x - anchor.x) * by,
  y: anchor.y + (item.y - anchor.y) * by,
});

/** The item at `k` times its size about the point `anchor`: writing with its letters, in whole sizes. */
export function sized<T extends Item>(item: T, k: number, anchor: Point, exact = false): T {
  if (item.kind === "text") return lettersSized(item, k, anchor, exact) as T;
  const long = Math.max(item.width, item.height);
  const most = Math.min((PAGE_WIDTH * 2) / item.width, (PAGE_HEIGHT * 2) / item.height);
  return about(item, Math.min(most, Math.max(Math.min(1, PHOTO_LEAST / long), k)), anchor);
}

function lettersSized(box: TextBox, k: number, anchor: Point, exact: boolean): TextBox {
  // Whole sizes, within what a box may be: in letters, and in width.
  const least = Math.ceil(box.size * Math.max(SIZE.min / box.size, Math.min(MIN_WIDTH, box.width) / box.width));
  const most = Math.floor(box.size * Math.min(SIZE.max / box.size, PAGE_WIDTH / box.width));
  const size = Math.min(most, Math.max(least, exact ? box.size * k : Math.round(box.size * k)));
  return { ...about(box, size / box.size, anchor), size };
}

/** Larger or smaller by a corner dragged `by`, the corner across from it standing still. */
export function scaled<T extends Item>(start: T, grip: Grip, by: Point, exact = false): T {
  const [across, down] = GRIPS[grip];
  const half = turned({ x: (across * start.width) / 2, y: (down * start.height) / 2 }, start.tilt);
  const anchor = { x: start.x - half.x, y: start.y - half.y };
  // How far the drag goes along the diagonal, as a share of the diagonal.
  const k = 1 + (by.x * half.x * 2 + by.y * half.y * 2) / (4 * (half.x ** 2 + half.y ** 2));
  return sized(start, k, anchor, exact);
}

/**
 * Wider or narrower by the handle at a side dragged `by`: the other side stands still, and so
 * does the first line. `reflow` breaks the words into the width.
 */
export function widened(
  start: TextBox,
  side: "west" | "east",
  by: Point,
  reflow: (box: TextBox, width: number) => TextBox,
): TextBox {
  const across = GRIPS[side][0];
  const width = Math.min(PAGE_WIDTH, Math.max(leastWidth(start), start.width + across * turned(by, -start.tilt).x));
  const next = reflow(start, width);
  const at = (box: Box) => turned({ x: (-across * box.width) / 2, y: -box.height / 2 }, start.tilt);
  const [was, now] = [at(start), at(next)];
  return { ...next, x: start.x + was.x - now.x, y: start.y + was.y - now.y };
}

/** A whole tilt from -180 to below 180 degrees. */
const degrees = (angle: number) => ((((Math.round(angle) + 180) % 360) + 360) % 360) - 180;
const angleOf = (from: Point, to: Point) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;

/** The tilt that turns a box's upper side to the pointer. */
export const turnedToward = (box: Point, to: Point) => degrees(angleOf(box, to) + 90);

/** Sized and tilted by two fingers, from where they lay to where they lie, and carried along. */
export function pinched<T extends Item>(start: T, from: [Point, Point], to: [Point, Point]): T {
  const apart = ([a, b]: [Point, Point]) => Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const middle = ([a, b]: [Point, Point]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const next = sized(start, apart(to) / apart(from), start);
  const [was, now] = [middle(from), middle(to)];
  return {
    ...next,
    x: start.x + now.x - was.x,
    y: start.y + now.y - was.y,
    tilt: degrees(start.tilt + angleOf(...to) - angleOf(...from)),
  };
}
