/**
 * What every model's geometry is made with: shapes cut by hand, pictures painted in code,
 * and the soft shade a thing leaves. Nothing here needs the page, so that the room can make
 * a book in its worker as the book's own scene makes it.
 */
import {
  CanvasTexture,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Curve,
  type Material,
  type Object3D,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MARBLE, marbling, paintMarbling } from "@/book/marble";

/** A colour token, in linear light. */
export type Colour = (name: string) => Color;

export const css = (colour: Color) => `#${colour.getHexString(SRGBColorSpace)}`;

export function seeded(seed: number) {
  let state = seed;
  return () => ((state = Math.imul(state ^ (state >>> 13), 1540483477) + seed) >>> 0) / 4294967296;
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
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const flat = fromY === toY;
      const off = step === steps || straight ? 0 : stray();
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
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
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
 * A sheet of card in one colour: broad soft unevenness, and fibres of other colours lying in
 * it. It tiles without a seam.
 */
export function sheetPicture(colour: Colour, base: string, seed: number) {
  const size = 512;
  const { canvas, context } = canvasOf(size, size);
  context.fillStyle = css(colour(base));
  context.fillRect(0, 0, size, size);
  const random = seeded(seed);
  const strokes = (count: number, paint: string, alpha: number, width: number, length: number) => {
    context.strokeStyle = css(colour(paint));
    context.globalAlpha = alpha;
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
  strokes(700, "white", 0.22, 1.2, 9);
  strokes(50, "kraft", 0.34, 1.3, 7);
  strokes(16, "sky", 0.34, 1.3, 6);
  strokes(12, "chili", 0.3, 1.3, 6);
  const texture = picture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Kraft card: unbleached pulp, clouded darker and paler, long dark fibres of bark with pale
 * ones over them, and specks. It tiles without a seam.
 */
export function kraftPicture(colour: Colour, seed: number) {
  const size = 512;
  const { canvas, context } = canvasOf(size, size);
  const base = colour("day-kraft");
  const paint = (share: number) => css(base.clone().multiplyScalar(share));
  context.fillStyle = paint(1);
  context.fillRect(0, 0, size, size);
  const random = seeded(seed);
  // Clouds, drawn at the far sides too, so that the tile has no seam.
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [random() * size, random() * size, 18 + random() * 70];
    const tone = paint(i % 2 ? 0.82 : 1.2);
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cloud = context.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        cloud.addColorStop(0, `${tone}30`);
        cloud.addColorStop(1, `${tone}00`);
        context.fillStyle = cloud;
        context.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
      }
    }
  }
  const strokes = (count: number, tone: string, alpha: number, width: number, length: number) => {
    context.strokeStyle = tone;
    context.globalAlpha = alpha;
    context.lineWidth = width;
    context.lineCap = "round";
    context.beginPath();
    for (let i = 0; i < count; i++) {
      const [x, y, angle] = [random() * size, random() * size, random() * Math.PI * 2];
      const long = length * (0.3 + random() * 1.4);
      const [dx, dy] = [Math.cos(angle) * long, Math.sin(angle) * long];
      const bend = (random() - 0.5) * 0.7;
      for (const ox of [0, -size]) {
        for (const oy of [0, -size]) {
          context.moveTo(x + ox, y + oy);
          context.quadraticCurveTo(x + ox + dx / 2 - dy * bend, y + oy + dy / 2 + dx * bend, x + ox + dx, y + oy + dy);
        }
      }
    }
    context.stroke();
  };
  strokes(520, paint(0.55), 0.75, 1.3, 11);
  strokes(380, paint(1.55), 0.6, 1.5, 13);
  strokes(90, css(colour("black")), 0.3, 1, 9);
  strokes(1100, paint(0.4), 0.55, 2.2, 0.5);
  context.globalAlpha = 1;
  const texture = picture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/**
 * How the light lies on a card cover folded softly at its hinge, seen as
 * `coverShadePicture` sees one: the soft fold by the spine, edges gently rolled, and the
 * shade a pasted slip leaves.
 */
export function foldShadePicture(label: { x: number; y: number; width: number; height: number }) {
  const [width, height] = [256, 368];
  const { canvas, context } = canvasOf(width, height);
  context.fillStyle = "rgb(128 128 128)";
  context.fillRect(0, 0, width, height);
  const fill = (x0: number, y0: number, x1: number, y1: number, stops: [number, number, number][]) => {
    const shade = context.createLinearGradient(x0, y0, x1, y1);
    for (const [at, grey, alpha] of stops) shade.addColorStop(at, `rgb(${grey} ${grey} ${grey} / ${alpha})`);
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
  };
  fill(0, 0, width, height, [
    [0, 255, 0.12],
    [0.5, 255, 0],
    [0.55, 0, 0],
    [1, 0, 0.14],
  ]);
  fill(0, 0, 0, height, [
    [0, 255, 0.24],
    [0.02, 255, 0],
    [0.97, 0, 0],
    [1, 0, 0.24],
  ]);
  fill(0, 0, width, 0, [
    [0, 0, 0],
    [0.95, 0, 0],
    [1, 0, 0.2],
  ]);
  // Card folded without a board bends round: a broad, shallow dip, lit on its far side.
  fill(0, 0, width, 0, [
    [0, 255, 0.1],
    [0.1, 255, 0],
    [0.16, 0, 0.12],
    [0.19, 0, 0.2],
    [0.23, 0, 0.04],
    [0.265, 255, 0.11],
    [0.33, 255, 0],
  ]);
  context.save();
  context.shadowColor = "rgb(0 0 0 / 0.5)";
  context.shadowBlur = 6;
  context.shadowOffsetX = 2;
  context.shadowOffsetY = 3;
  context.fillStyle = "rgb(112 112 112)";
  context.fillRect(label.x * width + 1, label.y * height + 1, label.width * width - 2, label.height * height - 2);
  context.restore();
  return new CanvasTexture(canvas);
}

/**
 * How the light lies on a cover bound in cloth, seen from outside with its spine to the left
 * and its head up: the groove of the hinge, the boards' edges turned away or toward the
 * window, corners rubbed pale. It multiplies the cloth, so it holds by day and by night:
 * mid grey leaves it as it is, paler lifts it, darker shades it.
 */
export function coverShadePicture(label: { x: number; y: number; width: number; height: number; round?: boolean }) {
  const [width, height] = [256, 368];
  const { canvas, context } = canvasOf(width, height);
  context.fillStyle = "rgb(128 128 128)";
  context.fillRect(0, 0, width, height);
  const fill = (x0: number, y0: number, x1: number, y1: number, stops: [number, number, number][]) => {
    const shade = context.createLinearGradient(x0, y0, x1, y1);
    for (const [at, grey, alpha] of stops) shade.addColorStop(at, `rgb(${grey} ${grey} ${grey} / ${alpha})`);
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
  };
  // The key light comes from the window, up and to the left: the board bows a little to it.
  fill(0, 0, width, height, [
    [0, 255, 0.14],
    [0.45, 255, 0],
    [0.55, 0, 0],
    [1, 0, 0.2],
  ]);
  // Each edge rolls over: toward the light it catches it, away from it it darkens.
  fill(0, 0, 0, height, [
    [0, 255, 0.34],
    [0.018, 255, 0],
    [0.95, 0, 0],
    [1, 0, 0.34],
  ]);
  fill(0, 0, width, 0, [
    [0, 0, 0],
    [0.945, 0, 0],
    [1, 0, 0.3],
  ]);
  // The groove the front board swings on: a channel pressed into the cloth, its far lip lit.
  fill(0, 0, width, 0, [
    [0, 255, 0.1],
    [0.045, 255, 0],
    [0.06, 0, 0.3],
    [0.078, 0, 0.42],
    [0.09, 0, 0],
    [0.098, 255, 0.24],
    [0.125, 255, 0],
  ]);
  // The sewn patch presses into the cloth, and its lower edge leaves a shade on it.
  context.save();
  context.shadowColor = "rgb(0 0 0 / 0.55)";
  context.shadowBlur = 7;
  context.shadowOffsetX = 2;
  context.shadowOffsetY = 3;
  context.fillStyle = "rgb(104 104 104)";
  const [x, y, w, h] = [label.x * width + 1, label.y * height + 1, label.width * width - 2, label.height * height - 2];
  context.beginPath();
  if (label.round) context.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else context.rect(x, y, w, h);
  context.fill();
  context.restore();
  // Corners, handled most, are rubbed pale.
  for (const [x, y] of [
    [width, 0],
    [width, height],
  ]) {
    const rubbed = context.createRadialGradient(x, y, 0, x, y, 20);
    rubbed.addColorStop(0, "rgb(255 255 255 / 0.42)");
    rubbed.addColorStop(1, "rgb(255 255 255 / 0)");
    context.fillStyle = rubbed;
    context.fillRect(0, 0, width, height);
  }
  return new CanvasTexture(canvas);
}

/**
 * The two plies of a thread twisted along `path`: each ply's way, `twist` turns to a unit of
 * length, the two half a turn apart.
 */
export function plied(path: Curve<Vector3>, thickness: number, twist: number) {
  const length = path.getLength();
  const steps = Math.max(8, Math.ceil(length * twist * 8));
  const [tangent, side, up] = [new Vector3(), new Vector3(), new Vector3()];
  return [0, Math.PI].map((phase) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      path.getTangentAt(t, tangent);
      // Any way across it will do, so long as it turns with it and does not jump.
      side.crossVectors(tangent, Math.abs(tangent.z) < 0.9 ? Z : X).normalize();
      up.crossVectors(tangent, side);
      const angle = phase + t * length * twist * Math.PI * 2;
      return path
        .getPointAt(t)
        .addScaledVector(side, Math.cos(angle) * thickness)
        .addScaledVector(up, Math.sin(angle) * thickness);
    }),
  );
}
const [X, Z] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)];

/**
 * The cut side of a board left bare: the layers it was pressed from, none as dark as the
 * next, with the knife's nicks across them.
 */
export function rawPicture(colour: Colour) {
  const [width, height] = [128, 64];
  const { canvas, context } = canvasOf(width, height);
  const board = colour("black").clone().lerp(colour("day-kraft"), 0.72);
  const random = seeded(167);
  for (let y = 0; y < height; ) {
    const layer = 4 + Math.floor(random() * 9);
    context.fillStyle = css(board.clone().multiplyScalar(0.55 + random() * 0.9));
    context.fillRect(0, y, width, layer);
    y += layer;
  }
  context.fillStyle = css(colour("black"));
  context.globalAlpha = 0.35;
  for (let i = 0; i < 90; i++) context.fillRect(random() * width, random() * height, 1 + random(), 3 + random() * 9);
  context.globalAlpha = 1;
  const texture = picture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/**
 * The face of a black board, once across it from the spine to the fore edge: the grain of the
 * pressed pulp, scuffs, and the grey it shows where its corners and edges have been knocked.
 */
export function boardPicture(colour: Colour) {
  const [width, height] = [512, 704];
  const { canvas, context } = canvasOf(width, height);
  const base = colour("black").clone().lerp(colour("white"), 0.03);
  const worn = colour("black").clone().lerp(colour("day-kraft"), 0.55);
  context.fillStyle = css(base);
  context.fillRect(0, 0, width, height);
  const random = seeded(173);
  for (const [count, tone, alpha, size] of [
    [2600, colour("white"), 0.07, 2.2],
    [2200, colour("black"), 0.5, 2.6],
    [260, worn, 0.45, 2],
  ] as const) {
    context.fillStyle = css(tone);
    context.globalAlpha = alpha;
    for (let i = 0; i < count; i++) context.fillRect(random() * width, random() * height, random() * size + 0.6, random() * size + 0.6);
  }
  // Where hands and shelves have rubbed the surface: broad, faint greyness with no edge to it.
  for (const [x, y, across] of [
    [0.94, 0.7, 150],
    [0.66, 0.95, 190],
    [0.9, 0.16, 100],
  ]) {
    const rubbed = context.createRadialGradient(x * width, y * height, 0, x * width, y * height, across);
    rubbed.addColorStop(0, css(colour("white")));
    rubbed.addColorStop(1, "transparent");
    context.fillStyle = rubbed;
    context.globalAlpha = 0.035;
    context.fillRect(x * width - across, y * height - across, 2 * across, 2 * across);
  }
  // Scratches: pale strokes, most of them near the fore edge and the foot, a few of them long.
  context.strokeStyle = css(colour("white"));
  context.lineCap = "round";
  for (let i = 0; i < 60; i++) {
    const [x, y] = [width * (1 - random() ** 2), height * (1 - random() ** 1.6)];
    const angle = -0.5 + random() * 0.4;
    const deep = i % 15 === 0;
    const long = deep ? 70 + random() * 90 : 6 + random() * 34;
    context.globalAlpha = deep ? 0.16 : 0.05 + random() * 0.09;
    context.lineWidth = 0.8 + random() * 1.4;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    context.stroke();
  }
  // Rubbed through at the two corners that are knocked, and along the edges between them: fine
  // specks, close together, so that it reads as wear and not as a pattern.
  context.fillStyle = css(worn);
  for (const [x, y] of [
    [width, 0],
    [width, height],
  ]) {
    for (let i = 0; i < 520; i++) {
      const [far, turn] = [random() ** 2 * 30, random() * Math.PI * 2];
      context.globalAlpha = Math.max(0, 0.6 - far / 56);
      context.fillRect(x + Math.cos(turn) * far, y + Math.sin(turn) * far, 1 + random() * 2, 1 + random() * 2);
    }
  }
  for (let i = 0; i < 2600; i++) {
    const along = random();
    const inward = random() ** 3 * 6;
    const [x, y] = i % 3 === 0 ? [width - inward - 1, along * height] : [along * width, i % 3 === 1 ? inward : height - inward - 1];
    context.globalAlpha = 0.04 + random() * 0.24;
    context.fillRect(x, y, 1 + random() * 2.5, 1 + random());
  }
  context.globalAlpha = 1;
  const texture = picture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** The Marbled book's paper (@/book/marble), in the tokens' sky, white, and black. */
export function marblePicture(colour: Colour) {
  const { canvas, context } = canvasOf(MARBLE.width, MARBLE.height);
  paintMarbling(context, marbling(MARBLE.seed), (name) => css(colour(name)));
  const texture = picture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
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

/**
 * The fore edge of a block: leaf on leaf, none as white as the next, with here and there a
 * dark between two that lie a little apart. Read upward through the block.
 */
export function leafPicture(paper: Color) {
  const [width, height] = [2, 512];
  const data = new Uint8Array(width * height * 4);
  const tone = paper.clone().convertLinearToSRGB();
  const random = seeded(83);
  // About sixty leaves, each a few texels thick.
  for (let y = 0, left = 0, light = 1; y < height; y++, left--) {
    if (left <= 0) {
      left = 4 + Math.floor(random() * 9);
      light = 0.9 + random() * 0.12;
    }
    const gap = left === 1 && random() < 0.8 ? 0.7 : 1;
    for (let x = 0; x < width; x++) {
      data.set([tone.r, tone.g, tone.b].map((channel) => Math.min(255, channel * 255 * light * gap)), (y * width + x) * 4);
      data[(y * width + x) * 4 + 3] = 255;
    }
  }
  const texture = new DataTexture(data, width, height);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Takes the corners of each face the other way round. */
export function reverse(geometry: BufferGeometry) {
  for (const { array, itemSize, count } of Object.values(geometry.attributes)) {
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < itemSize; k++) {
        const [b, c] = [(i + 1) * itemSize + k, (i + 2) * itemSize + k];
        [array[b], array[c]] = [array[c], array[b]];
      }
    }
  }
}

/**
 * Makes a part's meshes into one for each material, each piece placed as it stood, so that
 * they are drawn at once. The geometries made are the caller's to dispose of, as the
 * sources' are.
 */
export function gather(part: Object3D) {
  const pieces = new Map<Material, { geometries: BufferGeometry[]; casts: boolean; receives: boolean }>();
  for (const child of [...part.children]) {
    if (!(child instanceof Mesh)) continue;
    child.updateMatrix();
    const geometry: BufferGeometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(child.matrix);
    // A mirrored piece is inside out.
    if (child.matrix.determinant() < 0) reverse(geometry);
    const material = child.material as Material;
    const piece = pieces.get(material) ?? { geometries: [], casts: false, receives: false };
    piece.geometries.push(geometry);
    piece.casts ||= child.castShadow;
    piece.receives ||= child.receiveShadow;
    pieces.set(material, piece);
    child.removeFromParent();
  }
  const meshes: Mesh[] = [];
  const geometries: BufferGeometry[] = [];
  for (const [material, piece] of pieces) {
    const merged = mergeGeometries(piece.geometries);
    piece.geometries.forEach((geometry) => geometry.dispose());
    const mesh = new Mesh(merged, material);
    mesh.castShadow = piece.casts;
    mesh.receiveShadow = piece.receives;
    part.add(mesh);
    meshes.push(mesh);
    geometries.push(merged);
  }
  return { meshes, geometries };
}
