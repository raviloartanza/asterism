/**
 * Textures made in code (workspace TOOLKIT.md, Realistic shaders): the fibre of card, the
 * weave of linen. Each tiles without a seam.
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace } from "three/webgpu";

function seeded(seed: number) {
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

function texture(data: Uint8Array<ArrayBuffer>, size: number, colour: boolean) {
  const made = new DataTexture(data, size, size);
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
function normalsOf(height: Float32Array, size: number, strength: number) {
  const data = new Uint8Array(size * size * 4);
  // Written out, with nothing made for a texel: there are a million of them in the cloth.
  for (let y = 0, k = 0; y < size; y++) {
    const row = y * size;
    const up = ((y + size - 1) % size) * size;
    const down = ((y + 1) % size) * size;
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
  return texture(data, size, false);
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
 * Linen: warp and weft passing over and under, each thread a little thicker or thinner and
 * paler or darker than the next, with slubs where the yarn swells and the odd undyed hair.
 * Gives the cloth's own light and shade in one colour, and its normals.
 */
export function linen(colour: [number, number, number], size = 768, threads = 168) {
  const random = seeded(29);
  // A few threads are plainly fatter than their neighbours, as hand-spun yarn is.
  const thickness = () =>
    Array.from({ length: threads }, () => (random() < 0.07 ? 1.35 + random() * 0.35 : 0.6 + random() * 0.6));
  const tints = () => Array.from({ length: threads }, () => (random() - 0.5) ** 3 * 0.8);
  const warp = thickness();
  const weft = thickness();
  const tintWarp = tints();
  const tintWeft = tints();
  const cell = size / threads;

  const height = new Float32Array(size * size);
  const lift = new Float32Array(size * size);
  // Slubs: short swellings that lie along one thread; some catch an undyed hair.
  for (let i = 0; i < 260; i++) {
    const upright = random() < 0.5;
    const thread = Math.floor(random() * threads) * cell + cell / 2;
    const from = random() * size;
    const long = cell * (3 + random() * 9);
    const pale = random() < 0.25 ? 0.22 : random() * 0.09 - 0.03;
    for (let step = 0; step < long; step++) {
      const taper = Math.sin((Math.PI * step) / long);
      for (let side = -2; side <= 2; side++) {
        const along = Math.floor(from + step) % size;
        const across = (Math.floor(thread + side) + size) % size;
        const at = upright ? along * size + across : across * size + along;
        const weight = taper * (1 - Math.abs(side) / 3);
        height[at] += weight * 0.45;
        lift[at] += weight * pale;
      }
    }
  }

  const fade = noise(size, 7, random);
  const tooth = noise(size, 256, random);
  // A thread's own shade comes and goes along it: one that kept it from edge to edge would
  // draw a stripe, and the stripes of one tile after another a check.
  const runs = noise(size, 11, random);
  const data = new Uint8Array(size * size * 4);
  // A thread is round across, and dips where it goes under its neighbour.
  const STEPS = 256;
  const across_ = Float32Array.from({ length: STEPS }, (_, k) => Math.sin((Math.PI * (k + 0.5)) / STEPS) ** 0.6);
  const along_ = Float32Array.from({ length: STEPS }, (_, k) => 0.65 + 0.35 * Math.sin((Math.PI * (k + 0.5)) / STEPS));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = y * size + x;
      const i = Math.floor(x / cell);
      const j = Math.floor(y / cell);
      const over = (i + j) % 2 === 0;
      const across = over ? (x / cell) % 1 : (y / cell) % 1;
      const along = over ? (y / cell) % 1 : (x / cell) % 1;
      const fat = over ? warp[i] : weft[j];
      const round = across_[(across * STEPS) | 0] * along_[(along * STEPS) | 0];
      height[at] += round * fat + tooth(x, y) * 0.35;
      const light =
        0.84 +
        round * 0.2 +
        (over ? tintWarp[i] : tintWeft[j]) * Math.max(0, runs(x, y) * 2.6 - 0.8) +
        (tooth(x, y) - 0.5) * 0.16 +
        (fade(x, y) - 0.5) * 0.07 +
        lift[at];
      const k = at * 4;
      data[k] = Math.min(255, colour[0] * light);
      data[k + 1] = Math.min(255, colour[1] * light);
      data[k + 2] = Math.min(255, colour[2] * light);
      data[k + 3] = 255;
    }
  }
  return { map: texture(data, size, true), normals: normalsOf(height, size, 1.5) };
}
