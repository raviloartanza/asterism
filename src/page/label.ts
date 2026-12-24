/**
 * The labels of a closed book (DESIGN.md, Book Models): sewn cotton patches, on the spine and
 * on the cover, with the title in the model's lettering. They are painted here, where the
 * typefaces are, and the scene and the flat room both show these very pictures.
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

/** A piece of cotton cut by hand and sewn on with a running stitch. */
function patch(width: number, height: number, cloth: string, stitch: string, seed: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d");
  if (!context) return { canvas, context: null };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;

  // The edge wanders as scissors leave it.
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

/** `across` is the spine label's width in units of book space. */
export async function paintLabels(model: Model, title: string, across: number): Promise<Labels> {
  const { lettering, label, spine, paint } = DESCRIPTIONS[model];
  const font = (size: number) => fontOf({ typeface: lettering, size, weight: 400, italic: false });
  await loadTypeface({ typeface: lettering, size: 40, weight: 400, italic: false, text: title });
  const [cloth, ink, stitch] = [paint.label, paint.ink, paint.stitch].map(paintOf);

  const cover = patch(label.width * FINE, label.height * FINE, cloth, stitch, 11);
  const back = patch(across * FINE, spine.length * FINE, cloth, stitch, 23);
  const made = { spine: back.canvas, cover: cover.canvas };
  if (!title) return made;

  if (cover.context) {
    const context = cover.context;
    const { width, height } = cover.canvas;
    const size = height * 0.2;
    context.font = font(size);
    const { lines, scale } = titleLines(title, (text) => context.measureText(text).width, width * 0.78);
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
