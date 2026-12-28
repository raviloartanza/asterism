// The light that seeps from between the pages while an opening is waited for (DESIGN.md,
// Motion: waiting is hidden before it is shown): drawn from the night's picture of the closed
// book itself, so that it has the book's own shape. The gilt of the page edges and the brass of
// the clasp are what give light; round them it spills, warm, onto the leather.

/** Where the front board ends and the clasp lies, as shares of the picture (cover-lab). */
export type Geometry = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  clasp: { left: number; top: number; bottom: number };
};

type Raw = { raw: { width: number; height: number; channels: 1 | 4 } };
type Image = {
  raw(): { toBuffer(options: { resolveWithObject: true }): Promise<{ data: Buffer; info: { width: number; height: number; channels: number } }> };
  ensureAlpha(): Image;
  blur(sigma: number): Image;
  extractChannel(channel: number): Image;
  avif(options: { quality: number; effort: number }): { toBuffer(): Promise<Buffer> };
};
export type Sharp = (input: Buffer, options?: Raw) => Image;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const soft = (value: number) => clamp(value) ** 2 * (3 - 2 * clamp(value));
/** A few long, uneven swells along an edge: pages never lie evenly open to the light. */
const uneven = (at: number) => 0.68 + 0.22 * Math.sin(at * 13 + 1.3) + 0.1 * Math.sin(at * 41);
/** From one part of the leaves to the next: what is thrown out reaches further here than there. */
const thrownBy = (at: number) => 0.72 + 0.18 * Math.sin(at * 0.067 + 2) + 0.1 * Math.sin(at * 0.19) * Math.sin(at * 0.031);

/**
 * The light, from the picture `shot` of the book, as two AVIFs of the same size: what the
 * leaves give, and what the brass of the clasp catches, which leaves first as the book opens.
 */
export async function seep(sharp: Sharp, shot: Buffer, geometry: Geometry) {
  const { data, info } = await sharp(shot).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const right = geometry.right * width;
  const bottom = geometry.bottom * height;
  const left = geometry.left * width;
  const top = geometry.top * height;
  // Where the gilt and the brass lie, and how much each pixel of them gives.
  const given = Buffer.alloc(width * height);
  const brass = Buffer.alloc(width * height);
  // What of it is thrown out of the book, away from the edge it came from.
  const thrown = Buffer.alloc(width * height);
  const unit = width / 720;
  const reach = Math.round(34 * unit);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const [r, g, b, a] = [data[at], data[at + 1], data[at + 2], data[at + 3]];
      if (a < 200 || r < 90 || r - b < 34 || g - b < 14) continue;
      // The brass on the board, and its tongue past the leaves: those beside it shine on.
      const clasp =
        x > geometry.clasp.left * width &&
        (x < right - width * 0.012 || x > right + width * 0.016) &&
        y > geometry.clasp.top * height &&
        y < geometry.clasp.bottom * height;
      const fore = x >= right - width * 0.012;
      const foot = y > bottom - height * 0.008;
      if (!clasp && !fore && !foot) continue;
      // The lit lines of the leaves give the most: light comes from between them. The foot lies
      // out of the lamp, so its lines are told apart lower down.
      const leaf = 0.14 + 0.86 * clamp((r - (foot && !fore ? 95 : 130)) / (foot && !fore ? 80 : 110)) ** 2;
      // Bound at the spine and tight at the head, the leaves let out less there. The brass only
      // catches it.
      const along = clasp
        ? 0.45
        : foot
          ? (0.18 + 0.82 * soft(((x - left) / (right - left)) * 1.5)) * uneven((x - left) / (right - left))
          : (0.18 + 0.82 * soft(((y - top) / (bottom - top)) * 1.6)) * uneven((y - top) / (bottom - top) + 0.4);
      const much = clamp(leaf * along);
      (clasp ? brass : given)[y * width + x] = Math.round(255 * much);
      if (clasp) continue;
      const [dx, dy] = foot ? [0, 1] : [1, 0];
      for (let far = 1; far <= reach; far++) {
        const [tx, ty] = [x + dx * far, y + dy * far];
        if (tx >= width || ty >= height) break;
        const at = ty * width + tx;
        const value = Math.round(255 * much * (1 - far / reach) ** 2 * clamp(thrownBy((foot ? x : y) / unit)));
        if (value > thrown[at]) thrown[at] = value;
      }
    }
  }
  const one = { raw: { width, height, channels: 1 as const } };
  const spread = async (from: Buffer, sigma: number) => {
    const made = await sharp(from, one).blur(sigma * unit).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
    return made.data;
  };
  /** Light added to light: nearly white at its source, and deeper the further it has spilled. */
  const picture = async (source: Buffer, far: Buffer | null) => {
    const light = [
      { from: await spread(source, 0.6), gain: 0.74, colour: [1, 0.84, 0.54] },
      { from: await spread(source, 4), gain: 1.9, colour: [1, 0.62, 0.25] },
      { from: await spread(source, 22), gain: 6, colour: [1, 0.46, 0.14] },
      ...(far ? [{ from: await spread(far, 5), gain: 1.1, colour: [1, 0.6, 0.22] }] : []),
    ];
    const out = Buffer.alloc(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (const { from, gain, colour } of light) {
        const much = (from[i] / 255) * gain;
        r += much * colour[0];
        g += much * colour[1];
        b += much * colour[2];
      }
      const alpha = Math.min(1, Math.max(r, g, b));
      if (alpha < 1 / 255) continue;
      out.set([clamp(r / alpha) * 255, clamp(g / alpha) * 255, clamp(b / alpha) * 255, alpha * 255], i * 4);
    }
    return sharp(out, { raw: { width, height, channels: 4 } }).avif({ quality: 55, effort: 6 }).toBuffer();
  };
  return { leaves: await picture(given, thrown), clasp: await picture(brass, null) };
}
