/**
 * A photo as it lies on the page (DESIGN.md, Photos and Mounts): the print with its thickness,
 * its hair of light, and its shadow, and the five mounts. Everything is drawn in page units
 * from the item and its seed, so that the flat page, the sheet in the air, a thumbnail, and an
 * export show the very same paper, tear, and tape. The light comes from the upper left.
 */
import { mountMargin } from "@/book/photo";
import type { Paper, Photo } from "@/book/types";
import { between, faded, pageColour } from "./colours";
import { randomFrom } from "./paper";
import type { Decoded } from "./photos";

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Random = () => number;
type Point = [number, number];
type Box = { x: number; y: number; width: number; height: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** How far anything a photo paints reaches beyond its outer edge: shadow, tape, and fibres. */
export function bleedOf({ mount, width, height }: Pick<Photo, "mount" | "width" | "height">): number {
  const short = Math.min(width, height);
  if (mount === "taped") return Math.ceil(tapeSize(short).length * 0.5) + 24;
  if (mount === "corners") return Math.ceil(cornerSize(short) * 0.12) + 24;
  return mount === "torn" ? 48 : 24;
}

const rectOf = ({ width, height }: Pick<Photo, "width" | "height">, out = 0): Box => ({
  x: -width / 2 - out,
  y: -height / 2 - out,
  width: width + out * 2,
  height: height + out * 2,
});

const outline = ({ x, y, width, height }: Box): Point[] => [
  [x, y],
  [x + width, y],
  [x + width, y + height],
  [x, y + height],
];

function trace(context: Context, points: readonly Point[]) {
  context.beginPath();
  points.forEach(([x, y], at) => (at ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.closePath();
}

/**
 * The shadow of a shape, which is filled under it: a canvas takes a shadow in its own pixels,
 * so what is said in page units is turned into those.
 */
function cast(context: Context, points: readonly Point[], fill: string, pixels: number, blur: number, x: number, y: number, alpha: number) {
  context.save();
  context.shadowColor = faded(pageColour("black"), alpha);
  context.shadowBlur = blur * pixels;
  context.shadowOffsetX = x * pixels;
  context.shadowOffsetY = y * pixels;
  context.fillStyle = fill;
  trace(context, points);
  context.fill();
  context.restore();
}

/** A line along a run of points. */
function line(context: Context, points: readonly Point[], colour: string, width: number) {
  context.beginPath();
  points.forEach(([x, y], at) => (at ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.stroke();
}

/**
 * Many short strokes drawn as a few: those of one colour and nearly one width go into one path,
 * which a canvas paints many times faster than each on its own.
 */
function strokes(context: Context) {
  const paths = new Map<string, { path: Path2D; colour: string; width: number }>();
  return {
    add([x, y]: Point, [u, v]: Point, colour: string, width: number, alpha: number) {
      const strength = Math.round(alpha * 10) / 10 || 0.05;
      const broad = Math.round(width * 4) / 4;
      const key = `${colour} ${strength} ${broad}`;
      let one = paths.get(key);
      if (!one) paths.set(key, (one = { path: new Path2D(), colour: faded(colour, strength), width: broad }));
      one.path.moveTo(x, y);
      one.path.lineTo(u, v);
    },
    paint() {
      for (const { path, colour, width } of paths.values()) {
        context.strokeStyle = colour;
        context.lineWidth = width;
        context.stroke(path);
      }
    },
  };
}

/** The photo paper of the print: its shadow on the page, and its thickness at the lower right. */
function stock(context: Context, box: Box, pixels: number) {
  const points = outline(box);
  const core = between(pageColour("white"), pageColour("black"), 0.18);
  cast(context, points, core, pixels, 14, 2.5, 5, 0.26);
  cast(context, points, core, pixels, 2.6, 0.9, 1.6, 0.34);
  context.fillStyle = core;
  context.fillRect(box.x + 0.9, box.y + 1.4, box.width, box.height);
}

/** The hair of light along the upper left edge, and the shaded one opposite. */
function edges(context: Context, { x, y, width, height }: Box) {
  context.lineCap = "butt";
  line(
    context,
    [
      [x + 0.6, y + height],
      [x + 0.6, y + 0.6],
      [x + width, y + 0.6],
    ],
    faded(pageColour("white"), 0.6),
    1.2,
  );
  line(
    context,
    [
      [x + width - 0.4, y],
      [x + width - 0.4, y + height - 0.4],
      [x, y + height - 0.4],
    ],
    faded(pageColour("black"), 0.14),
    0.8,
  );
}

/** The picture itself, its colours as they were taken; blank paper where it cannot be had. */
function picture(context: Context, item: Photo, photo: Decoded | null) {
  const { x, y, width, height } = rectOf(item);
  if (!photo) {
    context.fillStyle = between(pageColour("ivory"), pageColour("black"), 0.08);
    context.fillRect(x, y, width, height);
    return;
  }
  const { crop } = item;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    photo.image,
    crop.x * photo.scale,
    crop.y * photo.scale,
    crop.width * photo.scale,
    crop.height * photo.scale,
    x,
    y,
    width,
    height,
  );
}

function none(context: Context, item: Photo, photo: Decoded | null, pixels: number) {
  const box = rectOf(item);
  stock(context, box, pixels);
  picture(context, item, photo);
  edges(context, box);
}

/** An even margin of white photo paper, smoother than any page, with a soft sheen. */
function border(context: Context, item: Photo, photo: Decoded | null, pixels: number) {
  const box = rectOf(item, mountMargin(item));
  stock(context, box, pixels);
  const sheen = context.createLinearGradient(box.x, box.y, box.x + box.width, box.y + box.height);
  const white = pageColour("white");
  const glint = pageColour("paper-glint");
  sheen.addColorStop(0, glint);
  sheen.addColorStop(0.45, between(white, glint, 0.65));
  sheen.addColorStop(1, between(white, pageColour("black"), 0.02));
  context.fillStyle = sheen;
  context.fillRect(box.x, box.y, box.width, box.height);
  picture(context, item, photo);
  // Where the emulsion ends the paper stands a little higher: a fine shade along the top and
  // left of the picture, and a light along the other two sides.
  const print = rectOf(item);
  line(context, [[print.x, print.y + print.height], [print.x, print.y], [print.x + print.width, print.y]], faded(pageColour("black"), 0.22), 0.9);
  line(context, [[print.x + print.width, print.y], [print.x + print.width, print.y + print.height], [print.x, print.y + print.height]], faded(glint, 0.8), 0.9);
  edges(context, box);
}

/** A corner's leg: 14% of the shorter side, 40 to 96 units. */
const cornerSize = (short: number) => clamp(short * 0.14, 40, 96);

/**
 * One folded corner. `sx` and `sy` say which corner of the print it holds (-1 left or upper).
 * It is a triangle of paper whose two outer edges are rounded folds; the print is tucked into
 * the slit along the third, and a fine gold line follows that edge a little inside it.
 */
function corner(context: Context, box: Box, sx: -1 | 1, sy: -1 | 1, size: number, tone: Paper["tone"], pixels: number) {
  const over = size * 0.09;
  // The print's own corner, the paper's point just beyond it, and the ends of the two legs.
  const px = sx < 0 ? box.x : box.x + box.width;
  const py = sy < 0 ? box.y : box.y + box.height;
  const tip: Point = [px + sx * over, py + sy * over];
  const along: Point = [px - sx * size, py + sy * over];
  const down: Point = [px + sx * over, py - sy * size];
  const points = [tip, along, down];
  const paper = pageColour(tone === "black" ? "ivory" : "midnight");
  const white = pageColour("paper-glint");
  const black = pageColour("black");
  const lift = tone === "black" ? 0.4 : 0.16;

  cast(context, points, paper, pixels, 7, 1.6, 3, 0.42);
  context.save();
  trace(context, points);
  context.clip();
  // The light from the upper left, across the whole of it.
  const across = context.createLinearGradient(px - size, py - size, px + size, py + size);
  across.addColorStop(0, between(paper, white, lift * 0.7));
  across.addColorStop(0.5, paper);
  across.addColorStop(1, between(paper, black, 0.24));
  context.fillStyle = across;
  context.fillRect(px - size * 1.2, py - size * 1.2, size * 2.4, size * 2.4);
  // The two folds, each round: lit where it turns to the light, shaded where it turns away.
  const round = size * 0.16;
  for (const [x, y, dx, dy, lit] of [
    [tip[0], tip[1], 0, -sy, sy < 0],
    [tip[0], tip[1], -sx, 0, sx < 0],
  ] as const) {
    const fold = context.createLinearGradient(x, y, x + dx * round, y + dy * round);
    fold.addColorStop(0, faded(black, lit ? 0.1 : 0.45));
    fold.addColorStop(0.28, faded(lit ? white : black, lit ? 0.5 : 0.3));
    fold.addColorStop(1, faded(lit ? white : black, 0));
    context.fillStyle = fold;
    context.fillRect(px - size * 1.2, py - size * 1.2, size * 2.4, size * 2.4);
  }
  context.restore();
  // The slit the print is tucked into: the thickness of the paper's edge, lit or shaded, and the
  // dark of the gap under it.
  const facing = sx + sy < 0 ? black : white;
  line(context, [along, down], faded(black, 0.55), 2.4);
  line(context, [[along[0] + sx * 1.8, along[1]], [down[0], down[1] + sy * 1.8]], faded(facing === white ? white : between(paper, white, 0.6), 0.55), 1.1);

  // The fine line of gold, beside the slit and ending short of both folds.
  const inside = size * 0.2;
  const end: [Point, Point] = [
    [along[0] + sx * inside, along[1]],
    [down[0], down[1] + sy * inside],
  ];
  const short = 0.09;
  const on = (t: number): Point => [end[0][0] + (end[1][0] - end[0][0]) * t, end[0][1] + (end[1][1] - end[0][1]) * t];
  const from = on(short);
  const to = on(1 - short);
  const leaf = context.createLinearGradient(from[0], from[1], to[0], to[1]);
  // Warmed toward ochre: a yellow gold mixes with the blue of the corner into green.
  const warm = (gold: string) => between(gold, pageColour("ochre"), 0.35);
  const gold = tone === "black" ? between(pageColour("brass"), black, 0.24) : warm(pageColour("gold"));
  leaf.addColorStop(0, between(gold, black, 0.08));
  leaf.addColorStop(0.42, tone === "black" ? pageColour("brass") : warm(pageColour("gold-day")));
  leaf.addColorStop(0.55, between(warm(pageColour("gold-day")), white, tone === "black" ? 0.15 : 0.35));
  leaf.addColorStop(1, gold);
  context.beginPath();
  context.moveTo(...from);
  context.lineTo(...to);
  context.strokeStyle = leaf;
  context.lineWidth = clamp(size * 0.046, 2.3, 4);
  context.lineCap = "round";
  context.stroke();
  context.lineCap = "butt";
}

function corners(context: Context, item: Photo, photo: Decoded | null, tone: Paper["tone"], pixels: number) {
  none(context, item, photo, pixels);
  const box = rectOf(item);
  const size = cornerSize(Math.min(item.width, item.height));
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) corner(context, box, sx, sy, size, tone, pixels);
}

const tapeSize = (short: number) => ({ length: clamp(short * 0.38, 104, 300), width: clamp(short * 0.115, 36, 86) });

/** One torn end of a tape, from `from` across to `to`: teeth of every depth, none alike. */
function torn(random: Random, x: number, from: number, to: number, depth: number, way: -1 | 1): Point[] {
  const steps = 9 + Math.floor(random() * 5);
  const points: Point[] = [];
  let slope = (random() - 0.5) * depth;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const tooth = (i % 2 ? random() * depth : random() * depth * 0.35) + slope * (t - 0.5);
    points.push([x + way * tooth, from + (to - from) * t + (i && i < steps ? (random() - 0.5) * ((to - from) / steps) * 0.7 : 0)]);
  }
  slope = 0;
  return points;
}

/** A piece of plain paper tape, slightly see-through, over the middle of `at`, aslant. */
function tape(context: Context, random: Random, at: Point, angle: number, short: number, pixels: number) {
  const size = tapeSize(short);
  const length = size.length * (0.9 + random() * 0.2);
  const width = size.width * (0.94 + random() * 0.12);
  const [half, high] = [length / 2, width / 2];
  const wander = () => (random() - 0.5) * 1.4;
  const points: Point[] = [
    [-half, -high],
    [-half * 0.33, -high + wander()],
    [half * 0.33, -high + wander()],
    ...torn(random, half, -high, high, width * 0.17, -1),
    [half * 0.33, high + wander()],
    [-half * 0.33, high + wander()],
    ...torn(random, -half, high, -high, width * 0.17, 1),
  ];
  const ochre = pageColour("ochre");
  // Pale, and yet seen on cream paper, which is nearly its colour.
  const pale = between(ochre, pageColour("ivory"), 0.3);
  const dark = between(ochre, pageColour("black"), 0.35);
  const white = pageColour("paper-glint");

  context.save();
  context.translate(...at);
  context.rotate(angle);
  cast(context, points, faded(pale, 0.16), pixels, 4, 0.8, 2, 0.48);
  context.fillStyle = faded(pale, 0.83);
  trace(context, points);
  context.fill();
  trace(context, points);
  context.clip();
  // The roundness it had on its roll, and the light across it.
  const round = context.createLinearGradient(0, -high, 0, high);
  round.addColorStop(0, faded(white, 0.22));
  round.addColorStop(0.18, faded(white, 0.04));
  round.addColorStop(0.8, faded(dark, 0));
  round.addColorStop(1, faded(dark, 0.2));
  context.fillStyle = round;
  context.fillRect(-half, -high, length, width);
  // The paper showing more through in some places than in others.
  for (let i = 0; i < 14; i++) {
    const x = (random() - 0.5) * length;
    const y = (random() - 0.5) * width;
    const wide = width * (0.25 + random() * 0.45);
    const cloud = context.createRadialGradient(x, y, 0, x, y, wide);
    const tint = random() < 0.5 ? white : dark;
    cloud.addColorStop(0, faded(tint, 0.06 + random() * 0.07));
    cloud.addColorStop(1, faded(tint, 0));
    context.fillStyle = cloud;
    context.fillRect(x - wide, y - wide, wide * 2, wide * 2);
  }
  // The paper's fibres: hair-fine, lying mostly along the tape, some lighter than the paper.
  context.lineCap = "round";
  const grain = strokes(context);
  const fibres = Math.round((length * width) / 22);
  for (let i = 0; i < fibres; i++) {
    const x = (random() - 0.5) * length;
    const y = (random() - 0.5) * width;
    const turn = (random() - 0.5) * (random() < 0.8 ? 0.5 : 2);
    const long = 1.5 + random() * 5;
    const lit = random() < 0.5;
    grain.add([x, y], [x + Math.cos(turn) * long, y + Math.sin(turn) * long], lit ? white : dark, 0.35 + random() * 0.4, lit ? 0.08 + random() * 0.14 : 0.05 + random() * 0.09);
  }
  // The crepe of it: faint creases across, closer in some places than in others.
  for (let x = -half + random() * 7; x < half; x += 2 + random() * 7) {
    // Each short of the full width, starting where it will.
    const from = -high + random() * width * 0.5;
    const to = from + width * (0.25 + random() * 0.6);
    const lean = (random() - 0.5) * 2.5;
    grain.add([x, from], [x + lean, to], random() < 0.5 ? white : dark, 0.7 + random() * 0.8, 0.04 + random() * 0.07);
  }
  grain.paint();
  context.restore();

  context.save();
  context.translate(...at);
  context.rotate(angle);
  // Where it was torn off its roll, single fibres stand out of both ends.
  context.lineCap = "round";
  for (const way of [-1, 1] as const) {
    for (let y = -high + 1; y < high; y += 0.9 + random() * 2.2) {
      const from = way * (half - width * 0.09 + random() * width * 0.05);
      const long = width * 0.02 + random() * random() * width * 0.14;
      line(
        context,
        [
          [from, y],
          [from + way * long, y + (random() - 0.5) * long * 0.7],
        ],
        faded(pale, 0.25 + random() * 0.45),
        0.4 + random() * 0.6,
      );
    }
  }
  line(context, points.slice(0, 4), faded(white, 0.45), 0.9);
  const lower = points.findIndex(([, y], index) => index > 3 && y >= high - 0.8 && index > points.length / 3);
  if (lower > 0) line(context, points.slice(lower, lower + 3), faded(dark, 0.3), 0.8);
  context.restore();
}

function taped(context: Context, item: Photo, photo: Decoded | null, pixels: number) {
  none(context, item, photo, pixels);
  const box = rectOf(item);
  const short = Math.min(item.width, item.height);
  const random = randomFrom(`tape ${item.seed}`);
  const inward = () => short * (0.015 + random() * 0.035);
  // Across the corner, each leaning its own way from the half right angle.
  const aslant = () => -Math.PI / 4 + (random() - 0.5) * 0.34;
  tape(context, random, [box.x + inward(), box.y + inward()], aslant(), short, pixels);
  tape(context, random, [box.x + box.width - inward(), box.y + box.height - inward()], aslant(), short, pixels);
}

/** Smooth chance along a closed line of `length`, with a knot every `every` units or so. */
function wave(random: Random, length: number, every: number) {
  const knots = Math.max(3, Math.round(length / every));
  const values = Array.from({ length: knots }, () => random() * 2 - 1);
  return (at: number) => {
    const place = ((((at / length) % 1) + 1) % 1) * knots;
    const index = Math.floor(place);
    const t = place - index;
    const ease = t * t * (3 - 2 * t);
    return values[index % knots] * (1 - ease) + values[(index + 1) % knots] * ease;
  };
}

/**
 * The two lines of a torn print, taken round its edge: where the picture ends, and where the
 * white core under it ends, 6 to 18 units further out. Both wander, each by its own chance.
 */
export function tear({ width, height, seed }: Pick<Photo, "width" | "height" | "seed">) {
  const random = randomFrom(`tear ${seed}`);
  const short = Math.min(width, height);
  const length = 2 * (width + height);
  const usual = clamp(short * 0.028, 8, 14);
  const bite = clamp(short * 0.02, 4, 12);
  const [broad, mid, fine, rim, swell] = [wave(random, length, 210), wave(random, length, 70), wave(random, length, 22), wave(random, length, 120), wave(random, length, 30)];
  const inner: Point[] = [];
  const outer: Point[] = [];
  const out: Point[] = [];
  const sides: [Point, Point, Point][] = [
    [[-width / 2, -height / 2], [1, 0], [0, -1]],
    [[width / 2, -height / 2], [0, 1], [1, 0]],
    [[width / 2, height / 2], [-1, 0], [0, 1]],
    [[-width / 2, height / 2], [0, -1], [-1, 0]],
  ];
  let walked = 0;
  for (const [index, [from, way, normal]] of sides.entries()) {
    const side = index % 2 ? height : width;
    for (let at = 0; at < side; ) {
      const s = walked + at;
      // Near a corner the two sides' directions are shared, so that the line turns, not jumps.
      const before = sides[(index + 3) % 4][2];
      const share = at < 12 ? (1 - at / 12) * 0.5 : 0;
      const nx = normal[0] * (1 - share) + before[0] * share;
      const ny = normal[1] * (1 - share) + before[1] * share;
      const x = from[0] + way[0] * at;
      const y = from[1] + way[1] * at;
      const cut = broad(s) * bite * 0.75 + mid(s) * bite * 0.45 + fine(s) * bite * 0.2 + (random() - 0.5) * 1.8;
      // Torn through at a slant, the core shows broad along one stretch and hardly along another.
      const core = clamp(usual + rim(s) * 7 + swell(s) * 2.5 + (random() - 0.5) * 2.4, 6, 18);
      inner.push([x + nx * (cut - usual * 0.45), y + ny * (cut - usual * 0.45)]);
      const reach = cut - usual * 0.45 + core;
      outer.push([x + nx * reach, y + ny * reach]);
      out.push([nx, ny]);
      at += 2.6 + random() * 3.4;
    }
    walked += side;
  }
  return { inner, outer, out };
}

function tornEdge(context: Context, item: Photo, photo: Decoded | null, pixels: number) {
  const { inner, outer, out } = tear(item);
  const random = randomFrom(`fibre ${item.seed}`);
  const white = pageColour("white");
  const black = pageColour("black");
  const core = between(white, pageColour("ivory"), 0.4);

  cast(context, outer, core, pixels, 14, 2.5, 5, 0.28);
  cast(context, outer, core, pixels, 3, 0.8, 1.4, 0.24);
  // Single fibres that stand out of the core.
  context.lineCap = "round";
  for (let i = 0; i < outer.length; i += 1) {
    // In tufts: many along one stretch of the tear, none along the next.
    if (random() > (Math.sin(i * 0.19 + item.seed) > 0.2 ? 0.5 : 0.1)) continue;
    const [x, y] = outer[i];
    const [nx, ny] = out[i];
    const long = 1 + random() * random() * 10;
    const bend = (random() - 0.5) * long * 2;
    context.beginPath();
    context.moveTo(x - nx * 1.5, y - ny * 1.5);
    context.quadraticCurveTo(x + nx * long * 0.5 - ny * bend * 0.3, y + ny * long * 0.5 + nx * bend * 0.3, x + nx * long - ny * bend, y + ny * long + nx * bend);
    context.strokeStyle = faded(between(white, black, 0.06), 0.35 + random() * 0.5);
    context.lineWidth = 0.35 + random() * 0.55;
    context.stroke();
  }
  // The core's own grain, inside the rim.
  context.save();
  trace(context, outer);
  context.clip();
  const grain = strokes(context);
  for (let i = 0; i < outer.length; i++) {
    for (let k = 0; k < 2; k++) {
      const t = random();
      const x = inner[i][0] + (outer[i][0] - inner[i][0]) * t + (random() - 0.5) * 4;
      const y = inner[i][1] + (outer[i][1] - inner[i][1]) * t + (random() - 0.5) * 4;
      const turn = random() * Math.PI;
      const long = 0.5 + random() * 2;
      const lit = random() < 0.5;
      grain.add([x, y], [x + Math.cos(turn) * long, y + Math.sin(turn) * long], lit ? pageColour("paper-glint") : black, 0.3 + random() * 0.4, lit ? 0.4 : 0.03 + random() * 0.05);
    }
  }
  grain.paint();
  // It thins towards the print, and lies a shade lower there.
  trace(context, inner);
  context.strokeStyle = faded(black, 0.07);
  context.lineWidth = 6;
  context.stroke();
  context.restore();

  context.save();
  trace(context, inner);
  context.clip();
  // Beyond the print where the tear wanders outwards, the picture still runs to its edge.
  const { x, y, width, height } = rectOf(item, 20);
  context.fillStyle = core;
  context.fillRect(x, y, width, height);
  pictureTo(context, item, photo, 18);
  context.restore();
  // The skin of the print where it parts from its core: a shade, and a light just beyond it.
  trace(context, inner);
  context.strokeStyle = faded(black, 0.28);
  context.lineWidth = 0.9;
  context.stroke();
}

/** The picture drawn `out` units past its print, as far as the photo has anything there. */
function pictureTo(context: Context, item: Photo, photo: Decoded | null, out: number) {
  if (!photo) return picture(context, { ...item, width: item.width + out * 2, height: item.height + out * 2 }, null);
  const perUnit = item.crop.width / item.width;
  const pad = out * perUnit;
  const wide = { ...item.crop, x: item.crop.x - pad, y: item.crop.y - pad, width: item.crop.width + pad * 2, height: item.crop.height + pad * 2 };
  const { x, y, width, height } = rectOf(item, out);
  // Where the crop reaches the photo's own edge there is nothing further out: the print itself
  // is drawn first, under the rest, to stand in that sliver.
  const inside = wide.x >= 0 && wide.y >= 0 && (wide.x + wide.width) * photo.scale <= photo.image.width && (wide.y + wide.height) * photo.scale <= photo.image.height;
  if (!inside) picture(context, item, photo);
  context.imageSmoothingQuality = "high";
  context.drawImage(photo.image, wide.x * photo.scale, wide.y * photo.scale, wide.width * photo.scale, wide.height * photo.scale, x, y, width, height);
}

/**
 * Paints a photo with its mount about the origin, which is the middle of its print, turned as
 * the item is. `pixels` is how many pixels of the canvas a page unit is.
 */
export function paintPhoto(context: Context, item: Photo, photo: Decoded | null, tone: Paper["tone"], pixels: number) {
  context.save();
  context.lineJoin = "round";
  if (item.mount === "none") none(context, item, photo, pixels);
  else if (item.mount === "border") border(context, item, photo, pixels);
  else if (item.mount === "corners") corners(context, item, photo, tone, pixels);
  else if (item.mount === "taped") taped(context, item, photo, pixels);
  else tornEdge(context, item, photo, pixels);
  context.restore();
}
