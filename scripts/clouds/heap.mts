// One towering cumulus as heaped volumes: masses up a leaning axis, heads on them, florets on
// the heads, and buds on those; and the surface of the heap seen from the front, as heights and
// the way each place faces.
import { fbm, noise } from "./noise.mts";

type Sphere = { x: number; y: number; z: number; r: number };

/** A heap `w` broad and `h` tall, leaning `lean` of its height. The middle of its base is at
    0 0, up is negative y. */
export function heap(w: number, h: number, lean: number, next: () => number): Sphere[] {
  const all: Sphere[] = [];
  const gauss = () => (next() + next() + next() - 1.5) * 1.15;
  const trunk: Sphere[] = [];
  const many = 4 + Math.floor(next() * 2);
  for (let i = 0; i < many; i++) {
    const t = i / (many - 1);
    const r = w * 0.36 * (1 - 0.42 * t) * (0.82 + 0.36 * next());
    trunk.push({
      x: lean * t * h + gauss() * w * 0.1 + Math.sin(t * 4 + next()) * w * 0.07,
      y: -(t * (h - r * 1.1)) - r * 0.55,
      z: gauss() * w * 0.07,
      r,
    });
  }
  // A broad foot, so that the tower stands on something.
  for (let i = 0; i < 3; i++) {
    const r = w * (0.17 + 0.09 * next());
    trunk.push({ x: (i - 1) * w * 0.34 + gauss() * w * 0.06, y: -r * 0.55, z: gauss() * w * 0.05 - w * 0.02, r });
  }
  // One or two shoulders: smaller towers leaning out of the side.
  for (let i = 0; i < 2; i++) {
    const side = next() < 0.5 ? -1 : 1;
    const t = 0.2 + 0.45 * next();
    const r = w * (0.17 + 0.08 * next());
    trunk.push({ x: lean * t * h + side * w * (0.3 + 0.12 * next()), y: -t * h, z: -w * 0.05 + gauss() * w * 0.05, r });
  }
  all.push(...trunk);

  /** `count` smaller spheres on a parent, `size` of its radius, standing `out` of their own
      beyond it, the more of them upward and forward as `up` and `front` say. */
  const sprout = (parent: Sphere, count: number, size: [number, number], out: number, up: number, front: number) =>
    Array.from({ length: count }, (): Sphere => {
      let dx = gauss();
      let dy = gauss() - up;
      let dz = gauss() + front;
      const length = Math.hypot(dx, dy, dz) || 1;
      dx /= length;
      dy /= length;
      dz /= length;
      const r = parent.r * (size[0] + (size[1] - size[0]) * next());
      const away = parent.r - r * out;
      return { x: parent.x + dx * away, y: parent.y + dy * away, z: parent.z + dz * away, r };
    });
  const heads = trunk.flatMap((one) => sprout(one, 9, [0.38, 0.62], 0.5, 0.9, 0.35));
  const florets = heads.flatMap((one) => (one.r > 4 ? sprout(one, 7, [0.26, 0.46], 0.55, 1.3, 0.05) : []));
  const buds = florets.flatMap((one) => (one.r > 5 ? sprout(one, 5, [0.26, 0.45], 0.5, 1.7, -0.1) : []));
  return all.concat(heads, florets, buds);
}

export type Surface = {
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** The height toward the eye of the beholder; far below where nothing is. */
  z: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  nz: Float32Array;
};

export const NOTHING = -1e8;

/** The heap seen from the front, down to `floor`: each pixel looks a little astray, so that no
    outline is a compass's, and the surface swells and dimples. */
export function raster(spheres: Sphere[], floor: number, width: number, seed: number): Surface {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of spheres) {
    x0 = Math.min(x0, s.x - s.r);
    y0 = Math.min(y0, s.y - s.r);
    x1 = Math.max(x1, s.x + s.r);
    y1 = Math.max(y1, s.y + s.r);
  }
  const stray = Math.ceil(width * 0.035) + 2;
  x0 = Math.floor(x0) - stray;
  y0 = Math.floor(y0) - stray;
  const w = Math.ceil(x1) - x0 + 2 * stray;
  const h = Math.min(Math.ceil(y1) + stray, Math.ceil(floor)) - y0 + stray;

  const wx = new Float32Array(w * h);
  const wy = new Float32Array(w * h);
  const big = width * 0.075;
  const small = width * 0.022;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const at = j * w + i;
      wx[at] = fbm(i / big, j / big, seed, 2) * width * 0.011 + fbm(i / small, j / small, seed + 5, 2) * width * 0.004;
      wy[at] = fbm(i / big, j / big, seed + 9, 2) * width * 0.011 + fbm(i / small, j / small, seed + 13, 2) * width * 0.004;
    }
  }

  const z = new Float32Array(w * h).fill(NOTHING * 10);
  const nx = new Float32Array(w * h);
  const ny = new Float32Array(w * h);
  const nz = new Float32Array(w * h);
  for (const s of spheres) {
    const r2 = s.r * s.r;
    // A small sphere strays less than a great one, or it would break up.
    const astray = Math.min(1, s.r / (width * 0.1));
    const fromY = Math.max(0, Math.floor(s.y - s.r - y0 - stray));
    const toY = Math.min(h - 1, Math.ceil(s.y + s.r - y0 + stray));
    const fromX = Math.max(0, Math.floor(s.x - s.r - x0 - stray));
    const toX = Math.min(w - 1, Math.ceil(s.x + s.r - x0 + stray));
    for (let j = fromY; j <= toY; j++) {
      for (let i = fromX; i <= toX; i++) {
        const at = j * w + i;
        const dx = x0 + i + 0.5 + wx[at] * astray - s.x;
        const dy = y0 + j + 0.5 + wy[at] * astray - s.y;
        const d2 = r2 - dy * dy - dx * dx;
        if (d2 <= 0) continue;
        const up = Math.sqrt(d2);
        if (s.z + up <= z[at]) continue;
        z[at] = s.z + up;
        nx[at] = dx / s.r;
        ny[at] = dy / s.r;
        nz[at] = up / s.r;
      }
    }
  }

  // The swell of the surface, which the light then finds.
  const bumps = new Float32Array(w * h);
  const broad = width * 0.085;
  const close = width * 0.03;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const at = j * w + i;
      if (z[at] < NOTHING) continue;
      const u = i + wx[at];
      const v = j + wy[at];
      bumps[at] = fbm(u / broad, v / broad, seed + 31, 2) * width * 0.008 + noise(u / close, v / close, seed + 57) * width * 0.0025;
      z[at] += bumps[at];
    }
  }
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const at = j * w + i;
      if (z[at] < NOTHING) continue;
      const x = nx[at] - (bumps[at + 1] - bumps[at - 1]) * 0.5 * nz[at];
      const y = ny[at] - (bumps[at + w] - bumps[at - w]) * 0.5 * nz[at];
      const length = Math.hypot(x, y, nz[at]) || 1;
      nx[at] = x / length;
      ny[at] = y / length;
      nz[at] /= length;
    }
  }
  return { x0, y0, w, h, z, nx, ny, nz };
}
