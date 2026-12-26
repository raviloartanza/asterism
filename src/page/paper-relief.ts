/**
 * The raised grain of a paper, as a tile that repeats: what the light from the upper left
 * catches, and what it leaves in shade.
 */
type Random = () => number;

/** Soft clumps of pulp of one size, so many of them, each drawn out `long` times its width. */
export type Clumps = readonly (readonly [radius: number, count: number, height: number, long: number])[];

/**
 * The paper's surface as heights over a tile that repeats: clumps of pulp heaped where they
 * fell, lying every way, which no grid shows through.
 */
function heights(size: number, clumps: Clumps, random: Random) {
  const field = new Float32Array(size * size);
  for (const [radius, count, height, long] of clumps) {
    for (let i = 0; i < count; i++) {
      const [x, y] = [random() * size, random() * size];
      const angle = random() * Math.PI;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const thin = radius * (0.6 + random() * 0.8);
      const reach = thin * long;
      const high = height * (random() - 0.5);
      for (let row = Math.ceil(y - reach); row <= y + reach; row++) {
        const line = ((row + size) % size) * size;
        for (let column = Math.ceil(x - reach); column <= x + reach; column++) {
          const along = (column - x) * cos + (row - y) * sin;
          const across = (row - y) * cos - (column - x) * sin;
          const out = 1 - (along / reach) ** 2 - (across / thin) ** 2;
          if (out > 0) field[line + ((column + size) % size)] += high * out * out;
        }
      }
    }
  }
  return field;
}

/**
 * The grain as a slope at each pixel of its tile: above nothing where the paper rises toward
 * the lower right, so that its face is turned to the light from the upper left, and below
 * nothing where it is turned away.
 */
export function slopes(size: number, clumps: Clumps, gain: number, random: Random) {
  const field = heights(size, clumps, random);
  const slope = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const [above, line, below] = [((y + size - 1) % size) * size, y * size, ((y + 1) % size) * size];
    for (let x = 0; x < size; x++) {
      slope[line + x] = (field[below + ((x + 1) % size)] - field[above + ((x + size - 1) % size)]) * gain;
    }
  }
  return slope;
}

/** The tile of one paper: white where its grain is lit, black where it is shaded, as strong as given. */
export function tile(slope: Float32Array, light: number, shade: number) {
  const size = Math.sqrt(slope.length);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(size, size);
  for (let at = 0; at < slope.length; at++) {
    const lit = slope[at] > 0;
    image.data[at * 4] = image.data[at * 4 + 1] = image.data[at * 4 + 2] = lit ? 255 : 0;
    image.data[at * 4 + 3] = 255 * Math.min(1, Math.abs(slope[at]) * (lit ? light : shade));
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
