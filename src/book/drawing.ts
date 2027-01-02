/**
 * The rules of a drawing (DESIGN.md, Drawing). Its strokes lie in a plane of its own, as the
 * hand made them; its box on the page shows a frame of that plane. Moving, tilting, and
 * enlarging it therefore rewrite no stroke, and what is drawn into it later is put into the
 * plane first. The eraser is a stroke too: it takes away what it passes over of the strokes
 * before it, so that a cut is as exact as the hand and as smooth as a round edge. Plain sums.
 */
import type { Command } from "./commands";
import {
  DRAWING_POINTS,
  DRAWING_STROKES,
  LINE_WIDTHS,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  strideOf,
  TENTHS,
  type Colour,
  type Drawing,
  type Finish,
  type Page,
  type Stroke,
} from "./types";

/** How much the width of the pen and of gold follows how hard the hand bears on. */
export const THINNING = 0.6;

/** How far apart the places are at which a line is looked at for what is left of it. */
const SPACE = 4;

type Frame = Drawing["frame"];
type Ink = Exclude<Stroke, { tool: "eraser" }>;
type Eraser = Extract<Stroke, { tool: "eraser" }>;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const lineWidth = (width: number) => clamp(Math.round(width * 100) / 100, LINE_WIDTHS.min, LINE_WIDTHS.max);

/** Half the width of a stroke at its place number `at`, in its plane's units. */
export function reachOf(stroke: Stroke, at: number) {
  if (stroke.tool === "marker" || stroke.tool === "eraser") return stroke.width / 2;
  return stroke.width * (0.5 - THINNING * (0.5 - stroke.points[at * 3 + 2] / 100));
}

/** Where a drawing's plane lies on its page: to the page, and back into the plane. */
export function planeOf({ x, y, width, tilt, frame }: Drawing) {
  const scale = width / frame.width;
  const angle = (tilt * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const across = frame.x + frame.width / 2;
  const down = frame.y + frame.height / 2;
  return {
    scale,
    toPage(u: number, v: number): [number, number] {
      const dx = (u - across) * scale;
      const dy = (v - down) * scale;
      return [x + dx * cos - dy * sin, y + dx * sin + dy * cos];
    },
    toPlane(px: number, py: number): [number, number] {
      const dx = px - x;
      const dy = py - y;
      return [across + (dx * cos + dy * sin) / scale, down + (dy * cos - dx * sin) / scale];
    },
  };
}

/** A stroke as the hand made it, in the page's units, put into a drawing's plane. */
export function intoPlane<T extends Stroke>(stroke: T, drawing: Drawing): T {
  const plane = planeOf(drawing);
  const stride = strideOf(stroke.tool);
  const points = stroke.points.slice();
  for (let at = 0; at < points.length; at += stride) {
    const [u, v] = plane.toPlane(points[at] / TENTHS, points[at + 1] / TENTHS);
    points[at] = Math.round(u * TENTHS);
    points[at + 1] = Math.round(v * TENTHS);
  }
  return { ...stroke, width: lineWidth(stroke.width / plane.scale), points };
}

/** The edges round some places; nothing where there are none. */
function bounds() {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  return {
    take(x: number, y: number, reach = 0) {
      if (x - reach < left) left = x - reach;
      if (x + reach > right) right = x + reach;
      if (y - reach < top) top = y - reach;
      if (y + reach > bottom) bottom = y + reach;
    },
    /** In tenths, outward, and never thinner than a tenth. */
    frame(): Frame | null {
      if (left > right) return null;
      const x = Math.floor(left * TENTHS) / TENTHS;
      const y = Math.floor(top * TENTHS) / TENTHS;
      const width = Math.max(1, Math.ceil(right * TENTHS) - x * TENTHS) / TENTHS;
      const height = Math.max(1, Math.ceil(bottom * TENTHS) - y * TENTHS) / TENTHS;
      return { x, y, width, height };
    },
  };
}

/** What an eraser takes: whether a place lies within it. */
function taking<T extends Pick<Stroke, "width" | "points">>(eraser: T) {
  const reach = eraser.width / 2;
  const points = eraser.points.map((value) => value / TENTHS);
  const round = bounds();
  for (let at = 0; at < points.length; at += 2) round.take(points[at], points[at + 1], reach);
  const box = round.frame()!;
  return {
    of: eraser,
    box,
    takes(x: number, y: number) {
      if (x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height) return false;
      // A single place is a round dab.
      for (let at = 0; at === 0 || at < points.length - 2; at += 2) {
        const ax = points[at];
        const ay = points[at + 1];
        const dx = (points[at + 2] ?? ax) - ax;
        const dy = (points[at + 3] ?? ay) - ay;
        const length = dx * dx + dy * dy;
        const along = length ? clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0;
        const ex = x - ax - along * dx;
        const ey = y - ay - along * dy;
        if (ex * ex + ey * ey < reach * reach) return true;
      }
      return false;
    },
  };
}
type Taking = ReturnType<typeof taking>;

/**
 * Walks the ink of a stroke: at places no further apart than SPACE along its way, and across
 * its width at each, its round ends among them. `visit` is told the middle of the line there
 * and each place of the cross-cut.
 */
function walk(
  stroke: Ink,
  visit: (x: number, y: number, middleX: number, middleY: number, station: number, reach: number) => void,
) {
  const stride = strideOf(stroke.tool);
  const count = stroke.points.length / stride;
  const at = (index: number) => [stroke.points[index * stride] / TENTHS, stroke.points[index * stride + 1] / TENTHS] as const;
  let station = 0;
  const cross = (x: number, y: number, nx: number, ny: number, reach: number) => {
    const half = Math.max(1, Math.ceil(reach / SPACE));
    for (let step = -half; step <= half; step++) {
      const off = (reach * step) / half;
      visit(x + nx * off, y + ny * off, x, y, station, reach);
    }
    station++;
  };
  // A round end: the line goes on by its reach, narrowing, as part of the cross-cut it ends.
  const cap = (x: number, y: number, ux: number, uy: number, reach: number, of: number) => {
    const steps = Math.max(2, Math.ceil(reach / SPACE));
    for (let step = 1; step <= steps; step++) {
      const out = (reach * step) / steps;
      const wide = Math.sqrt(Math.max(0, reach * reach - out * out));
      for (const side of [-1, -0.5, 0, 0.5, 1]) {
        visit(x + ux * out - uy * wide * side, y + uy * out + ux * wide * side, x, y, of, reach);
      }
    }
  };

  let first: [number, number, number, number, number] | null = null;
  let last: [number, number, number, number, number] = [0, 0, 1, 0, 0];
  for (let index = 0; index < count - 1; index++) {
    const [ax, ay] = at(index);
    const [bx, by] = at(index + 1);
    const length = Math.hypot(bx - ax, by - ay);
    if (!length) continue;
    const ux = (bx - ax) / length;
    const uy = (by - ay) / length;
    const parts = Math.ceil(length / SPACE);
    const from = reachOf(stroke, index);
    const to = reachOf(stroke, index + 1);
    // The far end of a segment is the near end of the next, but for the last.
    const until = index === count - 2 ? parts : parts - 1;
    for (let part = 0; part <= until; part++) {
      const along = part / parts;
      const reach = from + (to - from) * along;
      cross(ax + (bx - ax) * along, ay + (by - ay) * along, -uy, ux, reach);
    }
    first ??= [ax, ay, -ux, -uy, from];
    last = [bx, by, ux, uy, to];
  }
  if (!first) {
    // A single place is a round dot.
    const [x, y] = at(0);
    const reach = reachOf(stroke, 0);
    cross(x, y, 0, 1, reach);
    cap(x, y, 1, 0, reach, 0);
    cap(x, y, -1, 0, reach, 0);
    return;
  }
  cap(last[0], last[1], last[2], last[3], last[4], station - 1);
  cap(first[0], first[1], first[2], first[3], first[4], 0);
}

const isEraser = (stroke: Stroke): stroke is Eraser => stroke.tool === "eraser";

/** Each stroke of ink with what takes from it: the erasers drawn after it. */
function inked(strokes: readonly Stroke[]) {
  const after: Taking[] = [];
  const out: { stroke: Ink; erasers: Taking[] }[] = [];
  for (let index = strokes.length - 1; index >= 0; index--) {
    const stroke = strokes[index];
    if (isEraser(stroke)) after.push(taking(stroke));
    else out.push({ stroke, erasers: after.slice() });
  }
  return out.reverse();
}

const gone = (erasers: Taking[], x: number, y: number) => erasers.some((eraser) => eraser.takes(x, y));

/** Takes into `round` what is left of a stroke; false where nothing is. */
function leftOf(stroke: Ink, erasers: Taking[], round: ReturnType<typeof bounds>) {
  if (!erasers.length) {
    const stride = strideOf(stroke.tool);
    for (let at = 0; at * stride < stroke.points.length; at++) {
      round.take(stroke.points[at * stride] / TENTHS, stroke.points[at * stride + 1] / TENTHS, reachOf(stroke, at));
    }
    return true;
  }
  let any = false;
  walk(stroke, (x, y) => {
    if (gone(erasers, x, y)) return;
    any = true;
    round.take(x, y);
  });
  return any;
}

/** A drawing whose box is round `frame` of its plane, the plane lying where it lay. */
function boxed(drawing: Drawing, strokes: Stroke[], frame: Frame): Drawing {
  const plane = planeOf(drawing);
  const [x, y] = plane.toPage(frame.x + frame.width / 2, frame.y + frame.height / 2);
  return {
    ...drawing,
    strokes,
    frame,
    // The middle of a box is what is stored, and it stays on its page.
    x: clamp(x, 0, PAGE_WIDTH),
    y: clamp(y, 0, PAGE_HEIGHT),
    width: Math.min(PAGE_WIDTH * 2, frame.width * plane.scale),
    height: Math.min(PAGE_HEIGHT * 2, frame.height * plane.scale),
  };
}

/** The frame round all that is left of some strokes; nothing where nothing is. */
function frameOf(strokes: readonly Stroke[]) {
  const round = bounds();
  for (const { stroke, erasers } of inked(strokes)) leftOf(stroke, erasers, round);
  return round.frame();
}

/** A new drawing of strokes made on a page: its plane lies on the page as it is. */
export function drawingOf(id: string, strokes: Stroke[]): Drawing {
  const frame = frameOf(strokes)!;
  return {
    kind: "drawing",
    id,
    x: clamp(frame.x + frame.width / 2, 0, PAGE_WIDTH),
    y: clamp(frame.y + frame.height / 2, 0, PAGE_HEIGHT),
    width: frame.width,
    height: frame.height,
    tilt: 0,
    frame,
    strokes,
    description: "",
  };
}

/** A drawing with strokes more, made on its page where it now lies. */
export function withStrokes(drawing: Drawing, strokes: Stroke[]): Drawing {
  const added = strokes.map((stroke) => intoPlane(stroke, drawing));
  const round = bounds();
  const { x, y, width, height } = drawing.frame;
  round.take(x, y);
  round.take(x + width, y + height);
  for (const { stroke, erasers } of inked(added)) leftOf(stroke, erasers, round);
  return boxed(drawing, [...drawing.strokes, ...added], round.frame()!);
}

/** Whether an eraser reaches any ink a stroke still has, or, with none before it, ever had. */
function reaches(eraser: Taking, stroke: Ink, before: Taking[]) {
  const round = bounds();
  leftOf(stroke, [], round);
  const box = round.frame()!;
  const { box: by } = eraser;
  if (box.x > by.x + by.width || by.x > box.x + box.width || box.y > by.y + by.height || by.y > box.y + box.height) {
    return false;
  }
  let met = false;
  walk(stroke, (x, y) => {
    met ||= eraser.takes(x, y) && !gone(before, x, y);
  });
  return met;
}

/**
 * A drawing with an eraser passed over it, on its page where it now lies: the stroke is kept,
 * what it has left nothing of is dropped, and the box fits the rest. Nothing (`null`) where
 * nothing is left, and `undefined` where it met no ink.
 */
export function erased(drawing: Drawing, eraser: Stroke): Drawing | null | undefined {
  const added = intoPlane(eraser, drawing);
  const way = taking(added);
  if (!inked(drawing.strokes).some(({ stroke, erasers }) => reaches(way, stroke, erasers))) return undefined;

  const strokes: Stroke[] = [...drawing.strokes, added];
  const left = new Set<Stroke>(inked(strokes).filter(({ stroke, erasers }) => leftOf(stroke, erasers, bounds())).map(({ stroke }) => stroke));
  if (!left.size) return null;
  // Of the erasers, those stay that still have ink before them to take from.
  const kept: Stroke[] = [];
  for (const stroke of strokes) {
    if (!isEraser(stroke)) {
      if (left.has(stroke)) kept.push(stroke);
    } else {
      const takes = taking(stroke);
      if (kept.some((ink) => !isEraser(ink) && reaches(takes, ink, []))) kept.push(stroke);
    }
  }
  return boxed(drawing, kept, frameOf(kept)!);
}

type Piece = { width: number; points: number[] };

/** The pieces each stroke was last found to have, and under which erasers it was. */
const found = new WeakMap<Stroke, { under: Stroke[]; pieces: Piece[] }>();

function piecesOf(stroke: Ink, erasers: Taking[]): Piece[] {
  const stride = strideOf(stroke.tool);
  if (!erasers.length) {
    const points: number[] = [];
    for (let at = 0; at < stroke.points.length; at += stride) points.push(stroke.points[at] / TENTHS, stroke.points[at + 1] / TENTHS);
    return [{ width: stroke.width, points }];
  }
  // The stations along the line that have ink still, and where that ink's middle is.
  const stations = new Map<number, [number, number]>();
  walk(stroke, (x, y, middleX, middleY, station) => {
    if (!stations.has(station) && !gone(erasers, x, y)) stations.set(station, [middleX, middleY]);
  });
  const pieces: Piece[] = [];
  let run: Piece | null = null;
  let before = -2;
  for (const station of [...stations.keys()].sort((a, b) => a - b)) {
    if (station !== before + 1 || !run) pieces.push((run = { width: stroke.width, points: [] }));
    run.points.push(...stations.get(station)!);
    before = station;
  }
  return pieces;
}

/**
 * What is left of each line of a drawing, in its plane's units: where a press on it counts. A
 * line nothing has taken from since it was last asked gives the very pieces it gave then.
 */
export function linesLeft(drawing: Pick<Drawing, "strokes">): Piece[] {
  return inked(drawing.strokes).flatMap(({ stroke, erasers }) => {
    const was = found.get(stroke);
    if (was && was.under.length === erasers.length && was.under.every((one, at) => one === erasers[at].of)) return was.pieces;
    const pieces = piecesOf(stroke, erasers);
    found.set(stroke, { under: erasers.map((eraser) => eraser.of as Stroke), pieces });
    return pieces;
  });
}

/** A drawing of some other strokes in the same plane: its box fits them. */
function redrawn(drawing: Drawing, strokes: Stroke[]): Drawing {
  return boxed(drawing, strokes, frameOf(strokes) ?? drawing.frame);
}

/** Its pen and marker strokes in another colour. A pen stroke in foil is ink again. */
export function recoloured(drawing: Drawing, colour: Colour): Drawing {
  return {
    ...drawing,
    strokes: drawing.strokes.map((stroke) =>
      stroke.tool === "pen" ? { ...stroke, colour, finish: "ink" } : stroke.tool === "marker" ? { ...stroke, colour } : stroke,
    ),
  };
}

/** Its pen strokes as foil, or as ink again. */
export function refinished(drawing: Drawing, finish: Finish): Drawing {
  return { ...drawing, strokes: drawing.strokes.map((stroke) => (stroke.tool === "pen" ? { ...stroke, finish } : stroke)) };
}

/** The colour and finish its lines have: of the latest pen line, else of the latest marker. */
export function inkOf({ strokes }: Pick<Drawing, "strokes">): { colour: Colour; finish: Finish; pen: boolean } | null {
  const pen = strokes.findLast((stroke) => stroke.tool === "pen");
  if (pen) return { colour: pen.colour, finish: pen.finish, pen: true };
  const marker = strokes.findLast((stroke) => stroke.tool === "marker");
  return marker ? { colour: marker.colour, finish: "ink", pen: false } : null;
}

/** The narrowest and the widest a line of a drawing is made, in page units. */
const THIN = 2;
const THICK = 240;

/**
 * How far all its lines can be made wider or narrower by one share, none past what a line may
 * be: above 1 or below it, and 1 where there is no way left to go.
 */
export function shareWithin(drawing: Drawing, share: number) {
  const { scale } = planeOf(drawing);
  const widths = drawing.strokes.filter((stroke) => !isEraser(stroke)).map((stroke) => stroke.width * scale);
  return share < 1
    ? Math.max(share, Math.min(1, THIN / Math.min(...widths)))
    : Math.min(share, Math.max(1, THICK / Math.max(...widths)));
}

/** Every stroke wider or narrower by the same share, and the erasers with them. */
export function rewidened(drawing: Drawing, share: number): Drawing {
  return redrawn(
    drawing,
    drawing.strokes.map((stroke) => ({ ...stroke, width: lineWidth(stroke.width * share) })),
  );
}

/**
 * Whether the next line drawn should begin another drawing: one this full is left room for
 * what the eraser adds, and stays quick to draw anew.
 */
export function nearlyFull({ strokes }: Drawing): boolean {
  if (strokes.length >= DRAWING_STROKES / 4) return true;
  return strokes.reduce((sum, stroke) => sum + stroke.points.length / strideOf(stroke.tool), 0) >= DRAWING_POINTS / 3;
}

/**
 * What the lines of one going down of the hand do to a page: they join the drawing being
 * made on it, or begin one, and so does a hand whose drawing is nearly full.
 */
export function drawnOn(page: Page, current: string | undefined, strokes: Stroke[], makeId: () => string): { id: string; command: Command } {
  const into = page.items.find((item) => item.id === current);
  if (into?.kind === "drawing" && !nearlyFull(into)) {
    return { id: into.id, command: { type: "change-item", pageId: page.id, item: withStrokes(into, strokes) } };
  }
  const drawing = drawingOf(makeId(), strokes);
  return { id: drawing.id, command: { type: "add-item", pageId: page.id, item: drawing } };
}

/** What the eraser does to a page: one step over every drawing it meets; null where none. */
export function rubbedOut(page: Page, erasers: Stroke[]): Command | null {
  const commands = page.items.flatMap((item): Command[] => {
    if (item.kind !== "drawing") return [];
    let left = item;
    for (const eraser of erasers) {
      const next = erased(left, eraser);
      if (next === null) return [{ type: "remove-item", pageId: page.id, itemId: item.id }];
      left = next ?? left;
    }
    return left === item ? [] : [{ type: "change-item", pageId: page.id, item: left }];
  });
  if (!commands.length) return null;
  return commands.length === 1 ? commands[0] : { type: "batch", commands };
}
