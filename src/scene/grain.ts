/**
 * The grain of the goatskin, made in code and the same every time: tiles that repeat without
 * a seam, for the leather's surface and for what varies over it. No imports, so that a worker
 * can run it without holding up the page (grain.worker.ts).
 */

/** A number from 0 to 1 that is the same for the same seed, over and over. */
function chance(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (from: number, to: number, value: number) => {
  const at = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return at * at * (3 - 2 * at);
};

/** Noise from 0 to 1 that changes over `cells` steps of the tile and comes round again. */
function valueNoise(cells: number, seed: number) {
  const next = chance(seed);
  const values = Float32Array.from({ length: cells * cells }, next);
  const at = (x: number, y: number) => values[(((y % cells) + cells) % cells) * cells + (((x % cells) + cells) % cells)];
  /** `u` and `v` in tiles. */
  return (u: number, v: number) => {
    const x = u * cells;
    const y = v * cells;
    const left = Math.floor(x);
    const top = Math.floor(y);
    const across = smooth(0, 1, x - left);
    const down = smooth(0, 1, y - top);
    const upper = at(left, top) + (at(left + 1, top) - at(left, top)) * across;
    const lower = at(left, top + 1) + (at(left + 1, top + 1) - at(left, top + 1)) * across;
    return upper + (lower - upper) * down;
  };
}

/**
 * Cells scattered over the tile, `columns` by `rows`, each a little off its place: at a point,
 * how far the nearest cell's middle is, the next one, and which cell is nearest.
 */
function cells(columns: number, rows: number, seed: number) {
  const next = chance(seed);
  const across = new Float32Array(columns * rows);
  const down = new Float32Array(columns * rows);
  const lift = new Float32Array(columns * rows);
  for (let at = 0; at < columns * rows; at++) {
    across[at] = 0.5 + (next() - 0.5) * 0.86;
    down[at] = 0.5 + (next() - 0.5) * 0.86;
    lift[at] = next();
  }
  const found = { near: 0, far: 0, lift: 0 };
  return (u: number, v: number) => {
    // A point bent out of the tile is the same point as one inside it.
    const x = (u - Math.floor(u)) * columns;
    const y = (v - Math.floor(v)) * rows;
    const column = Math.floor(x);
    const row = Math.floor(y);
    let near = 81;
    let far = 81;
    let nearest = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const i = (row + dy + rows) % rows;
      for (let dx = -1; dx <= 1; dx++) {
        const j = (column + dx + columns) % columns;
        const at = i * columns + j;
        const off = column + dx + across[at] - x;
        const up = row + dy + down[at] - y;
        const distance = off * off + up * up;
        if (distance < near) {
          far = near;
          near = distance;
          nearest = at;
        } else if (distance < far) far = distance;
      }
    }
    found.near = Math.sqrt(near);
    found.far = Math.sqrt(far);
    found.lift = lift[nearest];
    return found;
  };
}

/** How the normal leans for a height that rises by one from a texel to the next. */
const RELIEF = 3.6;

/**
 * `size` by `size` texels of four bytes: the normal's x and y about 128, the height, and the
 * crackle that foil laid on this skin would have. Goatskin's grain is small irregular pebbles
 * with fine creases between them, smaller ones within, and pores.
 */
export function grainTile(size: number): Uint8Array {
  const warpAcross = valueNoise(11, 3);
  const warpDown = valueNoise(11, 4);
  const ripple = valueNoise(37, 5);
  const swell = valueNoise(8, 6);
  const patchy = valueNoise(13, 7);
  const furrows = cells(9, 11, 14);
  const pebbles = cells(34, 40, 11);
  const small = cells(84, 92, 12);
  const crackle = cells(70, 70, 13);
  const height = new Float32Array(size * size);
  const cracks = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      // Nothing on a skin runs straight: the pebbles are pulled this way and that.
      const bend = (ripple(u, v) - 0.5) * 0.008;
      const wu = u + (warpAcross(u, v) - 0.5) * 0.042 + bend;
      const wv = v + (warpDown(u, v) - 0.5) * 0.042 - bend;

      const big = pebbles(wu, wv);
      const dome = smooth(0.02, 0.42, big.far - big.near) * (1 - 0.34 * big.near * big.near) * (0.72 + 0.28 * big.lift);
      const fine = small(wu, wv);
      const bead = smooth(0.0, 0.36, fine.far - fine.near) * (1 - 0.3 * fine.near * fine.near);
      // The skin's own creases run among the pebbles here and there, and some patches stand higher.
      const long = furrows(wu, wv);
      const furrow = (1 - smooth(0.02, 0.1, long.far - long.near)) * smooth(0.45, 0.75, patchy(u, v));
      height[y * size + x] = dome * (0.46 + 0.6 * swell(u, v)) + bead * 0.24 - furrow * 0.22;

      const crack = crackle(wu, wv);
      cracks[y * size + x] = 1 - smooth(0.015, 0.11, crack.far - crack.near);
    }
  }

  // Pores: small pits, most of them where two pebbles meet.
  const next = chance(21);
  const radius = Math.max(0.8, size / 640);
  const reach = Math.ceil(radius * 2);
  for (let left = 2600; left > 0; ) {
    const x = Math.floor(next() * size);
    const y = Math.floor(next() * size);
    if (height[y * size + x] > 0.55 && next() < 0.8) continue;
    left--;
    const depth = 0.16 + 0.3 * next();
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const at = ((y + dy + size) % size) * size + ((x + dx + size) % size);
        height[at] -= depth * Math.exp(-(dx * dx + dy * dy) / (radius * radius));
      }
    }
  }

  let low = Infinity;
  let high = -Infinity;
  for (const value of height) {
    if (value < low) low = value;
    if (value > high) high = value;
  }

  const data = new Uint8Array(size * size * 4);
  // The same slope on the skin, whatever the tile's size in texels.
  const slope = (RELIEF * size) / 1024;
  const at = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * slope;
      // Rows run down the tile; the texture's v runs with them.
      const ny = (at(x, y - 1) - at(x, y + 1)) * slope;
      const length = Math.hypot(nx, ny, 1);
      const here = (y * size + x) * 4;
      data[here] = Math.round(127.5 + (nx / length) * 127.5);
      data[here + 1] = Math.round(127.5 + (ny / length) * 127.5);
      data[here + 2] = Math.round(((height[y * size + x] - low) / (high - low)) * 255);
      data[here + 3] = Math.round(cracks[y * size + x] * 255);
    }
  }
  return data;
}

/** Slow and quick noises for what varies over a skin and a foil: tone, wear, and fleck. */
export function mottleTile(size: number): Uint8Array {
  const layers = [
    [valueNoise(5, 31), valueNoise(11, 32), valueNoise(23, 33)],
    [valueNoise(7, 34), valueNoise(17, 35), valueNoise(37, 36)],
    [valueNoise(19, 37), valueNoise(41, 38), valueNoise(63, 39)],
  ];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const here = (y * size + x) * 4;
      for (const [channel, [slow, middle, quick]] of layers.entries()) {
        const u = x / size;
        const v = y / size;
        data[here + channel] = Math.round(255 * (slow(u, v) * 0.56 + middle(u, v) * 0.3 + quick(u, v) * 0.14));
      }
      data[here + 3] = 255;
    }
  }
  return data;
}
