/**
 * Textures made in code (workspace TOOLKIT.md, Realistic shaders): the fibre of card and the
 * weave of linen, which tile without a seam, and the hide and the flannel, which are each
 * painted over a whole board.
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

type Paint = [number, number, number];

const step = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** A number from 0 to 1 for a point of a grid, the same every time. */
function chance(i: number, j: number, seed: number) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth unevenness, one cell to each unit of `x` and `y`. */
function uneven(x: number, y: number, seed: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [step(0, 1, x - i), step(0, 1, y - j)];
  return (
    chance(i, j, seed) * (1 - a) * (1 - b) +
    chance(i + 1, j, seed) * a * (1 - b) +
    chance(i, j + 1, seed) * (1 - a) * b +
    chance(i + 1, j + 1, seed) * a * b
  );
}

/**
 * The pebbles of a hide: how far a point is from the crease between the two seeds nearest it,
 * 0 in the crease; a seed lies somewhere in each cell of the grid.
 */
function pebble(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let near = 9;
  let next = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const px = i + dx + chance(i + dx, j + dy, 3) - x;
      const py = j + dy + chance(i + dx, j + dy, 5) - y;
      const far = px * px + py * py;
      if (far < near) [near, next] = [far, near];
      else if (far < next) next = far;
    }
  }
  return Math.sqrt(next) - Math.sqrt(near);
}

/**
 * A picture painted over a whole board, from the spine to the fore edge and from foot to
 * head, in book space: `paint` tells the colour and the height of each point.
 */
function overBoard(
  width: number,
  height: number,
  reach: number,
  top: number,
  strength: number,
  paint: (x: number, y: number, out: Float64Array) => void,
) {
  const data = new Uint8Array(width * height * 4);
  const rise = new Float32Array(width * height);
  const out = new Float64Array(4);
  for (let j = 0; j < height; j++) {
    const y = ((j + 0.5) / height) * 2 * top - top;
    for (let i = 0; i < width; i++) {
      paint(((i + 0.5) / width) * reach, y, out);
      const at = j * width + i;
      data.set([Math.min(255, out[0]), Math.min(255, out[1]), Math.min(255, out[2]), 255], at * 4);
      rise[at] = out[3];
    }
  }
  return { map: texture(data, width, true, height), normals: normalsOf(rise, width, strength, height) };
}

/**
 * Leather: its grain finer on the flat and coarser at the fold, worn `pale` where a hand
 * holds it and at its corners, and a line pressed round inside its edges.
 */
export function hide(colour: Paint, pale: Paint, reach: number, top: number, width = 384, height = 512) {
  // Where a hand holds it, at its corners, and at the caps of its spine: each a middle, how
  // far it spreads, and how worn it is.
  const worn = [
    [reach - 0.04, -0.12, 0.36, 0.78],
    [reach, top, 0.13, 0.7],
    [reach, -top, 0.13, 0.7],
    [0, top, 0.12, 0.6],
    [0, -top, 0.12, 0.6],
  ];
  return overBoard(width, height, reach, top, 1.5, (x, y, out) => {
    // Supple and unstiffened, the hide lies in slow swells that catch the light unevenly.
    const swell = uneven(x / 0.3, y / 0.34, 41) * 9;
    const fold = 1 - step(0.09, 0.32, x);
    // No two pebbles alike: the grid they are grown on is bent a little.
    const bent = x + (uneven(x / 0.035, y / 0.035, 23) - 0.5) * 0.014;
    const askew = y + (uneven(x / 0.035, y / 0.035, 29) - 0.5) * 0.014;
    let grain = step(0, 0.42, pebble(bent / 0.0105, askew / 0.0105));
    // At the fold the grain is drawn out into creases that run along the spine.
    if (fold > 0) grain = grain * (1 - fold) + step(0, 0.5, pebble(bent / 0.019, askew / 0.046)) * fold;
    let wear = 0;
    for (const [wx, wy, spread, much] of worn) wear += much * (1 - step(0, spread, Math.hypot(x - wx, y - wy)));
    // The very edges are rubbed too, and never evenly.
    const edge = Math.min(reach - x, top - Math.abs(y));
    wear += 0.4 * (1 - step(0, 0.022, edge));
    wear = Math.min(1, wear * (0.4 + 0.9 * uneven(x / 0.06, y / 0.06, 7) + 0.3 * uneven(x / 0.017, y / 0.017, 31)));
    // The dye lies unevenly, as on a whole skin.
    const clouds = uneven(x / 0.24, y / 0.24, 11) - 0.5 + (uneven(x / 0.07, y / 0.07, 37) - 0.5) * 0.45;
    let light = 0.91 + 0.13 * grain + clouds * 0.24 + (chance(Math.round(x * 900), Math.round(y * 900), 2) - 0.5) * 0.06;
    let rise = grain * 0.6 + swell;
    // The pressed line, run round with a warm tool, and the lip it raises.
    const inset = Math.min(edge, x - 0.07);
    const groove = 1 - step(0.0025, 0.006, Math.abs(inset - 0.046));
    const lip = 1 - step(0.002, 0.005, Math.abs(inset - 0.056));
    light = light * (1 - groove * 0.42) + lip * 0.12;
    rise += lip * 0.7 - groove * 1.6;
    // Worn grain is rubbed flat on its crowns first, where it turns pale.
    const rubbed = wear * (0.62 + 0.38 * grain);
    for (let c = 0; c < 3; c++) out[c] = colour[c] * light * (1 - rubbed) + pale[c] * (0.9 + 0.2 * grain) * rubbed;
    out[3] = rise * (1 - wear * 0.35);
  });
}

/**
 * Flannel: a soft twill woven in a quiet herringbone, its nap standing and catching the light
 * `pale` round its edges.
 */
export function flannel(colour: Paint, pale: Paint, reach: number, top: number, width = 384, height = 512) {
  const RIB = 0.105;
  return overBoard(width, height, reach, top, 1, (x, y, out) => {
    const rib = Math.floor(x / RIB);
    const lean = rib % 2 === 0 ? 1 : -1;
    const twill = Math.sin(((y + lean * (x - rib * RIB) * 1.2) / 0.019) * Math.PI * 2);
    // Where the ribs turn, a thread's breadth of shade.
    const turn = 1 - step(0, 0.007, Math.abs(x / RIB - Math.round(x / RIB)) * RIB);
    const nap = uneven(x / 0.0065, y / 0.0065, 13) - 0.5;
    const matted = uneven(x / 0.05, y / 0.05, 17) - 0.5;
    const edge = Math.min(reach - x, top - Math.abs(y));
    const rim = (1 - step(0, 0.085, edge)) * (0.75 + 0.5 * uneven(x / 0.012, y / 0.012, 19));
    // Padded: the thread round the edge pulls the cloth down, and the wadding stands up inside it.
    const sewn = 1 - step(0, 0.03, Math.abs(edge - 0.05));
    const padded = step(0.04, 0.17, Math.min(edge, x - 0.06));
    // The two ways of the weave catch the light unlike each other.
    const light =
      0.97 + twill * 0.07 + lean * 0.014 - turn * 0.06 + nap * 0.2 + matted * 0.09 - sewn * 0.09 - (1 - step(0.02, 0.09, x)) * 0.1;
    const lit = Math.min(1, rim * 0.6);
    for (let c = 0; c < 3; c++) out[c] = colour[c] * light * (1 - lit) + pale[c] * (1 + nap * 0.3) * lit;
    out[3] = twill * 0.3 + nap * 0.9 + matted * 0.4 + padded * 4.5 - sewn * 1.4;
  });
}
