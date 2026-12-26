/**
 * What the open book is painted with, all made in code (workspace TOOLKIT.md, Realistic
 * shaders): the fibre of paper, the hide of its boards, the pictures of its fold, its edges
 * and its shade, and the shapes its paper is cut to.
 */
import {
  CanvasTexture,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
} from "three/webgpu";

/** A colour token, in linear light. */
export type Colour = (name: string) => Color;

export const css = (colour: Color) => `#${colour.getHexString(SRGBColorSpace)}`;

export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise that repeats every `cells` cells across a tile of `size` texels. */
function noise(size: number, cells: number, random: () => number) {
  const lattice = Array.from({ length: cells * cells }, random);
  const at = (x: number, y: number) => lattice[(y % cells) * cells + (x % cells)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const u = (x / size) * cells;
    const v = (y / size) * cells;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = smooth(u - i);
    const b = smooth(v - j);
    return (
      at(i, j) * (1 - a) * (1 - b) +
      at(i + 1, j) * a * (1 - b) +
      at(i, j + 1) * (1 - a) * b +
      at(i + 1, j + 1) * a * b
    );
  };
}

function texture(data: Uint8Array<ArrayBuffer>, width: number, colour: boolean, tall = width) {
  const made = new DataTexture(data, width, tall);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.magFilter = LinearFilter;
  made.minFilter = LinearMipmapLinearFilter;
  made.generateMipmaps = true;
  made.anisotropy = 8;
  made.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  made.needsUpdate = true;
  return made;
}

/** A height field turned into the normals that light it. */
export function normalsOf(height: Float32Array, size: number, strength: number, tall = size) {
  const data = new Uint8Array(size * tall * 4);
  // Written out, with nothing made for a texel: there are a million of them in the cloth.
  for (let y = 0, k = 0; y < tall; y++) {
    const row = y * size;
    const up = ((y + tall - 1) % tall) * size;
    const down = ((y + 1) % tall) * size;
    for (let x = 0; x < size; x++, k += 4) {
      const dx = (height[row + ((x + 1) % size)] - height[row + ((x + size - 1) % size)]) * strength;
      const dy = (height[down + x] - height[up + x]) * strength;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      data[k] = 127.5 - dx * scale;
      data[k + 1] = 127.5 - dy * scale;
      data[k + 2] = 127.5 + scale;
      data[k + 3] = 255;
    }
  }
  return texture(data, size, false, tall);
}

/** The relief of card: soft pulp, and fibres lying every way. */
export function fibreNormals(size = 512) {
  const random = seeded(11);
  const pulp = noise(size, 64, random);
  const lumps = noise(size, 16, random);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) height[y * size + x] = pulp(x, y) * 0.5 + lumps(x, y) * 0.5;
  }
  for (let i = 0; i < 2600; i++) {
    let x = random() * size;
    let y = random() * size;
    let angle = random() * Math.PI * 2;
    const rise = 0.14 + random() * 0.22;
    for (let step = 4 + random() * 14; step > 0; step--) {
      angle += (random() - 0.5) * 0.45;
      x = (x + Math.cos(angle) + size) % size;
      y = (y + Math.sin(angle) + size) % size;
      height[Math.floor(y) * size + Math.floor(x)] += rise;
    }
  }
  return normalsOf(height, size, 0.9);
}

/**
 * A rectangle cut by hand: its edges wander a little and its corners are not quite round.
 * `round` is the corner's radius, `wander` the farthest an edge strays. A side named in
 * `square` meets its neighbour there, at a corner left sharp.
 */
export function cut(x0: number, y0: number, x1: number, y1: number, round: number, wander: number, seed: number, square?: "left" | "right") {
  const random = seeded(seed);
  const stray = () => (random() - 0.5) * 2 * wander;
  const shape = new Shape();
  const corners: [number, number][] = [
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ];
  const radius = corners.map(([x]) => ((square === "left" && x === x0) || (square === "right" && x === x1) ? 0.0001 : round));
  // Each side from where the corner before it ends to where the corner after it begins.
  const sides: [number, number, number, number][] = [
    [x0 + radius[3], y0, x1 - radius[0], y0],
    [x1, y0 + radius[0], x1, y1 - radius[1]],
    [x1 - radius[1], y1, x0 + radius[2], y1],
    [x0, y1 - radius[2], x0, y0 + radius[3]],
  ];
  shape.moveTo(sides[0][0], sides[0][1]);
  sides.forEach(([fromX, fromY, toX, toY], side) => {
    const steps = 5;
    const straight = (square === "left" && fromX === x0 && toX === x0) || (square === "right" && fromX === x1 && toX === x1);
    for (let at = 1; at <= steps; at++) {
      const t = at / steps;
      const flat = fromY === toY;
      const off = at === steps || straight ? 0 : stray();
      shape.lineTo(fromX + (toX - fromX) * t + (flat ? 0 : off), fromY + (toY - fromY) * t + (flat ? off : 0));
    }
    const next = sides[(side + 1) % 4];
    shape.quadraticCurveTo(corners[side][0], corners[side][1], next[0], next[1]);
  });
  return shape;
}

function canvasOf(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  return { canvas, context: canvas.getContext("2d")! };
}

const picture = (canvas: OffscreenCanvas) => {
  const made = new CanvasTexture(canvas);
  made.colorSpace = SRGBColorSpace;
  return made;
};

/** The fold in the middle of a sewn section: paper dipping into the dark. */
export function gutterPicture(colour: Colour) {
  const { canvas, context } = canvasOf(64, 8);
  context.fillStyle = css(colour("white"));
  context.fillRect(0, 0, 64, 8);
  const shade = context.createLinearGradient(0, 0, 64, 0);
  const dark = css(colour("black"));
  // At its edges it is as dark as the pages' own shade at the spine, so no strip shows.
  for (const [stop, alpha] of [
    [0, "38"],
    [0.25, "44"],
    [0.42, "5c"],
    [0.5, "78"],
    [0.58, "5c"],
    [0.75, "44"],
    [1, "38"],
  ] as const) {
    shade.addColorStop(stop, `${dark}${alpha}`);
  }
  context.fillStyle = shade;
  context.fillRect(0, 0, 64, 8);
  return picture(canvas);
}

/**
 * A sheet of paper in one colour, with fibres of other colours lying in it. It tiles without a
 * seam.
 */
export function sheetPicture(colour: Colour, base: string, seed: number, strength = 1) {
  const size = 512;
  const { canvas, context } = canvasOf(size, size);
  context.fillStyle = css(colour(base));
  context.fillRect(0, 0, size, size);
  const random = seeded(seed);
  const strokes = (count: number, paint: string, alpha: number, width: number, length: number) => {
    context.strokeStyle = css(colour(paint));
    context.globalAlpha = alpha * strength;
    context.lineWidth = width;
    context.lineCap = "round";
    context.beginPath();
    for (let i = 0; i < count; i++) {
      const x = random() * size;
      const y = random() * size;
      const angle = random() * Math.PI * 2;
      const long = length * (0.4 + random());
      const dx = Math.cos(angle) * long;
      const dy = Math.sin(angle) * long;
      // Drawn at the far sides too, so that the tile has no seam.
      for (const ox of [0, -size]) {
        for (const oy of [0, -size]) {
          context.moveTo(x + ox, y + oy);
          context.quadraticCurveTo(x + ox + dx / 2 - dy / 4, y + oy + dy / 2 + dx / 4, x + ox + dx, y + oy + dy);
        }
      }
    }
    context.stroke();
  };
  strokes(900, "black", 0.08, 0.9, 8);
  strokes(700, "white", 0.12, 1.2, 9);
  strokes(40, "ochre", 0.2, 1.3, 7);
  strokes(16, "dusk", 0.2, 1.3, 6);
  strokes(12, "rubric", 0.18, 1.3, 6);
  const made = picture(canvas);
  made.wrapS = made.wrapT = RepeatWrapping;
  made.anisotropy = 8;
  return made;
}

/**
 * The soft dark where a thing lies on what is under it: the shade of a rectangle, baked
 * once. `spread` is how far it reaches beyond the thing, as a share of the picture.
 */
export function contactPicture(colour: Colour, spread: number) {
  const size = 256;
  const { canvas, context } = canvasOf(size, size);
  const edge = size * spread;
  // Only the shadow of a rectangle drawn out of sight lands on the picture.
  context.shadowColor = css(colour("black"));
  context.shadowBlur = edge * 0.9;
  context.shadowOffsetX = size * 2;
  context.fillStyle = css(colour("black"));
  context.fillRect(edge - size * 2, edge, size - 2 * edge, size - 2 * edge);
  return picture(canvas);
}
