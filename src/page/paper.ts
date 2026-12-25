/**
 * The papers of a page (DESIGN.md, Papers), painted in page units. Every stroke comes from
 * the page's own seed, so that the page on the screen, the sheet in the air, and an export
 * show the very same sheet of paper.
 */
import { PAGE_HEIGHT, PAGE_WIDTH, type Paper } from "@/book/types";
import { pageColour } from "./colours";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Random = () => number;

/** A small seeded generator (mulberry32). */
function randomFrom(seed: string): Random {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grain: HTMLCanvasElement | undefined;

/** The tooth of the card: a tile of light and dark specks, made once. */
function grainTile() {
  if (grain) return grain;
  const size = 256;
  grain = document.createElement("canvas");
  grain.width = grain.height = size;
  const context = grain.getContext("2d")!;
  const image = context.createImageData(size, size);
  const random = randomFrom("grain");
  for (let at = 0; at < image.data.length; at += 4) {
    const value = random() - 0.5;
    const tone = value > 0 ? 255 : 40;
    image.data[at] = image.data[at + 1] = image.data[at + 2] = tone;
    image.data[at + 3] = Math.abs(value) * 26;
  }
  context.putImageData(image, 0, 0);
  return grain;
}

/** Slow unevenness of the pulp: broad soft patches, a little warmer or paler. */
function mottle(context: Context, random: Random) {
  for (let i = 0; i < 22; i++) {
    const x = random() * PAGE_WIDTH;
    const y = random() * PAGE_HEIGHT;
    const radius = 140 + random() * 380;
    const warm = i % 2 === 0;
    const colour = pageColour(warm ? "kraft" : "glint");
    const patch = context.createRadialGradient(x, y, 0, x, y, radius);
    patch.addColorStop(0, colour);
    patch.addColorStop(1, colour.replace(")", " / 0)"));
    context.globalAlpha = warm ? 0.028 : 0.09;
    context.fillStyle = patch;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  context.globalAlpha = 1;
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
  const steps = 8;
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
    context.globalAlpha = alpha * (0.82 + random() * 0.3);
    context.lineWidth = width * (0.85 + random() * 0.3);
    context.beginPath();
    context.moveTo(...last);
    context.lineTo(...next);
    context.stroke();
    last = next;
  }
  context.globalAlpha = 1;
}

/** Faint upright lines the mould leaves in laid paper: seen only when looked at closely. */
function chainLines(context: Context, random: Random) {
  for (let x = 40 + random() * 40; x < PAGE_WIDTH; x += 84 + random() * 24) {
    ruled(context, random, [x, 0], [x + (random() - 0.5) * 8, PAGE_HEIGHT], {
      colour: "glint",
      width: 2.6,
      alpha: 0.14,
    });
  }
}

/** Short curled fibres, many at a time under one stroke. */
function fibres(
  context: Context,
  random: Random,
  {
    count,
    colour,
    alpha,
    width,
    length,
    curl = 1,
  }: { count: number; colour: string; alpha: number; width: number; length: number; curl?: number },
) {
  context.strokeStyle = pageColour(colour);
  context.lineCap = "round";
  context.lineWidth = width;
  context.globalAlpha = alpha;
  context.beginPath();
  for (let i = 0; i < count; i++) {
    const x = random() * PAGE_WIDTH;
    const y = random() * PAGE_HEIGHT;
    const angle = random() * Math.PI * 2;
    const long = length * (0.4 + random());
    const bend = (random() - 0.5) * long * curl;
    const dx = Math.cos(angle) * long;
    const dy = Math.sin(angle) * long;
    context.moveTo(x, y);
    context.quadraticCurveTo(x + dx / 2 - Math.sin(angle) * bend, y + dy / 2 + Math.cos(angle) * bend, x + dx, y + dy);
  }
  context.stroke();
  context.globalAlpha = 1;
}

export const LINED = { first: 180, pitch: 55, margin: 116 } as const;

function lines(context: Context, random: Random) {
  const rule = { colour: "paper-rule", width: 1.9, alpha: 0.62 };
  for (let y = LINED.first; y <= PAGE_HEIGHT - 72; y += LINED.pitch) {
    ruled(context, random, [34 + random() * 12, y], [PAGE_WIDTH - 34 - random() * 12, y], rule);
  }
  // The head rule and the margin are ruled twice, and cross with a little to spare.
  const red = { colour: "chili", width: 1.7, alpha: 0.55 };
  for (const y of [LINED.first - 60, LINED.first - 52]) {
    ruled(context, random, [28 + random() * 8, y], [PAGE_WIDTH - 28 - random() * 8, y], red);
  }
  for (const x of [LINED.margin, LINED.margin + 8]) {
    ruled(context, random, [x, 40 + random() * 16], [x, PAGE_HEIGHT - 40 - random() * 16], red);
  }
}

/** Dots at the pace of the lined paper's rules, quiet enough to be written across. */
function dots(context: Context, random: Random) {
  const pitch = LINED.pitch;
  const columns = Math.floor((PAGE_WIDTH - 120) / pitch) + 1;
  const rows = Math.floor((PAGE_HEIGHT - 140) / pitch) + 1;
  const left = (PAGE_WIDTH - (columns - 1) * pitch) / 2;
  const top = (PAGE_HEIGHT - (rows - 1) * pitch) / 2;
  context.fillStyle = pageColour("paper-rule");
  context.globalAlpha = 0.8;
  context.beginPath();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [x, y] = [left + column * pitch, top + row * pitch];
      // Inked unevenly, as a press leaves them: no two quite the same size.
      const radius = 2.4 + (random() - 0.5) * 0.7;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, Math.PI * 2);
    }
  }
  context.fill();
  context.globalAlpha = 1;
}

/** A grid at the pace of lined paper's rules, ruled by hand from edge to edge. */
function squares(context: Context, random: Random) {
  const rule = { colour: "paper-rule", width: 1.6, alpha: 0.42 };
  const pitch = LINED.pitch;
  for (let y = LINED.first % pitch; y < PAGE_HEIGHT - 8; y += pitch) ruled(context, random, [0, y], [PAGE_WIDTH, y], rule);
  for (let x = (PAGE_WIDTH % pitch) / 2; x < PAGE_WIDTH; x += pitch) ruled(context, random, [x, 0], [x, PAGE_HEIGHT], rule);
}

/** How strongly one of gingham's bands takes its thread. */
const BAND = 0.17;

/**
 * Gingham, woven: bands of one thread across and down, each as wide as the gap between two,
 * so that it is darker where they cross; the threads of the weave run through them.
 */
function gingham(context: Context, random: Random, tone: string) {
  const pitch = LINED.pitch;
  const colour = pageColour(tone);
  context.fillStyle = colour;
  const bands = (length: number, across: number, band: (at: number, wide: number) => void) => {
    for (let at = (across % (2 * pitch)) / 2 - pitch / 2; at < across; at += 2 * pitch) band(at, pitch);
    // The threads lie along the band, none as strong as the next.
    for (let at = (across % (2 * pitch)) / 2 - pitch / 2; at < across; at += 2 * pitch) {
      for (let thread = 3; thread < pitch; thread += 6) {
        context.globalAlpha = 0.03 + random() * 0.05;
        if (length === PAGE_HEIGHT) context.fillRect(at + thread, 0, 2, length);
        else context.fillRect(0, at + thread, length, 2);
      }
    }
  };
  bands(PAGE_HEIGHT, PAGE_WIDTH, (x, wide) => {
    context.globalAlpha = BAND;
    context.fillRect(x, 0, wide, PAGE_HEIGHT);
  });
  bands(PAGE_WIDTH, PAGE_HEIGHT, (y, wide) => {
    context.globalAlpha = BAND;
    context.fillRect(0, y, PAGE_WIDTH, wide);
  });
  context.globalAlpha = 1;
}

/**
 * Kraft: unbleached pulp, clouded darker and paler, with long dark fibres of bark, pale ones
 * lying over them, and specks. Sparse enough that black ink on it stays as black.
 */
function kraft(context: Context, random: Random) {
  for (let i = 0; i < 70; i++) {
    const x = random() * PAGE_WIDTH;
    const y = random() * PAGE_HEIGHT;
    const radius = 40 + random() * 150;
    const colour = pageColour(i % 3 ? "paper-kraft-side" : "paper-kraft-lit");
    const patch = context.createRadialGradient(x, y, 0, x, y, radius);
    patch.addColorStop(0, colour);
    patch.addColorStop(1, colour.replace(")", " / 0)"));
    context.globalAlpha = 0.07;
    context.fillStyle = patch;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  context.globalAlpha = 1;
  // The long ones lie nearly straight; most are short.
  fibres(context, random, { count: 2400, colour: "paper-kraft-side", alpha: 0.42, width: 1.2, length: 8, curl: 0.5 });
  fibres(context, random, { count: 340, colour: "paper-kraft-side", alpha: 0.5, width: 1.6, length: 26, curl: 0.3 });
  fibres(context, random, { count: 220, colour: "black", alpha: 0.2, width: 1.1, length: 13, curl: 0.4 });
  fibres(context, random, { count: 1500, colour: "paper-kraft-lit", alpha: 0.6, width: 1.2, length: 9, curl: 0.5 });
  fibres(context, random, { count: 2600, colour: "black", alpha: 0.26, width: 2.1, length: 0.7 });
}

/** The pale cut edge of the card: the side toward the window catches the light. */
function cutEdge(context: Context, random: Random, runsOn?: "left" | "right") {
  const side = (from: [number, number], to: [number, number], colour: string, alpha: number) =>
    ruled(context, random, from, to, { colour, width: 3, alpha });
  if (runsOn !== "left") side([1.5, 0], [1.5, PAGE_HEIGHT], "glint", 0.9);
  side([0, 1.5], [PAGE_WIDTH, 1.5], "glint", 0.9);
  if (runsOn !== "right") side([PAGE_WIDTH - 1.5, 0], [PAGE_WIDTH - 1.5, PAGE_HEIGHT], "paper-fibre", 0.2);
  side([0, PAGE_HEIGHT - 1.5], [PAGE_WIDTH, PAGE_HEIGHT - 1.5], "paper-fibre", 0.24);
}

/** `runsOn` is the side where the sheet goes on, under a wire, and so has no cut edge. */
export function paintPaper(context: Context, paper: Paper, seed: string, runsOn?: "left" | "right") {
  const random = randomFrom(seed);
  context.save();
  // Gingham is white card woven over in its tone.
  context.fillStyle = pageColour(paper.kind === "gingham" ? "white" : paper.tone);
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
  mottle(context, random);
  const tooth = context.createPattern(grainTile(), "repeat");
  if (tooth) {
    context.save();
    context.scale(2, 2);
    context.fillStyle = tooth;
    context.fillRect(0, 0, PAGE_WIDTH / 2, PAGE_HEIGHT / 2);
    context.restore();
  }
  if (paper.kind === "kraft") kraft(context, random);
  else {
    // A woven pattern has no lines of the mould across it.
    if (paper.kind === "gingham") gingham(context, random, paper.tone);
    else chainLines(context, random);
    if (paper.kind === "squared") squares(context, random);
    if (paper.kind === "lined") lines(context, random);
    if (paper.kind === "dotted") dots(context, random);
    // Fibres lie over the printing, as ink sinks into paper.
    fibres(context, random, { count: 1500, colour: "paper-fibre", alpha: 0.13, width: 0.9, length: 9 });
    fibres(context, random, { count: 900, colour: "glint", alpha: 0.75, width: 1.3, length: 11 });
    for (const colour of ["chili", "sky", "pandan", "kraft"]) {
      fibres(context, random, { count: 16, colour, alpha: 0.42, width: 1.3, length: 6 });
    }
  }
  cutEdge(context, random, runsOn);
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
