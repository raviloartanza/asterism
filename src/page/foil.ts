/**
 * Writing in gold or silver foil (DESIGN.md, Foil): a picture of the leaf, pressed a little
 * into the paper, with broad soft reflections, a fine crackle, and small gaps at the edges of
 * the letters. It is made of the page's own units and the box's own seed, so that the flat
 * page, the sheet, a thumbnail, and an export show the very same foil, and it lies still.
 */
import type { Finish, Paper, TextBox } from "@/book/types";
import { pageColour } from "./colours";
import { randomFrom } from "./paper";
import { setting, writeLines } from "./write-lines";

type Context = CanvasRenderingContext2D;
export type Metal = Exclude<Finish, "ink">;
type Tone = Paper["tone"];

/** How much of the foil's wear and press a letter of this size can carry: all from 84 units up. */
const carried = ({ size }: TextBox) => Math.min(1, size / 84);

/** The room round a box for what reaches past it: swashes and the pressed edge, in units. */
const reach = ({ size }: TextBox) => Math.ceil(size * 0.5);

/** Where the picture of a box lies in the box's own units, and its pixels at `scale`. */
export function foilFrame(box: TextBox, scale: number) {
  const pad = reach(box);
  const pixels = { width: Math.ceil((box.width + pad * 2) * scale), height: Math.ceil((box.height + pad * 2) * scale) };
  return { x: -pad, y: -pad, width: pixels.width / scale, height: pixels.height / scale, pixels };
}

/** A colour part way to another, both as pageColour gives them. */
function between(a: string, b: string, t: number) {
  const parts = (colour: string) => colour.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  const [from, to] = [parts(a), parts(b)];
  return `rgb(${[0, 1, 2].map((i) => Math.round(from[i] + (to[i] - from[i]) * t)).join(" ")})`;
}

/** The colours of a leaf: its shaded and its lit side, the glint, and the edge it is read by. */
function metal(finish: Metal) {
  const black = pageColour("black");
  const white = pageColour("white");
  if (finish === "gold") {
    const gold = pageColour("gold");
    const brass = pageColour("brass");
    return { deep: between(brass, black, 0.12), body: between(gold, brass, 0.45), lit: pageColour("gold-day"), glint: between(pageColour("gold-day"), white, 0.7), edge: between(brass, black, 0.34) };
  }
  const silver = pageColour("silver");
  return { deep: between(silver, black, 0.42), body: between(silver, black, 0.2), lit: silver, glint: between(silver, white, 0.85), edge: between(silver, black, 0.56) };
}

/** Side of the tile of crackle and grain, in its pixels, and how many page units one is. */
const TILE = 384;
const GRAIN = 0.7;
let surface: HTMLCanvasElement | undefined;

/** The fine crackle and the grain of a leaf, clear where neither is: one tile for both metals. */
function crackle() {
  if (surface) return surface;
  const made = document.createElement("canvas");
  made.width = made.height = TILE;
  const context = made.getContext("2d")!;
  const random = randomFrom("foil");
  const light = pageColour("white");
  const dark = pageColour("black");
  /** Drawn again over each side that it crosses, so that the tile has no seam. */
  const wrapped = (draw: () => void) => {
    for (const x of [-TILE, 0, TILE]) {
      for (const y of [-TILE, 0, TILE]) {
        context.save();
        context.translate(x, y);
        draw();
        context.restore();
      }
    }
  };
  // Broad, soft unevenness, as beaten leaf lies.
  for (let i = 0; i < 46; i++) {
    const [x, y, r] = [random() * TILE, random() * TILE, 14 + random() * 46];
    const colour = i % 2 ? light : dark;
    wrapped(() => {
      const fade = context.createRadialGradient(x, y, 0, x, y, r);
      fade.addColorStop(0, colour);
      fade.addColorStop(1, "transparent");
      context.globalAlpha = i % 2 ? 0.2 : 0.11;
      context.fillStyle = fade;
      context.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  // Cracks: short broken lines, each a fold with its lit side.
  context.lineCap = "round";
  for (let i = 0; i < 700; i++) {
    let [x, y] = [random() * TILE, random() * TILE];
    let angle = random() * Math.PI * 2;
    const path: [number, number][] = [[x, y]];
    for (let step = 0; step < 2 + random() * 4; step++) {
      angle += (random() - 0.5) * 1.8;
      const length = 2 + random() * 6;
      x += Math.cos(angle) * length;
      y += Math.sin(angle) * length;
      path.push([x, y]);
    }
    const width = 0.5 + random() * 0.6;
    wrapped(() => {
      for (const [colour, shift, alpha] of [[dark, 0, 0.34], [light, 0.9, 0.42]] as const) {
        context.globalAlpha = alpha;
        context.strokeStyle = colour;
        context.lineWidth = width;
        context.beginPath();
        path.forEach(([px, py], at) => context[at ? "lineTo" : "moveTo"](px + shift, py + shift));
        context.stroke();
      }
    });
  }
  for (let i = 0; i < 5200; i++) {
    context.globalAlpha = 0.12 + random() * 0.22;
    context.fillStyle = random() < 0.5 ? light : dark;
    context.fillRect(random() * TILE, random() * TILE, 1, 1);
  }
  return (surface = made);
}

/** A box and its lines as set: measured once for all the times the foil paints them. */
type Cut = { box: TextBox; set: ReturnType<typeof setting> };

/** The letters and their rules, moved `by` units down and to the right, in one colour. */
function inColour(context: Context, { box, set }: Cut, colour: string, alpha: number, by = 0) {
  context.globalAlpha = alpha;
  context.fillStyle = context.strokeStyle = colour;
  context.translate(by, by);
  writeLines(context, box, "fill", set);
  context.translate(-by, -by);
}

/** Their outlines only, `width` units wide. */
function outline(context: Context, { box, set }: Cut, colour: string, alpha: number, width: number, by = 0) {
  context.globalAlpha = alpha;
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.translate(by, by);
  writeLines(context, box, "stroke", set);
  context.translate(-by, -by);
}

/**
 * Small gaps eaten into the edges of the leaf, where the rim beneath shows through: the
 * letter keeps its outline, and its edge is uneven.
 */
function bite(context: Context, cut: Cut) {
  const { box } = cut;
  const random = randomFrom(`gaps ${box.id}`);
  // Never wider than a thin stroke of small writing can lose.
  const size = Math.sqrt(box.size / 56);
  const depth = 2.8 * size * carried(box);
  // Short nicks and uneven stretches between, so that no rhythm is seen.
  context.setLineDash(Array.from({ length: 24 }, (_, i) => (i % 2 ? 6 + random() ** 2 * 40 : 0.8 + random() * 3) * size));
  context.globalCompositeOperation = "destination-out";
  outline(context, cut, pageColour("black"), 1, depth);
  context.setLineDash([]);
}

/**
 * The leaf in the shape of the letters: its reflections, its crackle, and the press into the
 * paper. Each is laid inside what is there already, so that nothing is copied to cut it.
 */
function leaf(context: Context, cut: Cut, finish: Metal, scale: number, frame: ReturnType<typeof foilFrame>, tone: Tone) {
  const { box } = cut;
  const colours = metal(finish);
  const random = randomFrom(`leaf ${box.id}`);
  inColour(context, cut, colours.body, 1);
  context.globalCompositeOperation = "source-atop";
  // Broad reflections from the upper left, as wide as a few letters and never alike.
  const span = Math.max(box.width, box.size * 3);
  const sweep = context.createLinearGradient(0, 0, span, span * 0.42);
  const stops = [colours.body, colours.glint, colours.lit, colours.body, colours.deep, colours.lit, colours.glint, colours.body, colours.deep];
  let at = 0;
  stops.forEach((colour, index) => {
    sweep.addColorStop(Math.min(1, at), colour);
    at += (index === stops.length - 2 ? 1 - at : (0.6 + random() * 0.8) / (stops.length - 1));
  });
  context.fillStyle = sweep;
  context.fillRect(frame.x, frame.y, frame.width, frame.height);
  const pattern = context.createPattern(crackle(), "repeat")!;
  pattern.setTransform(new DOMMatrix([GRAIN, 0, 0, GRAIN, random() * TILE, random() * TILE]));
  context.fillStyle = pattern;
  context.fillRect(frame.x, frame.y, frame.width, frame.height);
  // Pressed in: shade along its upper left, a lit lip along its lower right.
  const press = (Math.max(1, 1.2 * scale) / scale) * carried(box);
  outline(context, cut, colours.edge, 0.5, press * 1.6, press);
  outline(context, cut, colours.glint, 0.6, press * 1.6, -press);
  // Small letters are all edge: on a light paper their leaf is laid darker, to be read.
  if (tone !== "black") inColour(context, cut, colours.edge, 0.7 * (1 - carried(box)));
  bite(context, cut);
}

/**
 * Paints the foil of a box on a canvas of its frame's pixels (foilFrame), at `scale` pixels
 * to a unit; false where the browser draws no canvas. The leaf is laid first and the rest
 * under it, so that no second canvas is painted and copied onto the first: a key or a drag
 * costs the script almost nothing.
 */
export function paintFoil(canvas: HTMLCanvasElement, box: TextBox, finish: Metal, scale: number, tone: Tone) {
  const context = canvas.getContext("2d") as Context | null;
  if (!context) return false;
  const frame = foilFrame(box, scale);
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(scale, 0, 0, scale, -frame.x * scale, -frame.y * scale);
  context.lineJoin = "round";
  const cut = { box, set: setting(context, box) };
  leaf(context, cut, finish, scale, frame, tone);
  context.globalCompositeOperation = "destination-over";
  // A fine dark edge all round, by which the leaf is read on the lightest paper.
  outline(context, cut, metal(finish).edge, 0.85, (2 * Math.max(0.7, 0.75 * scale)) / scale);
  // The paper pressed down round the letters: lit across, shaded on the side of the light.
  // A pixel, or a unit where pixels are finer than units.
  const unit = Math.max(1, scale) / scale;
  inColour(context, cut, pageColour("white"), 0.7, unit);
  inColour(context, cut, pageColour("black"), 0.3, -0.8 * unit);
  context.restore();
  return true;
}

/**
 * Lays a box's foil on a canvas whose units are the box's own, at the canvas's own density.
 * Where no picture can be made the words are still written, in the metal's colour.
 */
export function drawFoil(context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, box: TextBox, finish: Metal, tone: Tone) {
  const { a = 1, b = 0 } = context.getTransform?.() ?? {};
  const scale = Math.hypot(a, b);
  const { x, y, width, height, pixels } = foilFrame(box, scale);
  const picture = document.createElement("canvas");
  picture.width = pixels.width;
  picture.height = pixels.height;
  if (!paintFoil(picture, box, finish, scale, tone)) {
    context.fillStyle = pageColour(finish);
    return writeLines(context, box);
  }
  context.drawImage(picture, x, y, width, height);
}
