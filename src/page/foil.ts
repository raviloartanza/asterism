/**
 * Writing in gold or silver foil (DESIGN.md, Foil): a picture of the leaf, pressed a little
 * into the paper, with broad soft reflections, a fine crackle, and small gaps at the edges of
 * the letters. It is made of the page's own units and the box's own seed, so that the flat
 * page, the sheet, a thumbnail, and an export show the very same foil, and it lies still.
 */
import type { Metal, Paper, TextBox } from "@/book/types";
import { between, pageColour } from "./colours";
import { randomFrom } from "./paper";
import { setting, writeLines } from "./write-lines";

type Context = CanvasRenderingContext2D;
export type { Metal };
type Tone = Paper["tone"];

/** How much of the foil's wear and press a letter of this size can carry: all from 84 units up. */
const carried = ({ size }: { size: number }) => Math.min(1, size / 84);

/** The room round a box for what reaches past it: swashes and the pressed edge, in units. */
const reach = ({ size }: TextBox) => Math.ceil(size * 0.5);

/** Where the picture of a box lies in the box's own units, and its pixels at `scale`. */
export function foilFrame(box: TextBox, scale: number) {
  const pad = reach(box);
  const pixels = { width: Math.ceil((box.width + pad * 2) * scale), height: Math.ceil((box.height + pad * 2) * scale) };
  return { x: -pad, y: -pad, width: pixels.width / scale, height: pixels.height / scale, pixels };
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
  /**
   * Drawn again over each side that it crosses, so that the tile has no seam: `box` is what it
   * covers, left, top, right, and bottom, by which the copies that miss the tile are left out.
   */
  const wrapped = ([left, top, right, bottom]: number[], draw: () => void) => {
    for (const x of [-TILE, 0, TILE]) {
      for (const y of [-TILE, 0, TILE]) {
        if (right + x < 0 || left + x > TILE || bottom + y < 0 || top + y > TILE) continue;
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
    wrapped([x - r, y - r, x + r, y + r], () => {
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
    const across = path.map(([px]) => px);
    const down = path.map(([, py]) => py);
    // Half the line and the lit side's shift lie past the path.
    wrapped([Math.min(...across) - 2, Math.min(...down) - 2, Math.max(...across) + 2, Math.max(...down) + 2], () => {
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

/** What a leaf is laid through: the letters of a box, or the lines of a drawing. */
/** Makes the leaf's grain now, which the first line or letters in foil would else wait for. */
export const readyFoil = () => void crackle();

type Cut = {
  /** What its reflections are dealt from. */
  seed: string;
  /** The size of letter its wear and its press are scaled to, in units. */
  size: number;
  /** Fills the shape, with its rules, in the context's colours. */
  fill(): void;
  /** Goes round its edge, in the context's line. */
  line(): void;
  /**
   * Where shapes lie over one another, what stands for the shade and the lit lip of the
   * press: a rim along the edges of all of them together, none across another. The rim lies
   * on the side of the shape away from `by`.
   */
  rim?(colour: string, alpha: number, by: number): void;
  /** The broad reflections across it, of the colours given. */
  sweep(colours: string[], random: () => number): CanvasGradient;
  /** Small gaps eaten into its edges. */
  bite?(): void;
};

/** The shape, moved `by` units down and to the right, in one colour. */
function inColour(context: Context, cut: Cut, colour: string, alpha: number, by = 0) {
  context.globalAlpha = alpha;
  context.fillStyle = context.strokeStyle = colour;
  context.translate(by, by);
  cut.fill();
  context.translate(-by, -by);
}

/** Its outline only, `width` units wide. */
function outline(context: Context, cut: Cut, colour: string, alpha: number, width: number, by = 0) {
  context.globalAlpha = alpha;
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.translate(by, by);
  cut.line();
  context.translate(-by, -by);
}

/** Where along a run of colours each of its stops lies: as wide as a few letters, never alike. */
function stopsOf(colours: string[], random: () => number) {
  let at = 0;
  return colours.map((colour, index) => {
    const stop = [Math.min(1, at), colour] as const;
    at += (index === colours.length - 2 ? 1 - at : (0.6 + random() * 0.8) / (colours.length - 1));
    return stop;
  });
}

/**
 * Small gaps eaten into the edges of the leaf, where the rim beneath shows through: the
 * letter keeps its outline, and its edge is uneven.
 */
function bite(context: Context, cut: Cut, box: TextBox) {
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

type Area = { x: number; y: number; width: number; height: number };

/**
 * The leaf in the shape: its reflections, its crackle, and the press into the paper. Each is
 * laid inside what is there already, so that nothing is copied to cut it.
 */
function leaf(context: Context, cut: Cut, finish: Metal, scale: number, frame: Area, tone: Tone) {
  const colours = metal(finish);
  const random = randomFrom(`leaf ${cut.seed}`);
  inColour(context, cut, colours.body, 1);
  context.globalCompositeOperation = "source-atop";
  // Broad reflections from the upper left.
  context.fillStyle = cut.sweep(
    [colours.body, colours.glint, colours.lit, colours.body, colours.deep, colours.lit, colours.glint, colours.body, colours.deep],
    random,
  );
  context.fillRect(frame.x, frame.y, frame.width, frame.height);
  const pattern = context.createPattern(crackle(), "repeat")!;
  pattern.setTransform(new DOMMatrix([GRAIN, 0, 0, GRAIN, random() * TILE, random() * TILE]));
  context.fillStyle = pattern;
  context.fillRect(frame.x, frame.y, frame.width, frame.height);
  // Pressed in: shade along its upper left, a lit lip along its lower right.
  const press = (Math.max(1, 1.2 * scale) / scale) * carried(cut);
  if (cut.rim) {
    cut.rim(colours.edge, 0.5, press * 1.6);
    cut.rim(colours.glint, 0.6, -press * 1.6);
  } else {
    outline(context, cut, colours.edge, 0.5, press * 1.6, press);
    outline(context, cut, colours.glint, 0.6, press * 1.6, -press);
  }
  // Small letters are all edge: on a light paper their leaf is laid darker, to be read.
  if (tone !== "black") inColour(context, cut, colours.edge, 0.7 * (1 - carried(cut)));
  cut.bite?.();
}

/**
 * Lays the leaf through a shape, and under it what it is pressed into, on a canvas set to the
 * shape's own units.
 */
function press(context: Context, cut: Cut, finish: Metal, scale: number, frame: Area, tone: Tone) {
  context.lineJoin = "round";
  leaf(context, cut, finish, scale, frame, tone);
  context.globalCompositeOperation = "destination-over";
  // A fine dark edge all round, by which the leaf is read on the lightest paper.
  outline(context, cut, metal(finish).edge, 0.85, (2 * Math.max(0.7, 0.75 * scale)) / scale);
  // The paper pressed down round it: lit across, shaded on the side of the light. A pixel, or
  // a unit where pixels are finer than units.
  const unit = Math.max(1, scale) / scale;
  inColour(context, cut, pageColour("white"), 0.7, unit);
  inColour(context, cut, pageColour("black"), 0.3, -0.8 * unit);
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
  // The lines as set, measured once for all the times the foil paints them.
  const set = setting(context, box);
  const cut: Cut = {
    seed: box.id,
    size: box.size,
    fill: () => writeLines(context, box, "fill", set),
    line: () => writeLines(context, box, "stroke", set),
    sweep(colours, random) {
      const span = Math.max(box.width, box.size * 3);
      const sweep = context.createLinearGradient(0, 0, span, span * 0.42);
      for (const [at, colour] of stopsOf(colours, random)) sweep.addColorStop(at, colour);
      return sweep;
    },
    bite: () => bite(context, cut, box),
  };
  press(context, cut, finish, scale, frame, tone);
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

/** A line of this width carries the press and the wear of a letter this many times as large. */
const LETTERS = 8;
/** How far the reflections run before they come round again, in units of the drawing. */
const PERIOD = 360;
/** Where the rim of the lines is cut out: one canvas for all, grown as it is needed. */
let cutting: HTMLCanvasElement | undefined;

/**
 * The rim of the lines together: all of them filled, less the same moved `by` units. It is
 * laid on the leaf and nowhere else, which the compositing it is laid with sees to.
 */
function rimOf(context: Context, all: Path2D, area: Area, scale: number, colour: string, alpha: number, by: number) {
  const width = Math.ceil(area.width * scale);
  const height = Math.ceil(area.height * scale);
  cutting ??= document.createElement("canvas");
  if (cutting.width < width) cutting.width = width;
  if (cutting.height < height) cutting.height = height;
  const on = cutting.getContext("2d");
  if (!on) return;
  on.setTransform(1, 0, 0, 1, 0, 0);
  on.globalCompositeOperation = "source-over";
  on.clearRect(0, 0, width, height);
  on.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale);
  on.fillStyle = colour;
  on.fill(all);
  on.globalCompositeOperation = "destination-out";
  on.translate(by, by);
  on.fill(all);
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = alpha;
  context.drawImage(cutting, 0, 0, width, height, 0, 0, width, height);
  context.restore();
}

/**
 * The foil of lines drawn (DESIGN.md, Drawing: gold), `width` units wide at rest, on a canvas
 * that shows `area` of their drawing's plane at `scale` pixels to a unit. The reflections and
 * the crackle lie in that plane, so that a line shows the same leaf while it is drawn as it
 * does afterwards, and beside the lines drawn before it.
 */
export function paintLineFoil(
  canvas: HTMLCanvasElement,
  { paths, area, width, seed }: { paths: Path2D[]; area: Area; width: number; seed: string },
  finish: Metal,
  scale: number,
  tone: Tone,
) {
  const context = canvas.getContext("2d") as Context | null;
  if (!context) return false;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale);
  const all = new Path2D();
  for (const path of paths) all.addPath(path);
  const cut: Cut = {
    seed,
    size: width * LETTERS,
    fill: () => context.fill(all),
    line: () => context.stroke(all),
    // Lines cross one another and themselves: their own outlines would show through.
    rim: (colour, alpha, by) => rimOf(context, all, area, scale, colour, alpha, by),
    sweep(colours, random) {
      // As many runs of the colours, one after another, as cross what is shown.
      const along = (x: number, y: number) => (x + 0.42 * y) / (PERIOD * (1 + 0.42 * 0.42));
      const from = Math.floor(along(area.x, area.y));
      const runs = Math.ceil(along(area.x + area.width, area.y + area.height)) - from || 1;
      const sweep = context.createLinearGradient(from * PERIOD, from * PERIOD * 0.42, (from + runs) * PERIOD, (from + runs) * PERIOD * 0.42);
      // Each run ends in the colour the next begins with.
      const stops = stopsOf([...colours, colours[0]], random);
      for (let run = 0; run < runs; run++) for (const [at, colour] of stops) sweep.addColorStop(Math.min(1, (run + at) / runs), colour);
      return sweep;
    },
  };
  press(context, cut, finish, scale, area, tone);
  context.restore();
  return true;
}
