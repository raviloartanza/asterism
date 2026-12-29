/**
 * The papers of a page (DESIGN.md, Papers), painted in page units. Every stroke comes from
 * the page's own seed, so that the page on the screen, the sheet in the air, and an export
 * show the very same sheet of paper.
 */
import { PAGE_HEIGHT, PAGE_WIDTH, type Paper } from "@/book/types";
import { pageColour } from "./colours";
import { slopes, tile } from "./paper-relief";
import { LAST_RULE, RULES } from "./rules";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Random = () => number;

/** A small seeded generator (mulberry32). */
export function randomFrom(seed: string): Random {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What a paper of each colour is lit, shaded, and printed with, and how strongly. */
const TONES = {
  white: { glint: "paper-glint", fibre: "paper-fibre", rule: "paper-rule", red: "rubric", warm: "ochre", light: 1, shade: 0.5 },
  cream: { glint: "paper-cream-glint", fibre: "paper-cream-fibre", rule: "paper-rule-cream", red: "rubric", warm: "ochre", light: 0.9, shade: 0.55 },
  grey: { glint: "paper-grey-glint", fibre: "paper-grey-fibre", rule: "paper-rule-grey", red: "rubric", warm: "paper-grey-fibre", light: 0.6, shade: 0.55 },
  black: { glint: "paper-black-glint", fibre: "paper-black-fibre", rule: "paper-rule-black", red: "rose", warm: "paper-black-fibre", light: 0.2, shade: 1 },
} as const;

type Tone = (typeof TONES)[keyof typeof TONES];

/** The two grains, each a tile of `size` pixels laid at `units` of the page to a pixel. */
const GRAINS = {
  tooth: { size: 256, units: 1.6, gain: 0.46, clumps: [[1.4, 3600, 0.55, 2], [2.6, 800, 0.5, 2.4], [12, 90, 0.6, 1]] },
  cotton: { size: 512, units: 1.4, gain: 0.76, clumps: [[1.7, 9000, 0.7, 3.2], [3.4, 2600, 0.9, 2.6], [11, 520, 0.85, 1.5]] },
} as const;

const measured = new Map<keyof typeof GRAINS, Float32Array>();
const tiles = new Map<string, HTMLCanvasElement>();

/** Lays a grain over the page, from a place of the tile that is the sheet's own. */
function grain(
  context: Context,
  random: Random,
  name: keyof typeof GRAINS,
  toneName: Paper["tone"],
  { raised = 1, spread = 1, alpha = 1 } = {},
) {
  const { size, gain, clumps, ...grain } = GRAINS[name];
  const units = grain.units * spread;
  const key = `${name} ${toneName}`;
  let made = tiles.get(key);
  if (!made) {
    let slope = measured.get(name);
    if (!slope) measured.set(name, (slope = slopes(size, clumps, gain, randomFrom(name))));
    const { light, shade } = TONES[toneName];
    tiles.set(key, (made = tile(slope, light * raised, shade * raised)));
  }
  const [x, y] = [random() * size, random() * size];
  const pattern = context.createPattern(made, "repeat");
  if (!pattern) return;
  context.save();
  context.scale(units, units);
  context.translate(-x, -y);
  context.globalAlpha = alpha;
  context.fillStyle = pattern;
  context.fillRect(x, y, PAGE_WIDTH / units, PAGE_HEIGHT / units);
  context.restore();
}

/** The soft patches are painted this much smaller and drawn out again: they have no edge to lose. */
const SOFT = 4;
let sheet: HTMLCanvasElement | undefined;

/** Lays what `paint` paints, all of it soft, over the page, at a fraction of the work. */
function softly(context: Context, paint: (context: CanvasRenderingContext2D) => void) {
  sheet ??= document.createElement("canvas");
  sheet.width = PAGE_WIDTH / SOFT;
  sheet.height = PAGE_HEIGHT / SOFT;
  const soft = sheet.getContext("2d")!;
  soft.scale(1 / SOFT, 1 / SOFT);
  paint(soft);
  context.drawImage(sheet, 0, 0, PAGE_WIDTH, PAGE_HEIGHT);
}

/** A round patch of one colour, thinning to nothing at its rim. */
function patch(context: Context, x: number, y: number, radius: number, colour: string, alpha: number) {
  const paint = pageColour(colour);
  const fade = context.createRadialGradient(x, y, 0, x, y, radius);
  fade.addColorStop(0, paint);
  fade.addColorStop(1, paint.replace(")", " / 0)"));
  context.globalAlpha = alpha;
  context.fillStyle = fade;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  context.globalAlpha = 1;
}

/** Slow unevenness of the pulp or of the dye: broad soft patches, a little darker or paler. */
function mottle(context: Context, random: Random, tone: Tone, dyed: boolean) {
  for (let i = 0; i < 22; i++) {
    const [x, y] = [random() * PAGE_WIDTH, random() * PAGE_HEIGHT];
    const radius = 140 + random() * 380;
    if (i % 2 === 0) patch(context, x, y, radius, tone.warm, dyed ? 0.12 : tone.light < 0.7 ? 0.018 : 0.028);
    else patch(context, x, y, radius, tone.glint, dyed ? 0.022 : 0.09);
  }
}

/**
 * The soft hollows of a handmade sheet: in each, the wall turned from the light lies in
 * shade and the one that faces it is lit. A few are broad, the cockle of the whole sheet.
 */
function hollows(context: Context, random: Random, tone: Tone) {
  const hollow = (x: number, y: number, radius: number, depth: number) => {
    patch(context, x - radius * 0.24, y - radius * 0.24, radius, tone.fibre, depth * tone.shade);
    patch(context, x + radius * 0.34, y + radius * 0.34, radius * 0.82, tone.glint, depth * tone.light * 2.4);
  };
  // One to each cell of a loose grid, so that they neither heap up nor stand in rows.
  for (const [columns, rows, size, depth] of [
    [3, 4, 270, 0.17],
    [5, 7, 110, 0.15],
  ] as const) {
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = ((column + random()) * PAGE_WIDTH) / columns;
        const y = ((row + random()) * PAGE_HEIGHT) / rows;
        hollow(x, y, size * (0.55 + random() * 0.8), depth * (0.6 + random() * 0.7));
      }
    }
  }
}

/** A line ruled by hand: it wanders a little, and its ink is heavier in places. */
function ruled(
  context: Context,
  random: Random,
  from: [number, number],
  to: [number, number],
  { colour, width, alpha }: { colour: string; width: number; alpha: number },
) {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const steps = 14;
  const across = x1 - x0 === 0 ? [1, 0] : [0, 1];
  context.strokeStyle = pageColour(colour);
  context.lineCap = "round";
  let last: [number, number] = [x0, y0];
  for (let step = 1; step <= steps; step++) {
    const wander = step === steps ? 0 : (random() - 0.5) * 1.4;
    const next: [number, number] = [
      x0 + ((x1 - x0) * step) / steps + across[0] * wander,
      y0 + ((y1 - y0) * step) / steps + across[1] * wander,
    ];
    // Ink takes unevenly: here heavy, there barely there.
    context.globalAlpha = alpha * (0.76 + random() * 0.34);
    context.lineWidth = width * (0.84 + random() * 0.34);
    context.beginPath();
    context.moveTo(...last);
    context.lineTo(...next);
    context.stroke();
    last = next;
  }
  context.globalAlpha = 1;
}

/** Faint upright lines the mould leaves in laid paper: seen only when looked at closely. */
function chainLines(context: Context, random: Random, tone: Tone) {
  for (let x = 40 + random() * 40; x < PAGE_WIDTH; x += 84 + random() * 24) {
    ruled(context, random, [x, 0], [x + (random() - 0.5) * 8, PAGE_HEIGHT], {
      colour: tone.glint,
      width: 2.6,
      alpha: 0.14 * tone.light,
    });
  }
}

type Strand = [x: number, y: number, bendX: number, bendY: number, endX: number, endY: number];

/** Short curled fibres, strewn over the sheet. */
function strands(random: Random, count: number, length: number, curl = 1): Strand[] {
  return Array.from({ length: count }, () => {
    const [x, y] = [random() * PAGE_WIDTH, random() * PAGE_HEIGHT];
    const angle = random() * Math.PI * 2;
    const long = length * (0.4 + random());
    const bend = (random() - 0.5) * long * curl;
    const [dx, dy] = [Math.cos(angle) * long, Math.sin(angle) * long];
    return [x, y, x + dx / 2 - Math.sin(angle) * bend, y + dy / 2 + Math.cos(angle) * bend, x + dx, y + dy];
  });
}

/** Strokes many fibres at once, moved by `shift` to the lower right where it is their shadow. */
function lay(context: Context, fibres: Strand[], colour: string, alpha: number, width: number, shift = 0) {
  context.strokeStyle = pageColour(colour);
  context.lineCap = "round";
  context.lineWidth = width;
  context.globalAlpha = alpha;
  context.beginPath();
  for (const [x, y, bendX, bendY, endX, endY] of fibres) {
    context.moveTo(x + shift, y + shift);
    context.quadraticCurveTo(bendX + shift, bendY + shift, endX + shift, endY + shift);
  }
  context.stroke();
  context.globalAlpha = 1;
}

/** Bits of the plant that went into the pulp: small dark specks, no two alike. */
function flecks(context: Context, random: Random, colour: string, count: number, alpha: number) {
  context.fillStyle = pageColour(colour);
  context.globalAlpha = alpha;
  context.beginPath();
  for (let i = 0; i < count; i++) {
    const [x, y] = [random() * PAGE_WIDTH, random() * PAGE_HEIGHT];
    const radius = 0.9 + random() ** 3 * 2.6;
    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, Math.PI * 2);
  }
  context.fill();
  context.globalAlpha = 1;
}

function lines(context: Context, random: Random, tone: Tone) {
  const rule = { colour: tone.rule, width: 2.3, alpha: 0.82 };
  for (let y: number = RULES.first; y <= LAST_RULE; y += RULES.pitch) {
    ruled(context, random, [34 + random() * 12, y], [PAGE_WIDTH - 34 - random() * 12, y], rule);
  }
  // The head rule and the margin are ruled twice, and cross with a little to spare.
  const red = { colour: tone.red, width: 2.2, alpha: 0.78 };
  for (const y of [RULES.first - 60, RULES.first - 52]) {
    ruled(context, random, [28 + random() * 8, y], [PAGE_WIDTH - 28 - random() * 8, y], red);
  }
  for (const x of [RULES.margin, RULES.margin + 8]) {
    ruled(context, random, [x, 40 + random() * 16], [x, PAGE_HEIGHT - 40 - random() * 16], red);
  }
}

/** Dots at the pace of the lined paper's rules, quiet enough to be written across. */
function dots(context: Context, random: Random, tone: Tone) {
  const { pitch } = RULES;
  const columns = Math.floor((PAGE_WIDTH - 120) / pitch) + 1;
  const rows = Math.floor((PAGE_HEIGHT - 140) / pitch) + 1;
  const left = (PAGE_WIDTH - (columns - 1) * pitch) / 2;
  const top = (PAGE_HEIGHT - (rows - 1) * pitch) / 2;
  context.fillStyle = pageColour(tone.rule);
  context.globalAlpha = 0.92;
  context.beginPath();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [x, y] = [left + column * pitch, top + row * pitch];
      // Inked unevenly, as a press leaves them: no two quite the same size.
      const radius = 3.05 + (random() - 0.5) * 0.8;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    }
  }
  context.fill();
  context.globalAlpha = 1;
}

/** A grid at the pace of lined paper's rules, ruled by hand from edge to edge. */
function squares(context: Context, random: Random, tone: Tone) {
  const rule = { colour: tone.rule, width: 1.9, alpha: 0.55 };
  const { first, pitch } = RULES;
  for (let y = first % pitch; y < PAGE_HEIGHT - 8; y += pitch) ruled(context, random, [0, y], [PAGE_WIDTH, y], rule);
  for (let x = (PAGE_WIDTH % pitch) / 2; x < PAGE_WIDTH; x += pitch) ruled(context, random, [x, 0], [x, PAGE_HEIGHT], rule);
}

/** The cut edge of the sheet: the sides toward the light catch it, the others are shaded. */
function cutEdge(context: Context, random: Random, tone: Tone) {
  const side = (from: [number, number], to: [number, number], colour: string, alpha: number) =>
    ruled(context, random, from, to, { colour, width: 3, alpha });
  const lit = Math.max(0.3, tone.light) * 0.9;
  side([1.5, 0], [1.5, PAGE_HEIGHT], tone.glint, lit);
  side([0, 1.5], [PAGE_WIDTH, 1.5], tone.glint, lit);
  side([PAGE_WIDTH - 1.5, 0], [PAGE_WIDTH - 1.5, PAGE_HEIGHT], tone.fibre, 0.22 * tone.shade * 2);
  side([0, PAGE_HEIGHT - 1.5], [PAGE_WIDTH, PAGE_HEIGHT - 1.5], tone.fibre, 0.26 * tone.shade * 2);
}

/** What a smooth sheet is made of, under its printing and over it. */
function smooth(context: Context, random: Random, paper: Paper, tone: Tone) {
  if (paper.kind === "squared") squares(context, random, tone);
  if (paper.kind === "lined") lines(context, random, tone);
  if (paper.kind === "dotted") dots(context, random, tone);
  // The tooth lies over the printing, which it breaks a little, as paper takes ink.
  grain(context, random, "tooth", paper.tone);
  chainLines(context, random, tone);
  const black = paper.tone === "black";
  lay(context, strands(random, 1500, 9), tone.fibre, black ? 0.5 : 0.13, 0.9);
  lay(context, strands(random, black ? 260 : 900, 11), tone.glint, black ? 0.16 : 0.75 * tone.light, 1.3);
  if (black) {
    // The tooth of dyed stock, where the light finds the tops of it; and a few fibres that
    // would not take the dye.
    lay(context, strands(random, 3200, 2.6), tone.glint, 0.22, 1.4);
    lay(context, strands(random, 42, 16, 1.4), tone.glint, 0.55, 1.1);
  } else if (paper.tone === "grey") {
    lay(context, strands(random, 110, 7), tone.fibre, 0.5, 1.1);
    flecks(context, random, tone.fibre, 90, 0.42);
  } else {
    for (const colour of ["rubric", "dusk", "verdigris", "ochre"]) {
      lay(context, strands(random, 16, 6), colour, 0.42, 1.3);
    }
    if (paper.tone === "cream") flecks(context, random, tone.fibre, 46, 0.34);
  }
}

/** Heavy handmade cotton: hollows, a grain that catches the light, and long fibres in it. */
function handmade(context: Context, random: Random, paper: Paper, tone: Tone) {
  const black = paper.tone === "black";
  // Dye takes the light from a sheet: its grain must stand higher to be seen.
  const raised = black ? 2.4 : 1;
  grain(context, random, "cotton", paper.tone, { raised });
  // Laid once more, wider and fainter, so that no clump is seen to come round again.
  grain(context, random, "cotton", paper.tone, { raised, spread: 2.3, alpha: 0.55 });
  flecks(context, random, black ? tone.glint : tone.fibre, black ? 60 : 120, black ? 0.34 : 0.4);
  // Long fibres lie half sunk: each casts a hair of shade, and catches the light along it.
  const long = strands(random, 110, 34, 1.5);
  lay(context, long, tone.fibre, black ? 0.45 : 0.14, 1.6, 1.4);
  lay(context, long, tone.glint, black ? 0.34 : 0.6 * tone.light, 1.1);
  const dark = strands(random, 90, 18, 1.6);
  lay(context, dark, black ? tone.glint : tone.fibre, black ? 0.24 : 0.26, 1);
  lay(context, strands(random, 700, 8), black ? tone.glint : tone.fibre, 0.16, 0.9);
}

export function paintPaper(context: Context, paper: Paper, seed: string) {
  const random = randomFrom(seed);
  const tone = TONES[paper.tone];
  context.save();
  context.fillStyle = pageColour(`paper-${paper.tone}`);
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  softly(context, (soft) => {
    mottle(soft, random, tone, paper.tone === "black");
    if (paper.kind === "textured") hollows(soft, random, tone);
  });
  if (paper.kind === "textured") handmade(context, random, paper, tone);
  else smooth(context, random, paper, tone);
  cutEdge(context, random, tone);
  context.restore();
}

/** The soft shade a page takes as it curves down into the spine, on the side given. */
export function paintGutterShade(
  context: Context,
  spine: "left" | "right",
  size: { width: number; height: number },
) {
  const reach = size.width * 0.12;
  const from = spine === "left" ? 0 : size.width;
  const to = spine === "left" ? reach : size.width - reach;
  const cast = pageColour("black").replace(")", "");
  const shade = context.createLinearGradient(from, 0, to, 0);
  for (const [stop, alpha] of [
    [0, 0.22],
    [0.12, 0.14],
    [0.3, 0.075],
    [0.55, 0.03],
    [0.8, 0.008],
    [1, 0],
  ]) {
    shade.addColorStop(stop, `${cast} / ${alpha})`);
  }
  context.fillStyle = shade;
  context.fillRect(Math.min(from, to), 0, reach, size.height);
}
