/**
 * A drawing painted (DESIGN.md, Drawing), by one code for the flat page, for a line while it
 * is drawn, and for drawPage, so that they agree. A drawing is two sheets laid on its page:
 * the marker's, which soaks in and darkens what is there (on black paper, where nothing soaks
 * in, it lies on top, like chalk), and over it that of the pen and the foil. The eraser takes
 * from both what was there before it passed.
 */
import { inkOn, TENTHS, type Colour, type Drawing, type Metal, type Paper, type Stroke } from "@/book/types";
import { between, pageColour } from "./colours";
import { paintLineFoil } from "./foil";
import { outlineOf } from "./outline";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Tone = Paper["tone"];

/** The two sheets, the lower first. */
export const SHEETS = ["marker", "ink"] as const;
export type Sheet = (typeof SHEETS)[number];

/** How much of what lies under it the marker changes (DESIGN.md, Effects: ink stroke). */
const THROUGH = 0.55;

/** Whether the marker soaks into this paper, darkening it, or lies on it. */
export const soaks = (tone: Tone) => tone !== "black";

const onSheet = (stroke: Stroke, sheet: Sheet) =>
  sheet === "marker" ? stroke.tool === "marker" : stroke.tool === "pen" || stroke.tool === "gold";

/** Which sheets these strokes need. */
export const sheetsOf = (strokes: readonly Stroke[]) => SHEETS.filter((sheet) => strokes.some((stroke) => onSheet(stroke, sheet)));

type Shape = { path: Path2D; left: number; top: number; right: number; bottom: number };
const shapes = new WeakMap<Stroke, Shape>();

/** A stroke as it is painted: the outline of a pen's line, or the way of a marker or an eraser. */
function shapeOf(stroke: Stroke): Shape {
  let shape = shapes.get(stroke);
  if (shape) return shape;
  const path = new Path2D();
  const line = stroke.tool === "pen" || stroke.tool === "gold";
  const points: [number, number][] = line
    ? outlineOf(stroke)
    : Array.from({ length: stroke.points.length / 2 }, (_, at) => [stroke.points[at * 2] / TENTHS, stroke.points[at * 2 + 1] / TENTHS]);
  const count = points.length;
  const middle = (a: number, b: number) => [(points[a][0] + points[b][0]) / 2, (points[a][1] + points[b][1]) / 2] as const;
  if (line) {
    // Round the outline in curves from middle to middle.
    path.moveTo(...middle(count - 1, 0));
    for (let at = 0; at < count; at++) path.quadraticCurveTo(...points[at], ...middle(at, (at + 1) % count));
    path.closePath();
  } else {
    path.moveTo(...points[0]);
    for (let at = 1; at < count - 1; at++) path.quadraticCurveTo(...points[at], ...middle(at, at + 1));
    // A single place is a dot: a line too short to see, with its round ends.
    path.lineTo(points[count - 1][0] + (count === 1 ? 0.01 : 0), points[count - 1][1]);
  }
  shape = { path, left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const [x, y] of points) {
    shape.left = Math.min(shape.left, x);
    shape.top = Math.min(shape.top, y);
    shape.right = Math.max(shape.right, x);
    shape.bottom = Math.max(shape.bottom, y);
  }
  shapes.set(stroke, shape);
  return shape;
}

/** A page's colour in numbers, a code from the picker among them. */
function rgb(colour: Colour) {
  if (!colour.startsWith("#")) return pageColour(colour);
  return `rgb(${[1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)).join(" ")})`;
}

/** The canvas foil is laid on before it is put down: one for all, grown as it is needed. */
let leaf: HTMLCanvasElement | undefined;

type Foiled = { shape: Shape; stroke: Stroke };
type Foil = { metal: Metal; lines: Foiled[] };

/**
 * The leaves the flat page has laid, kept so that a line added to a page of foil does not have
 * the others laid again: the latest used last, and no more of them than this many pixels.
 */
const KEPT = 4_000_000;
const laid = new Map<string, HTMLCanvasElement>();
let pixelsKept = 0;

const numbers = new WeakMap<Stroke, number>();
let numbered = 0;
const numberOf = (stroke: Stroke) => numbers.get(stroke) ?? (numbers.set(stroke, ++numbered), numbered);

function keep(key: string, made: HTMLCanvasElement) {
  laid.set(key, made);
  pixelsKept += made.width * made.height;
  for (const [oldest, canvas] of laid) {
    if (pixelsKept <= KEPT) break;
    laid.delete(oldest);
    pixelsKept -= canvas.width * canvas.height;
  }
}

/**
 * The lines of some foil grouped by what touches, `pad` units round each: a leaf lies over each
 * group by itself, and looks as it would with all of them under one.
 */
function touching(lines: Foiled[], pad: number) {
  const root = lines.map((_, at) => at);
  const find = (at: number): number => (root[at] === at ? at : (root[at] = find(root[at])));
  const across = [...root].sort((a, b) => lines[a].shape.left - lines[b].shape.left);
  across.forEach((a, index) => {
    const one = lines[a].shape;
    for (let next = index + 1; next < across.length; next++) {
      const other = lines[across[next]].shape;
      if (other.left - pad > one.right + pad) break;
      if (other.top - pad <= one.bottom + pad && one.top - pad <= other.bottom + pad) root[find(across[next])] = find(a);
    }
  });
  const groups = new Map<number, Foiled[]>();
  lines.forEach((line, at) => {
    const group = groups.get(find(at));
    if (group) group.push(line);
    else groups.set(find(at), [line]);
  });
  return [...groups.values()];
}

/**
 * Puts the foil of some lines, one beside another, down on a sheet. With a `grain`, pixels to
 * a unit, the leaves are kept for the next time.
 */
function layFoil(context: Context, { metal, lines }: Foil, pixels: number, tone: Tone, seed: string, grain?: number) {
  const fine = grain ?? pixels;
  const pad = 3 / Math.min(1, fine);
  for (const group of touching(lines, pad)) {
    const x = Math.min(...group.map(({ shape }) => shape.left)) - pad;
    const y = Math.min(...group.map(({ shape }) => shape.top)) - pad;
    const wide = Math.ceil((Math.max(...group.map(({ shape }) => shape.right)) + pad - x) * fine);
    const high = Math.ceil((Math.max(...group.map(({ shape }) => shape.bottom)) + pad - y) * fine);
    const area = { x, y, width: wide / fine, height: high / fine };
    const paths = group.map(({ shape }) => shape.path);
    const key = grain && `${seed} ${metal} ${tone} ${grain.toFixed(3)} ${group.map(({ stroke }) => numberOf(stroke))}`;
    let made = key ? laid.get(key) : undefined;
    if (made) {
      // Used again, it is the last to be let go.
      laid.delete(key as string);
      laid.set(key as string, made);
    } else {
      if (key) {
        made = document.createElement("canvas");
        made.width = wide;
        made.height = high;
      } else {
        made = leaf ??= document.createElement("canvas");
        if (made.width < wide) made.width = wide;
        if (made.height < high) made.height = high;
      }
      if (!paintLineFoil(made, { paths, area, width: group[0].stroke.width, seed }, metal, fine, tone)) {
        // Where no picture can be made the lines are still drawn, in the metal's colour.
        context.fillStyle = pageColour(metal);
        for (const path of paths) context.fill(path);
        continue;
      }
      if (key) keep(key, made);
    }
    context.drawImage(made, 0, 0, wide, high, x, y, area.width, area.height);
  }
}

/**
 * Paints one sheet of some strokes on a context set to their plane's units, at `pixels` to a
 * unit. The eraser's strokes take from whatever the context holds: a sheet they are among is
 * painted on a canvas of its own. `grain` is the flat page's (`layFoil`).
 */
export function paintSheet(context: Context, strokes: readonly Stroke[], sheet: Sheet, tone: Tone, pixels: number, seed: string, grain?: number) {
  let foil: Foil | null = null;
  const lay = () => {
    if (foil) layFoil(context, foil, pixels, tone, seed, grain);
    foil = null;
  };
  context.save();
  context.lineCap = context.lineJoin = "round";
  for (const stroke of strokes) {
    if (stroke.tool === "eraser") {
      lay();
      context.save();
      context.globalCompositeOperation = "destination-out";
      context.strokeStyle = pageColour("black");
      context.lineWidth = stroke.width;
      context.stroke(shapeOf(stroke).path);
      context.restore();
    } else if (!onSheet(stroke, sheet)) continue;
    else if (stroke.tool === "marker") {
      context.save();
      context.lineWidth = stroke.width;
      const colour = rgb(inkOn(stroke.colour, tone));
      if (soaks(tone)) {
        // A filter over what is there: each line darkens those under it, and none itself.
        context.globalCompositeOperation = "multiply";
        context.strokeStyle = between(pageColour("white"), colour, THROUGH);
      } else {
        context.globalAlpha = THROUGH;
        context.strokeStyle = colour;
      }
      context.stroke(shapeOf(stroke).path);
      context.restore();
    } else {
      const metal = stroke.tool === "gold" ? stroke.finish : stroke.finish === "ink" ? null : stroke.finish;
      if (foil && foil.metal !== metal) lay();
      if (metal) {
        foil ??= { metal, lines: [] };
        foil.lines.push({ shape: shapeOf(stroke), stroke });
      } else {
        context.fillStyle = rgb(inkOn((stroke as Extract<Stroke, { tool: "pen" }>).colour, tone));
        context.fill(shapeOf(stroke).path);
      }
    }
  }
  lay();
  context.restore();
}

/** What each canvas of the flat page shows: its strokes, and all else that went into it. */
const shown = new WeakMap<HTMLCanvasElement, { strokes: readonly Stroke[]; as: string }>();

/** A canvas that was painted on past what its drawing says, as by the eraser under the hand. */
export const forgetPainted = (canvas: HTMLCanvasElement) => void shown.delete(canvas);

const isFoil = (stroke: Stroke) => stroke.tool === "gold" || (stroke.tool === "pen" && stroke.finish !== "ink");

/**
 * How many of these strokes a canvas already shows in such a way that the rest can be painted
 * over it, to the same picture as all anew: none, where anything else has changed, where the
 * eraser has passed, or where a line of foil joins a leaf that lies there.
 */
function alreadyShown(canvas: HTMLCanvasElement, strokes: readonly Stroke[], as: string, pad: number) {
  const was = shown.get(canvas);
  if (!was || was.as !== as || was.strokes.some((stroke, at) => strokes[at] !== stroke)) return 0;
  const count = was.strokes.length;
  const added = strokes.slice(count);
  if (added.some((stroke) => stroke.tool === "eraser")) return 0;
  const foil = added.filter(isFoil).map(shapeOf);
  const joins =
    foil.length > 0 &&
    was.strokes.some((stroke) => {
      if (!isFoil(stroke)) return false;
      const there = shapeOf(stroke);
      return foil.some(
        (one) =>
          one.left - pad <= there.right + pad &&
          there.left - pad <= one.right + pad &&
          one.top - pad <= there.bottom + pad &&
          there.top - pad <= one.bottom + pad,
      );
    });
  return joins ? 0 : count;
}

/**
 * Paints one sheet of a drawing on a canvas that shows its frame, whatever the canvas's size:
 * the flat page's own, at `density` device pixels to a unit of the page.
 */
export function paintOwn(
  canvas: HTMLCanvasElement,
  drawing: Pick<Drawing, "id" | "strokes" | "frame" | "width">,
  sheet: Sheet,
  tone: Tone,
  density: number,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { frame, strokes } = drawing;
  const across = canvas.width / frame.width;
  const down = canvas.height / frame.height;
  // The same however large the frame has grown, which the canvas's own pixels are not quite.
  const grain = (density * drawing.width) / frame.width;
  const as = [drawing.id, sheet, tone, canvas.width, canvas.height, frame.x, frame.y, frame.width, frame.height, grain].join();
  const from = alreadyShown(canvas, strokes, as, 3 / Math.min(1, grain));
  context.setTransform(1, 0, 0, 1, 0, 0);
  if (!from) context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(across, 0, 0, down, -frame.x * across, -frame.y * down);
  paintSheet(context, from ? strokes.slice(from) : strokes, sheet, tone, across, drawing.id, grain);
  shown.set(canvas, { strokes, as });
}

/** Turns a context in its page's units into one in a drawing's plane: the units of that plane to one. */
function intoItsPlane(context: Context, { x, y, width, tilt, frame }: Drawing) {
  const share = width / frame.width;
  context.translate(x, y);
  context.rotate((tilt * Math.PI) / 180);
  context.scale(share, share);
  context.translate(-(frame.x + frame.width / 2), -(frame.y + frame.height / 2));
  return share;
}

/**
 * Paints one sheet of the lines being drawn on a canvas that shows the whole page at `density`
 * pixels to a unit, lying where the drawing they join lies, as they will lie once kept.
 */
export function paintLive(canvas: HTMLCanvasElement, drawing: Drawing, sheet: Sheet, tone: Tone, density: number) {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(density, 0, 0, density, 0, 0);
  const share = intoItsPlane(context, drawing);
  paintSheet(context, drawing.strokes, sheet, tone, density * share, drawing.id);
}

/** Lays a drawing on a canvas whose units are its page's, as drawPage does. */
export function paintDrawing(context: Context, drawing: Drawing, tone: Tone) {
  const { frame, strokes } = drawing;
  context.save();
  intoItsPlane(context, drawing);
  const { a = 1, b = 0 } = context.getTransform?.() ?? {};
  const pixels = Math.hypot(a, b);
  const erasing = strokes.some((stroke) => stroke.tool === "eraser");
  for (const sheet of sheetsOf(strokes)) {
    if (!erasing) {
      paintSheet(context, strokes, sheet, tone, pixels, drawing.id);
      continue;
    }
    // What the eraser takes, it takes from the drawing alone: the sheet is made by itself.
    const own = document.createElement("canvas");
    own.width = Math.max(1, Math.ceil(frame.width * pixels));
    own.height = Math.max(1, Math.ceil(frame.height * pixels));
    const on = own.getContext("2d");
    if (!on) continue;
    on.setTransform(pixels, 0, 0, pixels, -frame.x * pixels, -frame.y * pixels);
    paintSheet(on, strokes, sheet, tone, pixels, drawing.id);
    context.save();
    if (sheet === "marker" && soaks(tone)) context.globalCompositeOperation = "multiply";
    context.drawImage(own, frame.x, frame.y, own.width / pixels, own.height / pixels);
    context.restore();
  }
  context.restore();
}
