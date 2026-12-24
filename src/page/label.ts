/**
 * The labels of a closed book (DESIGN.md, Book Models), on the spine and on the cover, each
 * made of its model's own stuff, with the title in the model's lettering. They are painted
 * here, where the typefaces are, and the scene and the flat room both show these very
 * pictures.
 */
import { DESCRIPTIONS } from "@/book/models";
import { spineLines, titleLines } from "@/book/title";
import type { Model } from "@/book/types";
import { fontOf, loadTypeface } from "./typefaces";

/** A label's picture, in pixels for each unit of book space. */
const FINE = 900;
/** The letters on a spine stand this tall, at the most. */
const SPINE_SIZE = 0.125 * FINE;

export type Labels = { spine: HTMLCanvasElement; cover: HTMLCanvasElement };

/** A card colour as the day has it: the night's light is laid on by whoever draws. */
const paintOf = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-day-${name}`).trim();

function seeded(seed: number) {
  let state = seed;
  return () => ((state = Math.imul(state ^ (state >>> 13), 1540483477) + seed) >>> 0) / 4294967296;
}

type Piece = { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D | null };

function canvasOf(width: number, height: number): Piece {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return { canvas, context: canvas.getContext("2d") };
}

/** A rectangle cut by hand: its edge wanders as scissors leave it. */
function outline(context: CanvasRenderingContext2D, w: number, h: number, random: () => number) {
  context.beginPath();
  const corners = [
    [3, 3],
    [w - 3, 3],
    [w - 3, h - 3],
    [3, h - 3],
  ];
  corners.forEach(([x, y], side) => {
    const [nx, ny] = corners[(side + 1) % 4];
    for (let step = 0; step < 8; step++) {
      const t = step / 8;
      const stray = step ? (random() - 0.5) * 4 : 0;
      context.lineTo(x + (nx - x) * t + (ny === y ? 0 : stray), y + (ny - y) * t + (ny === y ? stray : 0));
    }
  });
  context.closePath();
}

/** A piece of cotton cut by hand and sewn on with a running stitch. */
function patch(width: number, height: number, cloth: string, stitch: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;

  outline(context, w, h, random);
  context.fillStyle = cloth;
  context.fill();
  context.save();
  context.clip();
  // Its weave: threads across and down, no two alike.
  for (let y = 0; y < h; y += 3) {
    context.fillStyle = `rgb(${random() < 0.5 ? "255 255 255" : "80 60 40"} / ${(random() * 0.09).toFixed(3)})`;
    context.fillRect(0, y, w, 1.5);
  }
  for (let x = 0; x < w; x += 3) {
    context.fillStyle = `rgb(${random() < 0.5 ? "255 255 255" : "80 60 40"} / ${(random() * 0.07).toFixed(3)})`;
    context.fillRect(x, 0, 1.5, h);
  }
  context.restore();

  // Sewn: short stitches just inside the edge, each with the shade it sits in.
  const inset = Math.max(9, Math.min(w, h) * 0.075);
  context.lineCap = "round";
  const stitches = (dx: number, dy: number, colour: string) => {
    context.strokeStyle = colour;
    context.lineWidth = Math.max(3, inset * 0.24);
    context.setLineDash([inset * 0.95, inset * 0.62]);
    context.strokeRect(inset + dx, inset + dy, w - 2 * inset, h - 2 * inset);
    context.setLineDash([]);
  };
  stitches(1, 2, "rgb(60 40 25 / 0.28)");
  stitches(0, 0, stitch);
  return { canvas, context };
}

/**
 * A slip of paper cut and pasted on, as a title is on a book bound with thread: pulp with
 * fibres in it, a double rule drawn inside its edge, and its own thin shade where it lifts.
 */
function slip(width: number, height: number, paper: string, rule: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;

  outline(context, w, h, random);
  context.fillStyle = paper;
  context.fill();
  context.save();
  context.clip();
  // Pulp: short fibres lying every way, darker and lighter than the sheet.
  context.lineWidth = 1.2;
  context.lineCap = "round";
  const fibres = Math.round((w * h) / 900);
  for (let i = 0; i < fibres; i++) {
    const [x, y, angle] = [random() * w, random() * h, random() * Math.PI * 2];
    const long = 3 + random() * 8;
    context.strokeStyle = random() < 0.5 ? "rgb(255 255 255 / 0.5)" : "rgb(110 80 50 / 0.2)";
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    context.stroke();
  }
  // Where it lifts a hair from the board, its lower and right edges are in shade.
  context.strokeStyle = "rgb(70 45 20 / 0.22)";
  context.lineWidth = 9;
  context.beginPath();
  context.moveTo(w - 3, 3);
  context.lineTo(w - 3, h - 3);
  context.lineTo(3, h - 3);
  context.stroke();
  context.restore();

  // Ruled by hand, twice: a heavier line and a hair inside it.
  const inset = Math.max(8, Math.min(w, h) * 0.065);
  context.strokeStyle = rule;
  for (const [at, weight] of [
    [inset, Math.max(3, inset * 0.2)],
    [inset + Math.max(7, inset * 0.42), Math.max(1.5, inset * 0.08)],
  ]) {
    context.lineWidth = weight;
    context.strokeRect(at, at, w - 2 * at, h - 2 * at);
  }
  return { canvas, context };
}

/**
 * A bookplate cut as an oval and pasted on: paper with fibres in it, ruled round twice, and a
 * hair of shade where its lower edge lifts. Outside the oval the picture is clear.
 */
function oval(width: number, height: number, paper: string, rule: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;
  const ring = (inset: number, stray: number) => {
    const points = 72;
    context.beginPath();
    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const off = (random() - 0.5) * stray;
      context.lineTo(w / 2 + (w / 2 - inset + off) * Math.cos(angle), h / 2 + (h / 2 - inset + off) * Math.sin(angle));
    }
    context.closePath();
  };

  ring(3, 2.4);
  context.fillStyle = paper;
  context.fill();
  context.save();
  context.clip();
  context.lineWidth = 1.2;
  context.lineCap = "round";
  const fibres = Math.round((w * h) / 900);
  for (let i = 0; i < fibres; i++) {
    const [x, y, angle] = [random() * w, random() * h, random() * Math.PI * 2];
    const long = 3 + random() * 8;
    context.strokeStyle = random() < 0.5 ? "rgb(255 255 255 / 0.5)" : "rgb(110 80 50 / 0.2)";
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    context.stroke();
  }
  context.strokeStyle = "rgb(70 45 20 / 0.2)";
  context.lineWidth = 9;
  context.beginPath();
  context.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, Math.PI);
  context.stroke();
  context.restore();

  const inset = Math.max(8, Math.min(w, h) * 0.06);
  context.strokeStyle = rule;
  for (const [at, weight] of [
    [inset, Math.max(3, inset * 0.24)],
    [inset + Math.max(7, inset * 0.45), Math.max(1.5, inset * 0.09)],
  ]) {
    context.lineWidth = weight;
    ring(at, 0);
    context.stroke();
  }
  return { canvas, context };
}

/** How each shape is made, and how much of its height the letters on its cover may stand. */
const SHAPES = {
  patch: { make: patch, size: 0.2, across: 0.78 },
  slip: { make: slip, size: 0.105, across: 0.72 },
  oval: { make: oval, size: 0.15, across: 0.64 },
} as const;

/** `across` is the spine label's width in units of book space. */
export async function paintLabels(model: Model, title: string, across: number): Promise<Labels> {
  const { lettering, label, spine, paint, shape } = DESCRIPTIONS[model];
  const { make, size: share, across: room } = SHAPES[shape];
  const font = (size: number) => fontOf({ typeface: lettering, size, weight: 400, italic: false });
  await loadTypeface({ typeface: lettering, size: 40, weight: 400, italic: false, text: title });
  const [cloth, ink, stitch] = [paint.label, paint.ink, paint.stitch].map(paintOf);

  const cover = make(label.width * FINE, label.height * FINE, cloth, stitch, 11);
  const back = make(across * FINE, spine.length * FINE, cloth, stitch, 23);
  const made = { spine: back.canvas, cover: cover.canvas };
  if (!title) return made;

  if (cover.context) {
    const context = cover.context;
    const { width, height } = cover.canvas;
    const size = height * share;
    context.font = font(size);
    const { lines, scale } = titleLines(title, (text) => context.measureText(text).width, width * room);
    context.font = font(size * scale);
    context.fillStyle = ink;
    context.textAlign = "center";
    context.textBaseline = "middle";
    const step = size * scale * 1.12;
    lines.forEach((line, i) => context.fillText(line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * step));
  }

  if (back.context) {
    const context = back.context;
    const { width, height } = back.canvas;
    const size = Math.min(SPINE_SIZE, width * 0.36);
    context.font = font(size);
    const { lines, scale } = spineLines(title, (text) => context.measureText(text).width, height * 0.84);
    context.font = font(size * scale);
    // Read from the head down, as a spine on an English shelf is.
    context.translate(width / 2, height / 2);
    context.rotate(Math.PI / 2);
    context.fillStyle = ink;
    context.textAlign = "center";
    context.textBaseline = "middle";
    const step = size * scale * 1.08;
    lines.forEach((line, i) => context.fillText(line, 0, (i - (lines.length - 1) / 2) * step));
  }
  return made;
}
