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
  return mount === "torn" ? 34 : 24;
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

/** The photo paper of the print: its shadow on the page, and its thickness at the lower right. */
function stock(context: Context, box: Box, pixels: number) {
  const points = outline(box);
  const core = between(pageColour("white"), pageColour("black"), 0.18);
  cast(context, points, core, pixels, 14, 2.5, 5, 0.26);
  cast(context, points, core, pixels, 3, 0.8, 1.4, 0.24);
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
  sheen.addColorStop(0, between(white, "rgb(255 255 255)", 0.7));
  sheen.addColorStop(0.45, white);
  sheen.addColorStop(1, between(white, pageColour("black"), 0.045));
  context.fillStyle = sheen;
  context.fillRect(box.x, box.y, box.width, box.height);
  picture(context, item, photo);
  // Where the emulsion ends the paper stands a little higher: a fine shade along the top and
  // left of the picture, and a light along the other two sides.
  const print = rectOf(item);
  line(context, [[print.x, print.y + print.height], [print.x, print.y], [print.x + print.width, print.y]], faded(pageColour("black"), 0.22), 0.9);
  line(context, [[print.x + print.width, print.y], [print.x + print.width, print.y + print.height], [print.x, print.y + print.height]], faded("rgb(255 255 255)", 0.8), 0.9);
  edges(context, box);
}

/** A corner's leg: 14% of the shorter side, 40 to 96 units. */
const cornerSize = (short: number) => clamp(short * 0.14, 40, 96);

/**
 * One folded corner. `sx` and `sy` say which corner of the print it holds (-1 left or upper).
 * It is a strip of paper folded so that two flaps meet on the diagonal; the print is tucked
 * under the edge that runs across, and a fine gold line follows that edge.
 */
function corner(context: Context, box: Box, sx: -1 | 1, sy: -1 | 1, size: number, tone: Paper["tone"], pixels: number) {
  const over = size * 0.09;
  // The print's own corner, the paper's point just beyond it, and the ends of the two legs.
  const px = sx < 0 ? box.x : box.x + box.width;
  const py = sy < 0 ? box.y : box.y + box.height;
  const tip: Point = [px + sx * over, py + sy * over];
  const along: Point = [px - sx * size, py + sy * over];
  const down: Point = [px + sx * over, py - sy * size];
  const middle: Point = [(along[0] + down[0]) / 2, (along[1] + down[1]) / 2];
  const paper = pageColour(tone === "black" ? "ivory" : "midnight");
  const white = "rgb(255 255 255)";
  const black = pageColour("black");
  const lift = tone === "black" ? 0.25 : 0.13;

  cast(context, [tip, along, down], paper, pixels, 7, 1.6, 3, 0.42);
  // The flap along the top or bottom edge, and the one along the side: each catches the light
  // from the upper left by how it faces.
  const flat = between(paper, sy < 0 ? white : black, sy < 0 ? lift : 0.22);
  const side = between(paper, sx < 0 ? white : black, sx < 0 ? lift * 0.55 : 0.12);
  for (const [points, colour] of [
    [[tip, along, middle], flat],
    [[tip, middle, down], side],
  ] as const) {
    const shade = context.createLinearGradient(box.x < px ? px - size : px, py - size, px, py);
    shade.addColorStop(0, between(colour, white, 0.05));
    shade.addColorStop(1, between(colour, black, 0.1));
    context.fillStyle = shade;
    trace(context, points);
    context.fill();
  }
  // The seam where the two flaps lie on one another: a shade, and the lit edge of the upper.
  const apart = size * 0.018;
  line(context, [tip, middle], faded(black, 0.45), 1.4);
  line(context, [[tip[0] + sx * apart, tip[1] - sy * apart], [middle[0] + sx * apart, middle[1] - sy * apart]], faded(white, 0.22), 1);
  // The folds along the two outer edges, rounded: a light on the upper left ones.
  line(context, [along, tip], faded(sy < 0 ? white : black, sy < 0 ? 0.42 : 0.4), 1.6);
  line(context, [tip, down], faded(sx < 0 ? white : black, sx < 0 ? 0.36 : 0.35), 1.6);
  // The slit the print is tucked into: the edge of the upper layer, and the dark under it.
  line(context, [along, down], faded(black, 0.5), 2.2);
  line(context, [[along[0] + sx * 1.6, along[1] + sy * 1.6], [down[0] + sx * 1.6, down[1] + sy * 1.6]], faded(white, 0.3), 1);
  // The fine line of gold, a little inside the slit, ending short of both folds.
  const inset = size * 0.15;
  const from: Point = [along[0] + sx * (inset * 1.7), along[1] + sy * (inset * 0.7)];
  const to: Point = [down[0] + sx * (inset * 0.7), down[1] + sy * (inset * 1.7)];
  const leaf = context.createLinearGradient(from[0], from[1], to[0], to[1]);
  const gold = pageColour(tone === "black" ? "brass" : "gold");
  leaf.addColorStop(0, between(gold, black, 0.12));
  leaf.addColorStop(0.45, pageColour("gold-day"));
  leaf.addColorStop(0.55, between(pageColour("gold-day"), white, 0.5));
  leaf.addColorStop(1, gold);
  context.beginPath();
  context.moveTo(...from);
  context.lineTo(...to);
  context.strokeStyle = leaf;
  context.lineWidth = clamp(size * 0.028, 1.4, 2.6);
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
  const pale = between(ochre, pageColour("ivory"), 0.62);
  const dark = between(ochre, pageColour("black"), 0.35);
  const white = "rgb(255 255 255)";

  context.save();
  context.translate(...at);
  context.rotate(angle);
  cast(context, points, faded(pale, 0.16), pixels, 4, 0.8, 2, 0.3);
  context.fillStyle = faded(pale, 0.74);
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
  // The paper's fibres: short, of every direction, some lighter than the paper and some darker.
  context.lineCap = "round";
  const fibres = Math.round((length * width) / 34);
  for (let i = 0; i < fibres; i++) {
    const x = (random() - 0.5) * length;
    const y = (random() - 0.5) * width;
    const turn = (random() - 0.5) * 1.3;
    const long = 2 + random() * 7;
    line(
      context,
      [
        [x, y],
        [x + Math.cos(turn) * long, y + Math.sin(turn) * long],
      ],
      random() < 0.55 ? faded(white, 0.16 + random() * 0.22) : faded(dark, 0.08 + random() * 0.14),
      0.5 + random() * 0.7,
    );
  }
  // The crepe of it: faint creases across, closer in some places than in others.
  for (let x = -half + random() * 7; x < half; x += 3.5 + random() * 9) {
    line(context, [[x, -high], [x + (random() - 0.5) * 5, high]], faded(random() < 0.5 ? white : dark, 0.07 + random() * 0.07), 0.8);
  }
  context.restore();

  context.save();
  context.translate(...at);
  context.rotate(angle);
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
  const bite = clamp(short * 0.012, 2.6, 7);
  const [broad, fine, rim, swell] = [wave(random, length, 150), wave(random, length, 34), wave(random, length, 90), wave(random, length, 26)];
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
      const cut = broad(s) * bite * 0.6 + fine(s) * bite * 0.4 + (random() - 0.5) * 1.6;
      const core = clamp(usual + rim(s) * 6 + swell(s) * 2.5 + (random() - 0.5) * 2.2, 6, 18);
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
    if (random() > 0.42) continue;
    const [x, y] = outer[i];
    const [nx, ny] = out[i];
    const long = 1.5 + random() * random() * 9;
    const bend = (random() - 0.5) * long;
    context.beginPath();
    context.moveTo(x - nx * 1.5, y - ny * 1.5);
    context.quadraticCurveTo(x + nx * long * 0.5 - ny * bend * 0.3, y + ny * long * 0.5 + nx * bend * 0.3, x + nx * long - ny * bend, y + ny * long + nx * bend);
    context.strokeStyle = faded(between(white, black, 0.06), 0.55 + random() * 0.4);
    context.lineWidth = 0.5 + random() * 0.6;
    context.stroke();
  }
  // The core's own grain, inside the rim.
  context.save();
  trace(context, outer);
  context.clip();
  for (let i = 0; i < outer.length; i++) {
    for (let k = 0; k < 2; k++) {
      const t = random();
      const x = inner[i][0] + (outer[i][0] - inner[i][0]) * t + (random() - 0.5) * 4;
      const y = inner[i][1] + (outer[i][1] - inner[i][1]) * t + (random() - 0.5) * 4;
      const turn = random() * Math.PI;
      const long = 1 + random() * 4;
      line(
        context,
        [
          [x, y],
          [x + Math.cos(turn) * long, y + Math.sin(turn) * long],
        ],
        random() < 0.5 ? faded("rgb(255 255 255)", 0.8) : faded(black, 0.07 + random() * 0.08),
        0.5 + random() * 0.6,
      );
    }
  }
  context.restore();

  context.save();
  trace(context, inner);
  context.clip();
  // Beyond the print where the tear wanders outwards, the picture still runs to its edge.
  const { x, y, width, height } = rectOf(item, 20);
  context.fillStyle = core;
  context.fillRect(x, y, width, height);
  pictureTo(context, item, photo, 14);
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
  // is stretched over that sliver, under the rest.
  picture(context, item, photo);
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
