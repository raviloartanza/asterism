/**
 * The labels of a closed book (DESIGN.md, Book Models), on the spine and on the cover, each
 * made of its model's own stuff, with the title in the model's lettering. They are painted
 * here, where the typefaces are, and the scene and the flat room both show these very
 * pictures.
 */
import { MARBLE, marbling, paintMarbling, warmMarbling } from "@/book/marble";
import { DESCRIPTIONS } from "@/book/models";
import { BINDING } from "@/book/open-book";
import { spineLines, titleLines } from "@/book/title";
import { PAGE_WIDTH, type Model } from "@/book/types";
import { fontOf, loadTypeface } from "./typefaces";

/** A label's picture, in pixels for each unit of book space. */
const FINE = 900;
/** Pixels of a label for each of the marbled sheet's, which lies once across a board. */
const MARBLED = (FINE * ((BINDING.gutter + PAGE_WIDTH + BINDING.block + BINDING.cover) / PAGE_WIDTH)) / MARBLE.width;
/**
 * How tall the letters on a spine stand, at the most and at the least: a book is found by its
 * spine (PRD FR-05), so on a laptop's shelf they are never under 11 pixels.
 */
const SPINE_SIZE = 0.135 * FINE;
const SPINE_SMALLEST = 0.082 * FINE;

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
  // Kept by the processor: a label is handed to the room's worker as soon as it is painted, and
  // one painted by the graphics card is first read back from it, which holds up the page.
  return { canvas, context: canvas.getContext("2d", { willReadFrequently: true }) };
}

type Point = [number, number];

/** A rectangle cut by hand: its edge wanders as scissors leave it. */
function outline(w: number, h: number, random: () => number) {
  const points: Point[] = [];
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
      points.push([x + (nx - x) * t + (ny === y ? 0 : stray), y + (ny - y) * t + (ny === y ? stray : 0)]);
    }
  });
  return points;
}

function trace(context: CanvasRenderingContext2D, points: Point[]) {
  context.beginPath();
  points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.closePath();
}

/**
 * Cuts what has been painted to the outline, in one stroke of the scissors. Painted first and
 * cut after: clipped to a hand-cut edge, every thread of a weave is masked by itself, which
 * cost a label twenty times as long.
 */
function cutOut(context: CanvasRenderingContext2D, points: Point[]) {
  trace(context, points);
  context.globalCompositeOperation = "destination-in";
  // Solid: what is kept is as strong as the brush that keeps it.
  context.fillStyle = "#000";
  context.globalAlpha = 1;
  context.fill();
  context.globalCompositeOperation = "source-over";
}

/** A piece of cotton cut by hand and sewn on with a running stitch. */
function patch(width: number, height: number, cloth: string, stitch: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;

  const edge = outline(w, h, random);
  context.fillStyle = cloth;
  context.fillRect(0, 0, w, h);
  // Its weave: threads across and down, no two alike.
  for (let y = 0; y < h; y += 3) {
    context.fillStyle = `rgb(${random() < 0.5 ? "255 255 255" : "80 60 40"} / ${(random() * 0.09).toFixed(3)})`;
    context.fillRect(0, y, w, 1.5);
  }
  for (let x = 0; x < w; x += 3) {
    context.fillStyle = `rgb(${random() < 0.5 ? "255 255 255" : "80 60 40"} / ${(random() * 0.07).toFixed(3)})`;
    context.fillRect(x, 0, 1.5, h);
  }
  cutOut(context, edge);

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

  const edge = outline(w, h, random);
  context.fillStyle = paper;
  context.fillRect(0, 0, w, h);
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
  cutOut(context, edge);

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
  const ring = (inset: number, stray: number) =>
    Array.from({ length: 72 }, (_, i): Point => {
      const angle = (i / 72) * Math.PI * 2;
      const off = (random() - 0.5) * stray;
      return [w / 2 + (w / 2 - inset + off) * Math.cos(angle), h / 2 + (h / 2 - inset + off) * Math.sin(angle)];
    });

  const edge = ring(3, 2.4);
  context.fillStyle = paper;
  context.fillRect(0, 0, w, h);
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
  cutOut(context, edge);

  const inset = Math.max(8, Math.min(w, h) * 0.06);
  context.strokeStyle = rule;
  for (const [at, weight] of [
    [inset, Math.max(3, inset * 0.24)],
    [inset + Math.max(7, inset * 0.45), Math.max(1.5, inset * 0.09)],
  ]) {
    context.lineWidth = weight;
    trace(context, ring(at, 0));
    context.stroke();
  }
  return { canvas, context };
}

/**
 * A strip of masking tape torn off and stuck on: crepe paper with its wrinkles across, its
 * two ends ragged, a little of the board showing through at its edges.
 */
function tape(width: number, height: number, paper: string, tinge: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;
  const long = w >= h;
  // Its length runs along the longer side; the ends of the length are torn.
  const [along, across] = long ? [w, h] : [h, w];
  const at = (u: number, v: number) => (long ? ([u, v] as const) : ([v, u] as const));

  const tear = Math.min(14, along * 0.03);
  const edge: Point[] = [[...at(tear, 2)]];
  for (const [end, from, to] of [
    [along - tear, 2, across - 2],
    [tear, across - 2, 2],
  ]) {
    // Torn by hand: a slant across the strip, and teeth that are no two alike.
    const slant = (random() - 0.5) * tear;
    for (let done = 0; done < 1; done = Math.min(1, done + 0.02 + random() ** 2 * 0.13)) {
      const bite = (random() - 0.5) * (random() < 0.15 ? 2 : 0.9) * tear;
      edge.push([...at(end + slant * (done - 0.5) + bite, from + (to - from) * done)]);
    }
    edge.push([...at(end + slant / 2, to)]);
  }
  context.fillStyle = paper;
  context.fillRect(0, 0, w, h);
  context.globalAlpha = 0.18;
  context.fillStyle = tinge;
  context.fillRect(0, 0, w, h);
  context.globalAlpha = 1;
  // Crepe: many small wrinkles across the strip, each a light one beside a dark.
  context.lineWidth = 1.2;
  const folds = Math.round((along * across) / 150);
  for (let i = 0; i < folds; i++) {
    const [u, v] = [random() * along, random() * across];
    const long = 4 + random() ** 2 * 18;
    const [lean, bend] = [(random() - 0.5) * 6, (random() - 0.5) * 6];
    for (const [colour, shift] of [
      ["rgb(105 80 40 / 0.14)", 0],
      ["rgb(255 255 255 / 0.26)", 1.5],
    ] as const) {
      context.strokeStyle = colour;
      context.beginPath();
      context.moveTo(...at(u + shift, v));
      context.quadraticCurveTo(...at(u + shift + bend, v + long / 2), ...at(u + shift + lean, v + long));
      context.stroke();
    }
  }
  // Stuck down less well along its edges, which take up the dark of the board.
  context.strokeStyle = "rgb(60 45 25 / 0.2)";
  context.lineWidth = 12;
  for (const v of [2, across - 2]) {
    context.beginPath();
    context.moveTo(...at(0, v));
    context.lineTo(...at(along, v));
    context.stroke();
  }
  cutOut(context, edge);
  return { canvas, context };
}

/** A rectangle with its corners rounded. */
function rounded(w: number, h: number, inset: number, radius: number) {
  const points: Point[] = [];
  const corners: [number, number, number][] = [
    [w - inset - radius, inset + radius, -Math.PI / 2],
    [w - inset - radius, h - inset - radius, 0],
    [inset + radius, h - inset - radius, Math.PI / 2],
    [inset + radius, inset + radius, Math.PI],
  ];
  for (const [x, y, from] of corners) {
    for (let step = 0; step <= 6; step++) {
      const angle = from + (step / 6) * (Math.PI / 2);
      points.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)]);
    }
  }
  return points;
}

/**
 * A plate pressed into the hide: the leather itself, sunk and burnished, its edges in shade
 * above and lit below, with a line run round inside them by a warm tool.
 */
function plate(width: number, height: number, hide: string, line: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;
  const radius = Math.min(w, h) * 0.12;

  const edge = rounded(w, h, 1, radius);
  context.fillStyle = hide;
  context.fillRect(0, 0, w, h);
  // Sunk and burnished: the grain ironed nearly smooth, and the dye a shade lighter than in
  // its walls' shadow, so that a blank plate does not read as a hole in the book.
  context.fillStyle = "rgb(150 80 140 / 0.16)";
  context.fillRect(0, 0, w, h);
  const specks = Math.round((w * h) / 240);
  for (let i = 0; i < specks; i++) {
    context.fillStyle = random() < 0.5 ? "rgb(255 235 255 / 0.05)" : "rgb(20 0 25 / 0.16)";
    context.fillRect(random() * w, random() * h, 2 + random() * 3, 1.5 + random() * 2);
  }
  cutOut(context, edge);

  // Sunk: its upper wall stands in its own shade, its lower one takes the light.
  const thick = Math.max(5, Math.min(w, h) * 0.035);
  const wall = rounded(w, h, thick / 2 + 1, radius);
  context.lineCap = "round";
  context.lineWidth = thick;
  context.strokeStyle = "rgb(10 0 15 / 0.5)";
  trace(context, wall);
  context.stroke();
  const along = (from: number, to: number, colour: string) => {
    context.strokeStyle = colour;
    context.beginPath();
    for (let i = from; i <= to; i++) {
      const [x, y] = wall[i % wall.length];
      if (i === from) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  };
  // The corners are seven points each, from the upper right round to the upper left.
  along(24, 32, "rgb(8 0 12 / 0.55)");
  along(10, 18, "rgb(255 225 245 / 0.34)");

  const inset = Math.max(11, Math.min(w, h) * 0.085);
  context.lineWidth = Math.max(2, inset * 0.16);
  context.strokeStyle = line;
  context.globalAlpha = 0.55;
  trace(context, rounded(w, h, inset, radius * 0.6));
  context.stroke();
  context.globalAlpha = 1;
  return { canvas, context };
}

/**
 * A patch of felt: matted wool cut with shears, its edge soft, held at each corner by a cross
 * of thread.
 */
function felt(width: number, height: number, wool: string, thread: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;

  const radius = Math.min(w, h) * 0.14;
  // Cut with shears from matted wool: nowhere is its edge a ruled line.
  const edge = rounded(w, h, 6, radius).flatMap(([x, y], i, all): Point[] => {
    const [nx, ny] = all[(i + 1) % all.length];
    const pieces = Math.max(1, Math.round(Math.hypot(nx - x, ny - y) / 9));
    return Array.from({ length: pieces }, (_, k) => [
      x + ((nx - x) * k) / pieces + (random() - 0.5) * 6,
      y + ((ny - y) * k) / pieces + (random() - 0.5) * 6,
    ]);
  });
  context.fillStyle = wool;
  context.fillRect(0, 0, w, h);
  // Matted: short hairs lying every way, pale and dark.
  context.lineWidth = 1.4;
  context.lineCap = "round";
  const hairs = Math.round((w * h) / 110);
  for (let i = 0; i < hairs; i++) {
    const [x, y, angle] = [random() * w, random() * h, random() * Math.PI * 2];
    const long = 2 + random() * 6;
    context.strokeStyle = random() < 0.5 ? "rgb(255 255 255 / 0.45)" : "rgb(120 90 60 / 0.2)";
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + Math.cos(angle) * long, y, x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    context.stroke();
  }
  // Thick: its lower edge stands in its own shade.
  context.strokeStyle = "rgb(70 45 20 / 0.16)";
  context.lineWidth = 12;
  trace(context, edge);
  context.stroke();
  cutOut(context, edge);

  const arm = Math.max(7, Math.min(w, h) * 0.055);
  const inset = radius * 0.62 + arm;
  context.lineWidth = Math.max(4, arm * 0.42);
  for (const [x, y] of [
    [inset, inset],
    [w - inset, inset],
    [w - inset, h - inset],
    [inset, h - inset],
  ]) {
    for (const [dx, dy, colour] of [
      [1, 2, "rgb(60 40 25 / 0.3)"],
      [0, 0, thread],
    ] as const) {
      context.strokeStyle = colour;
      context.beginPath();
      context.moveTo(x - arm + dx, y - arm + dy);
      context.lineTo(x + arm + dx, y + arm + dy);
      context.moveTo(x + arm + dx, y - arm + dy);
      context.lineTo(x - arm + dx, y + arm + dy);
      context.stroke();
    }
  }
  return { canvas, context };
}

/**
 * The Marbled book's own paper pasted along its spine, cut by hand, with a slip for the title
 * on it: on the shelf, where the boards are not seen, it is what says which book this is.
 */
function marbledSlip(width: number, height: number, paper: string, rule: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const { width: w, height: h } = canvas;
  const style = getComputedStyle(document.documentElement);
  context.save();
  context.scale(MARBLED, MARBLED);
  // A stretch of the sheet where the combs ran thick.
  context.translate(-190, -230);
  paintMarbling(context, marbling(MARBLE.seed), (name) => style.getPropertyValue(`--color-${name}`).trim());
  context.restore();
  cutOut(context, outline(w, h, seeded(seed)));
  const share = DESCRIPTIONS.marbled.spine.slip!;
  const title = slip(w * share.across, h * share.along, paper, rule, seed + 1);
  context.drawImage(title.canvas, (w - title.canvas.width) / 2, (h - title.canvas.height) / 2);
  return { canvas, context };
}

/**
 * How each shape is made, how much of its height the letters on its cover may stand, and how
 * much of a spine's length they may run.
 */
/** A sticker of card for a notebook's cover: rounded corners, a band of colour across its head. */
function sticker(width: number, height: number, _card: string, band: string, seed: number) {
  const paper = paintOf("cream");
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;
  const edge = rounded(w, h, 4, Math.min(w, h) * 0.13);

  context.fillStyle = paper;
  context.fillRect(0, 0, w, h);
  context.lineWidth = 1.2;
  context.lineCap = "round";
  for (let i = Math.round((w * h) / 1100); i > 0; i--) {
    const [x, y, angle] = [random() * w, random() * h, random() * Math.PI * 2];
    const long = 3 + random() * 8;
    context.strokeStyle = random() < 0.5 ? "rgb(255 255 255 / 0.5)" : "rgb(110 80 50 / 0.17)";
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    context.stroke();
  }
  context.fillStyle = band;
  context.fillRect(0, 0, w, h * 0.13);
  context.fillRect(0, h * 0.9, w, h * 0.025);
  // Where it lifts a hair from the card.
  context.strokeStyle = "rgb(70 45 20 / 0.24)";
  context.lineWidth = 8;
  trace(context, edge);
  context.stroke();
  cutOut(context, edge);
  return { canvas, context };
}

/**
 * An index tab: stout card folded out of the leaves, rounded at its two ends, a band of colour
 * at its head, a crease where it leaves the block.
 */
function indexTab(width: number, height: number, paper: string, band: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;
  const edge = rounded(w, h, 3, Math.min(w, h) * 0.28);

  context.fillStyle = paper;
  context.fillRect(0, 0, w, h);
  context.lineWidth = 1.2;
  context.lineCap = "round";
  for (let i = Math.round((w * h) / 1100); i > 0; i--) {
    const [x, y, angle] = [random() * w, random() * h, random() * Math.PI * 2];
    const long = 3 + random() * 8;
    context.strokeStyle = random() < 0.5 ? "rgb(255 255 255 / 0.5)" : "rgb(110 80 50 / 0.17)";
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    context.stroke();
  }
  context.fillStyle = band;
  context.fillRect(0, 0, w, h * 0.055);
  // Card stands out in a soft round: lit on one long side, shaded on the other, creased there.
  const turned = context.createLinearGradient(0, 0, w, 0);
  turned.addColorStop(0, "rgb(70 45 20 / 0.2)");
  turned.addColorStop(0.14, "rgb(70 45 20 / 0)");
  turned.addColorStop(0.8, "rgb(255 255 255 / 0)");
  turned.addColorStop(1, "rgb(255 255 255 / 0.4)");
  context.fillStyle = turned;
  context.fillRect(0, 0, w, h);
  context.strokeStyle = "rgb(70 45 20 / 0.3)";
  context.lineWidth = 6;
  trace(context, edge);
  context.stroke();
  cutOut(context, edge);
  return { canvas, context };
}

/**
 * A square of cloth quilted over wadding: it swells toward its middle, the stitching draws it
 * down in a lattice and round its edge.
 */
function quilt(width: number, height: number, cloth: string, stitch: string, seed: number) {
  const { canvas, context } = canvasOf(width, height);
  if (!context) return { canvas, context };
  const random = seeded(seed);
  const { width: w, height: h } = canvas;
  const edge = rounded(w, h, 3, Math.min(w, h) * 0.09);

  context.fillStyle = cloth;
  context.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) {
    context.fillStyle = `rgb(${random() < 0.5 ? "255 255 255" : "80 60 40"} / ${(random() * 0.08).toFixed(3)})`;
    context.fillRect(0, y, w, 1.5);
  }
  for (let x = 0; x < w; x += 3) {
    context.fillStyle = `rgb(${random() < 0.5 ? "255 255 255" : "80 60 40"} / ${(random() * 0.06).toFixed(3)})`;
    context.fillRect(x, 0, 1.5, h);
  }
  // Swollen: lit up and to the left, turning away down and to the right.
  const puffed = context.createRadialGradient(w * 0.42, h * 0.4, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
  puffed.addColorStop(0, "rgb(255 255 255 / 0.35)");
  puffed.addColorStop(0.55, "rgb(255 255 255 / 0)");
  puffed.addColorStop(1, "rgb(80 50 30 / 0.3)");
  context.fillStyle = puffed;
  context.fillRect(0, 0, w, h);
  // The lattice, faint under the letters: each line a furrow with its thread in it.
  const apart = Math.min(w, h) * 0.3;
  context.lineCap = "round";
  for (const lean of [1, -1]) {
    for (let at = -Math.max(w, h); at < Math.max(w, h) * 2; at += apart) {
      context.strokeStyle = "rgb(80 50 30 / 0.12)";
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(at, 0);
      context.lineTo(at + lean * h, h);
      context.stroke();
      context.strokeStyle = "rgb(255 255 255 / 0.55)";
      context.lineWidth = 2;
      context.setLineDash([9, 8]);
      context.stroke();
      context.setLineDash([]);
    }
  }
  cutOut(context, edge);

  const inset = Math.max(10, Math.min(w, h) * 0.07);
  context.strokeStyle = stitch;
  context.lineWidth = Math.max(3, inset * 0.24);
  context.setLineDash([inset * 0.9, inset * 0.6]);
  trace(context, rounded(w, h, inset, Math.min(w, h) * 0.06));
  context.stroke();
  context.setLineDash([]);
  return { canvas, context };
}

/**
 * How each shape is made; how much of its height the letters on its cover may stand and of its
 * width they may run; on its spine, how much of the label's length they may run, how tall
 * they stand beside its width, and the lines apart.
 */
const SHAPES = {
  patch: { make: patch, spine: patch, size: 0.2, across: 0.78, along: 0.9, stands: 0.4, leading: 1.08 },
  slip: { make: slip, spine: slip, size: 0.105, across: 0.72, along: 0.88, stands: 0.4, leading: 1.08 },
  // Its spine's letters are on the slip, which is shorter than the strip of paper under it.
  oval: { make: oval, spine: marbledSlip, size: 0.15, across: 0.64, along: 0.78, stands: 0.4, leading: 1.08 },
  // A marker's hand runs tall above and below its line.
  tape: { make: tape, spine: tape, size: 0.18, across: 0.86, along: 0.92, stands: 0.33, leading: 1.45 },
  plate: { make: plate, spine: plate, size: 0.17, across: 0.74, along: 0.88, stands: 0.4, leading: 1.04 },
  felt: { make: felt, spine: felt, size: 0.2, across: 0.76, along: 0.88, stands: 0.42, leading: 0.94 },
  tab: { make: sticker, spine: indexTab, size: 0.15, across: 0.8, along: 0.86, stands: 0.38, leading: 1.25 },
  quilt: { make: quilt, spine: quilt, size: 0.13, across: 0.76, along: 0.91, stands: 0.36, leading: 1.14 },
} as const;

/** `across` is the spine label's width in units of book space. */
export async function paintLabels(model: Model, title: string, across: number): Promise<Labels> {
  const { lettering, label, spine, paint, shape, pressed } = DESCRIPTIONS[model];
  const { make, spine: makeSpine, size: share, across: room, along, stands, leading } = SHAPES[shape];
  const font = (size: number) => fontOf({ typeface: lettering, size, weight: 400, italic: false });
  await loadTypeface({ typeface: lettering, size: 40, weight: 400, italic: false, text: title });
  // Worked out in slices, so that painting it holds nothing up.
  if (shape === "oval") await warmMarbling(MARBLE.seed, () => new Promise((resume) => setTimeout(resume)));
  const [cloth, ink, stitch] = [paint.label, paint.ink, paint.stitch].map(paintOf);

  const cover = make(label.width * FINE, label.height * FINE, cloth, stitch, 11);
  // The two are painted a task apart: together they would hold the page up past a frame or two.
  await new Promise((resume) => setTimeout(resume));
  const back = makeSpine(across * FINE, spine.length * FINE, cloth, stitch, 23);
  const made = { spine: back.canvas, cover: cover.canvas };
  if (!title) return made;
  // Pressed letters take the shade of the wall above them, as the plate does.
  for (const context of pressed ? [cover.context, back.context] : []) {
    if (context) Object.assign(context, { shadowColor: "rgb(10 0 15 / 0.85)", shadowOffsetX: -2, shadowOffsetY: -3, shadowBlur: 1.5 });
  }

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
    const step = size * scale * leading;
    lines.forEach((line, i) => context.fillText(line, width / 2, height / 2 + (i - (lines.length - 1) / 2) * step));
  }

  if (back.context) {
    const context = back.context;
    const { width, height } = back.canvas;
    const size = Math.max(SPINE_SMALLEST, Math.min(SPINE_SIZE, width * (spine.slip?.across ?? 1) * stands));
    context.font = font(size);
    const { lines, scale } = spineLines(title, (text) => context.measureText(text).width, height * along, SPINE_SMALLEST / size);
    context.font = font(size * scale);
    // Read from the head down, as a spine on an English shelf is.
    context.translate(width / 2, height / 2);
    context.rotate(Math.PI / 2);
    context.fillStyle = ink;
    context.textAlign = "center";
    context.textBaseline = "middle";
    const step = size * scale * (leading - 0.04);
    lines.forEach((line, i) => context.fillText(line, 0, (i - (lines.length - 1) / 2) * step));
  }
  return made;
}
