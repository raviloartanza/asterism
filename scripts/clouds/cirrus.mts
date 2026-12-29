// The high cirrus's picture (DESIGN.md, Effects: High cirrus): feathers of ice cloud, far above
// the great clouds. Unrolled as a ring's picture is, the angle round the pole along it and the
// logarithm of the distance down it, so that up is toward the eye, and closing on itself both
// ways. Each feather is a bundle of combed strands that wind inward with the stream and hook
// toward the eye at their leading end; some are dense and some hardly there. Its three numbers
// to a pixel are all how much of a strand lies there.
import { chance, clamp, noise, smooth, wrap } from "./noise.mts";
import type { Sheet } from "./sheet.mts";

/** Each pixel of the picture is painted as so many a side. */
const SS = 2;
/** The feathers stand on a grid of their own, one to a place, jittered. */
const COLUMNS = 8;
const ROWS = 5;

export function cirrus(width: number, height: number, seed: number): Sheet {
  const W = width * SS;
  const H = height * SS;
  const next = chance(seed);
  const cover = new Float32Array(W * H);
  // The strands of one feather, the strongest of them at each place, before it is laid on.
  const feather = new Float32Array(W * H);
  const touched: number[] = [];
  /** A strand's width grows with the picture's. */
  const unit = W / 2048;

  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const cx = ((column + 0.5 * (row % 2) + (next() - 0.5) * 0.8) / COLUMNS) * W;
      const cy = ((row + 0.5 + (next() - 0.5) * 0.9) / ROWS) * H;
      const long = (0.09 + 0.11 * next()) * W;
      const broad = long * (0.1 + 0.12 * next());
      const slope = -0.08 - 0.32 * next();
      const bow = (next() - 0.5) * long * 0.12;
      const hook = long * (0.06 + 0.2 * next() ** 1.3);
      const strong = 0.28 + 0.82 * next() ** 1.4;
      const strands = 16 + Math.floor(next() * 28);
      const own = Math.floor(next() * 1e6);
      for (let strand = 0; strand < strands; strand++) {
        const off = (next() + next() - 1) * broad * 1.6;
        const from = next() * 0.4;
        const to = 0.6 + next() * 0.4;
        const thick = unit * (1.4 + 6 * next() ** 2);
        const bright = strong * (0.55 + 0.55 * next());
        const count = Math.ceil((long * (to - from)) / Math.max(1, thick * 0.6));
        for (let q = 0; q <= count; q++) {
          const along = q / count;
          const s = from + (to - from) * along;
          // It draws in toward its ends, and at its leading end curls toward the eye.
          const curled = smooth(0.62, 1, s);
          const px = cx + (s - 0.5) * long - hook * 0.55 * smooth(0.82, 1, s) ** 2;
          const py = cy + slope * (s - 0.5) * long + bow * (1 - 4 * (s - 0.5) ** 2) + off * (1 - 0.6 * s) - hook * curled * curled;
          const taper = Math.sin(Math.PI * clamp(0.04 + 0.92 * along)) ** 0.7;
          // Ice falls in streaks: brighter and thinner along the way.
          const comb = 0.86 + 0.32 * noise(px / (110 * unit), strand * 3.1, own);
          const radius = Math.max(0.9, thick * taper);
          const a = clamp(bright * taper * comb);
          for (let yy = Math.floor(py - radius); yy <= py + radius; yy++) {
            const line = wrap(yy, H) * W;
            for (let xx = Math.floor(px - radius); xx <= px + radius; xx++) {
              const d2 = ((xx - px) ** 2 + (yy - py) ** 2) / (radius * radius);
              if (d2 >= 1) continue;
              const at = line + wrap(xx, W);
              const value = a * (1 - d2 * d2);
              if (value <= feather[at]) continue;
              if (!feather[at]) touched.push(at);
              feather[at] = value;
            }
          }
        }
      }
      for (const at of touched) {
        cover[at] += feather[at] * (1 - cover[at]);
        feather[at] = 0;
      }
      touched.length = 0;
    }
  }

  const data = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) sum += cover[(y * SS + j) * W + x * SS + i];
      const value = Math.round((sum / (SS * SS)) * 255);
      data.fill(value, (y * width + x) * 3, (y * width + x) * 3 + 3);
    }
  }
  return { width, height, data };
}
