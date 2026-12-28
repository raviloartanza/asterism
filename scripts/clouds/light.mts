// The light on one heap, from the sun in the eye, which is up in the picture: its lobes, the
// shadows they throw on one another, the hollows between them, the round of the whole mass,
// the blazing edge toward the sun, and the foot, lost and torn.
import { NOTHING, type Surface } from "./heap.mts";
import { clamp, fbm, noise, smooth } from "./noise.mts";

export type Painted = {
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** How much of each place the cloud covers. */
  alpha: Float32Array;
  /** How brightly it is lit, and how deep in shade it lies, 0 to 1. */
  light: Float32Array;
  shade: Float32Array;
  /** How lost its edge is there, 0 to 1. */
  soft: Float32Array;
};

/** Box blur of `a` (w by h), radius `r`, `passes` times over: near enough a soft bell. With
    `round`, it comes round at the sides. */
export function blur(a: Float32Array, w: number, h: number, r: number, passes: number, round = false) {
  const out = Float32Array.from(a);
  const line = new Float32Array(Math.max(w, h));
  const run = (len: number, at: (i: number) => number) => {
    const held = round ? (i: number) => ((i % len) + len) % len : (i: number) => (i < 0 ? 0 : i >= len ? len - 1 : i);
    for (let i = 0; i < len; i++) line[i] = out[at(i)];
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += line[held(i)];
    for (let i = 0; i < len; i++) {
      out[at(i)] = sum / (2 * r + 1);
      sum += line[held(i + r + 1)] - line[held(i - r)];
    }
  };
  for (let pass = 0; pass < passes; pass++) {
    for (let j = 0; j < h; j++) run(w, (i) => j * w + i);
    for (let i = 0; i < w; i++) run(h, (j) => j * w + i);
  }
  return out;
}

/** Toward the sun: up, a little to the left, and a little toward the beholder. */
const SUN = [-0.34, -0.88, 0.3].map((v, _, all) => v / Math.hypot(...all));

export function light({ w, h, z, nx, ny, nz, x0, y0 }: Surface, width: number, height: number): Painted {
  const n = w * h;
  const floor = -width * 0.6;
  const zed = new Float32Array(n);
  for (let i = 0; i < n; i++) zed[i] = z[i] > NOTHING ? z[i] : floor;
  const soften = Math.max(1, Math.round(width * 0.006));
  const snx = blur(nx, w, h, soften, 1);
  const sny = blur(ny, w, h, soften, 1);
  const snz = blur(nz, w, h, soften, 1);
  const great = blur(zed, w, h, Math.round(width * 0.11), 2);
  const near = blur(zed, w, h, Math.round(width * 0.035), 2);
  const alpha = new Float32Array(n);
  const lit = new Float32Array(n);
  const shade = new Float32Array(n);
  const soft = new Float32Array(n);
  const [lx, ly, lz] = SUN;
  const flat = Math.hypot(lx, ly);
  const rims = [2, width * 0.012, width * 0.028];
  const steps: number[] = [];
  for (let s = 3; s < width * 0.5; s *= 1.28) steps.push(s);
  /** The height `far` px toward the sun from (i, j), or `beyond` off the heap's own picture. */
  const sunward = (i: number, j: number, far: number, beyond: number) => {
    const px = Math.round(i + (lx / flat) * far);
    const py = Math.round(j + (ly / flat) * far);
    return px < 0 || py < 0 || px >= w || py >= h ? beyond : zed[py * w + px];
  };

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const at = j * w + i;
      if (z[at] <= NOTHING) continue;
      const x = x0 + i;
      const y = y0 + j;
      // The round of the whole mass, from the broad form of the heap.
      const gx = (great[j * w + Math.min(w - 1, i + 3)] - great[j * w + Math.max(0, i - 3)]) / 6;
      const gy = (great[Math.min(h - 1, j + 3) * w + i] - great[Math.max(0, j - 3) * w + i]) / 6;
      const broad = Math.hypot(gx * 0.9, gy * 0.9, 1);
      const whole = (-gx * 0.9 * lx - gy * 0.9 * ly + lz) / broad;
      // The lobe under this point.
      const length = Math.hypot(snx[at], sny[at], snz[at]) || 1;
      const ax = snx[at] / length;
      const ay = sny[at] / length;
      const az = snz[at] / length;
      const own = ax * lx + ay * ly + az * lz;
      // What the heads toward the sun throw on it.
      let shadow = 0;
      for (const s of steps) {
        const over = sunward(i, j, s, floor) - (zed[at] + (lz / flat) * s) - 2;
        if (over > 0) shadow = Math.max(shadow, Math.min(1, over / (3 + s * 0.22)));
        if (shadow >= 1) break;
      }
      // Hollows between heads, and toward the foot it lies in shade.
      const hollow = clamp((near[at] - zed[at]) / (width * 0.028));
      const rise = clamp(-y / height);
      // The blazing edge: where, a little toward the sun, the cloud falls away behind.
      let rim = 0;
      for (const far of rims) rim = Math.max(rim, clamp((zed[at] - sunward(i, j, far, floor) - width * 0.012) / (width * 0.05)));

      const lobe = smooth(0.02, 0.9, own);
      const form = smooth(0.02, 0.82, whole);
      const bounce = Math.max(0, ax * 0.45 + ay * 0.75 + az * 0.35);
      let tone = lobe * 0.4 + form * 0.5 + 0.08 * rise;
      tone *= 1 - 0.55 * shadow;
      tone -= 0.16 * hollow + 0.2 * (1 - smooth(0.02, 0.6, rise));
      tone += rim * 0.55 * (1 - 0.5 * shadow) * smooth(0, 0.5, own + 0.2);
      lit[at] = clamp(tone);
      shade[at] = clamp(
        (1 - form) * 0.62 + shadow * 0.42 + hollow * 0.2 + (1 - smooth(0, 0.55, rise)) * 0.4 - lobe * 0.3 - rim * 0.3 - bounce * 0.3,
      );
      // Lost edges at the foot, crisp ones above: torn along the stream, never a ruled line.
      const ragged = (noise(x / (width * 0.21), 1.7, 5) * 0.6 + noise(x / (width * 0.083), 4.1, 9) * 0.4) * height * 0.1;
      const down = y + ragged + fbm(x / (width * 0.2), y / (width * 0.06), 71, 3, 0.62) * height * 0.13;
      soft[at] = smooth(-height * 0.42, -height * 0.02, down);
      const gone = smooth(-height * 0.36, height * 0.04, down);
      alpha[at] = (1 - gone) * (1 - gone * 0.35);
    }
  }
  return { x0, y0, w, h, alpha, light: lit, shade, soft };
}
