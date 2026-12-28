// The small tiling picture that every ring is finished with at the screen's own size: round
// lumps (red), their light from above (green), and torn noise (blue), grey on average.
import { chance, noise, wrap } from "./noise.mts";
import type { Sheet } from "./sheet.mts";

export function fine(side: number): Sheet {
  const next = chance(5);
  const height = new Float32Array(side * side);
  const scale = side / 256;
  for (const [many, least, most] of [[46, 14, 30], [150, 6, 13], [420, 2.5, 6]] as const) {
    for (let k = 0; k < many; k++) {
      const cx = next() * side;
      const cy = next() * side;
      const r = (least + (most - least) * next()) * scale;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) {
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const d2 = r * r - (x - cx) ** 2 - (y - cy) ** 2;
          if (d2 <= 0) continue;
          const at = wrap(y, side) * side + wrap(x, side);
          height[at] = Math.max(height[at], Math.sqrt(d2) + (most * scale - r) * 0.1);
        }
      }
    }
  }
  const at = (x: number, y: number) => height[wrap(y, side) * side + wrap(x, side)];
  // Softened, so that the lumps meet in folds rather than in facets.
  for (let pass = 0; pass < 2; pass++) {
    const was = Float32Array.from(height);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        let sum = 0;
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++) sum += was[wrap(y + j, side) * side + wrap(x + i, side)];
        height[y * side + x] = sum / 25;
      }
    }
  }
  /** Torn threads: more cells down than round, so that they lie along the stream. */
  const torn = (x: number, y: number) => {
    let sum = 0;
    let part = 0.5;
    let all = 0;
    for (let o = 0; o < 4; o++) {
      const across = 5 << o;
      const down = 9 << o;
      sum += part * noise((x / side) * across, (y / side) * down, 7 + o, across, down);
      all += part;
      part *= 0.6;
    }
    return sum / all;
  };
  let low = Infinity;
  let high = -Infinity;
  let total = 0;
  for (const value of height) {
    low = Math.min(low, value);
    high = Math.max(high, value);
    total += value;
  }
  const mean = total / height.length;
  const grey = (v: number) => Math.round(Math.max(0, Math.min(255, 128 + v)));
  const data = new Uint8Array(side * side * 3);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const gx = (at(x + 1, y) - at(x - 1, y)) / 2;
      const gy = (at(x, y + 1) - at(x, y - 1)) / 2;
      // The way it faces, against the way to the sun.
      const lit = (gx * 0.34 + gy * 0.88 + 0.3) / Math.hypot(gx, gy, 1);
      const i = (y * side + x) * 3;
      data[i] = grey(((at(x, y) - mean) / (high - low)) * 330);
      data[i + 1] = grey((lit - 0.22) * 150);
      data[i + 2] = grey(torn(x, y) * 210);
    }
  }
  return { width: side, height: side, data };
}
