/**
 * Writing in gold or silver foil (DESIGN.md, Foil): a picture of the leaf, pressed a little
 * into the paper, with broad soft reflections, a fine crackle, and small gaps at the edges of
 * the letters. It is made of the page's own units and the box's own seed, so that the flat
 * page, the sheet, a thumbnail, and an export show the very same foil, and it lies still.
 */
import type { Finish, TextBox } from "@/book/types";
import { pageColour } from "./colours";
import { randomFrom } from "./paper";
import { writeLines } from "./write-lines";

type Context = CanvasRenderingContext2D;
export type Metal = Exclude<Finish, "ink">;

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

/** A canvas of so many pixels, its context set to the box's units. */
function sheet(pixels: { width: number; height: number }) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  return { canvas, context: canvas.getContext("2d") as Context | null };
}

/** `shape` filled with one colour. */
function inColour(shape: HTMLCanvasElement, colour: string) {
  const { canvas, context } = sheet(shape);
  context!.drawImage(shape, 0, 0);
  context!.globalCompositeOperation = "source-in";
  context!.fillStyle = colour;
  context!.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The parts of `from` that `shape`, set over by so much, leaves: its edge on the near side. */
function edgeOf(shape: HTMLCanvasElement, colour: string, by: number) {
  const { canvas, context } = sheet(shape);
  context!.fillStyle = colour;
  context!.fillRect(0, 0, canvas.width, canvas.height);
  context!.globalCompositeOperation = "destination-out";
  context!.drawImage(shape, by, by);
  return canvas;
}

/** The letters, cut out of black, with small gaps eaten into their edges. */
function cut(box: TextBox, scale: number, frame: ReturnType<typeof foilFrame>) {
  const { canvas, context } = sheet(frame.pixels);
  if (!context) return null;
  context.setTransform(scale, 0, 0, scale, -frame.x * scale, -frame.y * scale);
  context.fillStyle = pageColour("black");
  writeLines(context, box);

  // What lies within a unit or so of an edge: the letters less what stays of them when set
  // over to each side.
  const inner = sheet(frame.pixels);
  inner.context!.drawImage(canvas, 0, 0);
  inner.context!.globalCompositeOperation = "destination-in";
  const depth = Math.max(1, 1.3 * scale);
  for (const [x, y] of [[depth, 0], [-depth, 0], [0, depth], [0, -depth]]) inner.context!.drawImage(canvas, x, y);

  const bites = sheet(frame.pixels);
  const random = randomFrom(`gaps ${box.id}`);
  bites.context!.setTransform(scale, 0, 0, scale, -frame.x * scale, -frame.y * scale);
  bites.context!.fillStyle = pageColour("black");
  const count = Math.round((box.width * box.height) / 70);
  for (let i = 0; i < count; i++) {
    const r = (0.6 + random() * 1.3) * Math.sqrt(box.size / 56);
    bites.context!.beginPath();
    bites.context!.ellipse(random() * box.width, random() * box.height, r, r * (0.4 + random() * 0.6), random() * Math.PI, 0, Math.PI * 2);
    bites.context!.fill();
  }
  bites.context!.setTransform(1, 0, 0, 1, 0, 0);
  bites.context!.globalCompositeOperation = "destination-out";
  bites.context!.drawImage(inner.canvas, 0, 0);

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = "destination-out";
  context.drawImage(bites.canvas, 0, 0);
  return canvas;
}

/** The leaf laid over the whole of a box: its reflections, its crackle, and its grain. */
function leaf(shape: HTMLCanvasElement, box: TextBox, finish: Metal, scale: number, frame: ReturnType<typeof foilFrame>) {
  const { canvas, context } = sheet(shape);
  const c = context!;
  const colours = metal(finish);
  const random = randomFrom(`leaf ${box.id}`);
  c.setTransform(scale, 0, 0, scale, -frame.x * scale, -frame.y * scale);
  // Broad reflections from the upper left, as wide as a few letters and never alike.
  const span = Math.max(box.width, box.size * 3);
  const sweep = c.createLinearGradient(0, 0, span, span * 0.42);
  const stops = [colours.body, colours.glint, colours.lit, colours.body, colours.deep, colours.lit, colours.glint, colours.body, colours.deep];
  let at = 0;
  stops.forEach((colour, index) => {
    sweep.addColorStop(Math.min(1, at), colour);
    at += (index === stops.length - 2 ? 1 - at : (0.6 + random() * 0.8) / (stops.length - 1));
  });
  c.fillStyle = sweep;
  c.fillRect(frame.x, frame.y, frame.width, frame.height);
  const pattern = c.createPattern(crackle(), "repeat")!;
  pattern.setTransform(new DOMMatrix([GRAIN, 0, 0, GRAIN, random() * TILE, random() * TILE]));
  c.fillStyle = pattern;
  c.fillRect(frame.x, frame.y, frame.width, frame.height);

  c.setTransform(1, 0, 0, 1, 0, 0);
  // Pressed in: shade along its upper left, a lit lip along its lower right.
  const press = Math.max(1, 1.2 * scale);
  c.globalCompositeOperation = "source-atop";
  c.globalAlpha = 0.5;
  c.drawImage(edgeOf(shape, colours.edge, press), 0, 0);
  c.globalAlpha = 0.6;
  c.drawImage(edgeOf(shape, colours.glint, -press), 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "destination-in";
  c.drawImage(shape, 0, 0);
  return canvas;
}

/**
 * The picture of a box in foil at `scale` pixels to a unit; null where the browser draws no
 * canvas. It is laid at its frame, in the box's own units (foilFrame).
 */
export function foilPicture(box: TextBox, finish: Metal, scale: number): HTMLCanvasElement | null {
  const frame = foilFrame(box, scale);
  const shape = cut(box, scale, frame);
  if (!shape) return null;
  const { canvas, context } = sheet(frame.pixels);
  const c = context!;
  const colours = metal(finish);
  const unit = Math.max(1, scale);
  // The paper pressed down round the letters: shaded on the side of the light, lit across.
  c.globalAlpha = 0.3;
  c.drawImage(inColour(shape, pageColour("black")), -0.8 * unit, -0.8 * unit);
  c.globalAlpha = 0.7;
  c.drawImage(inColour(shape, pageColour("white")), unit, unit);
  // A fine dark edge all round, by which the leaf is read on the lightest paper.
  c.globalAlpha = 0.85;
  const edge = inColour(shape, colours.edge);
  const r = Math.max(0.7, 0.75 * scale);
  for (const [x, y] of [[r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, -r * 0.7]]) c.drawImage(edge, x, y);
  c.globalAlpha = 1;
  c.drawImage(leaf(shape, box, finish, scale, frame), 0, 0);
  return canvas;
}

/**
 * Lays a box's foil on a canvas whose units are the box's own, at the canvas's own density.
 * Where no picture can be made the words are still written, in the metal's colour.
 */
export function drawFoil(context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, box: TextBox, finish: Metal) {
  const { a = 1, b = 0 } = context.getTransform?.() ?? {};
  const scale = Math.hypot(a, b);
  const picture = foilPicture(box, finish, scale);
  if (!picture) {
    context.fillStyle = pageColour(finish);
    return writeLines(context, box);
  }
  const { x, y, width, height } = foilFrame(box, scale);
  context.drawImage(picture, x, y, width, height);
}
