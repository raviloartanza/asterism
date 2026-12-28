// A ring's picture (docs/ARCHITECTURE.md, The sky by day): the whirl unrolled, the angle round
// the pole along it and the logarithm of the distance down it, so that up is toward the eye.
// Towers of cloud stand on it in arms that wind inward, thin torn wisps between them; both
// sides of it close on themselves. Its three numbers to a pixel are the cloud's edge as a ramp
// over its distance (red: 0.5 is the edge; less is vapour), how brightly it is lit (green), and
// how deep in shade it lies (blue).
import { heap, raster } from "./heap.mts";
import { blur, light, type Painted } from "./light.mts";
import { chance, clamp, noise, wrap } from "./noise.mts";

export type Spec = {
  width: number;
  height: number;
  seed: number;
  towers: {
    /** How many stand round the pole and outward, on a grid of their own. */
    columns: number;
    rows: number;
    /** Their breadth as a share of the picture's, and their height as a share of that. */
    width: [number, number];
    tall: [number, number];
    /** The share of the grid left open. */
    skip: number;
    lean: number;
    /** So many columns each row stands behind the one before: the pitch of the arms. */
    back: number;
  };
  wisps: number;
};

export type Sheet = { width: number; height: number; data: Uint8Array };

/** Each pixel of the picture is painted as so many a side. */
const SS = 2;

export function paint(spec: Spec): Sheet {
  const W = spec.width * SS;
  const H = spec.height * SS;
  const next = chance(spec.seed);
  const n = W * H;
  const cover = new Float32Array(n);
  const lit = new Float32Array(n).fill(0.6);
  const shade = new Float32Array(n).fill(0.3);
  const soft = new Float32Array(n);

  // ——— The towers.
  const { columns, rows, skip, lean, back } = spec.towers;
  const towers: { x: number; y: number; painted: Painted }[] = [];
  const between = ([from, to]: [number, number], at: number) => from + (to - from) * at;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (next() < skip) continue;
      const w = between(spec.towers.width, next() ** 1.4) * W;
      const h = between(spec.towers.tall, next()) * w;
      const x = wrap(((c - r * back + (next() - 0.5) * 0.55) / columns) * W, W);
      const y = ((r + (next() - 0.5) * 0.8) / rows) * H;
      const own = lean + (next() - 0.5) * 0.3;
      const seed = Math.floor(next() * 1e9);
      const surface = raster(heap(w, h, own, chance(seed)), h * 0.3, w, seed % 100000);
      towers.push({ x, y, painted: light(surface, w, h) });
    }
  }
  // The farther out they stand, the nearer the beholder: over three periods, for no seam.
  const order = towers.flatMap((tower) => [-H, 0, H].map((by) => ({ ...tower, y: tower.y + by }))).sort((a, b) => a.y - b.y);
  for (const { x, y, painted: p } of order) {
    const top = Math.round(y) + p.y0;
    if (top >= H || top + p.h <= 0) continue;
    const left = Math.round(x) + p.x0;
    for (let j = Math.max(0, -top); j < Math.min(p.h, H - top); j++) {
      const row = (top + j) * W;
      for (let i = 0; i < p.w; i++) {
        const a = p.alpha[j * p.w + i];
        if (a <= 0) continue;
        const at = row + wrap(left + i, W);
        const was = cover[at];
        // Over another cloud it is mixed by how much it covers; over nothing it is itself.
        const share = was > 0.02 ? a : 1;
        lit[at] += (p.light[j * p.w + i] - lit[at]) * share;
        shade[at] += (p.shade[j * p.w + i] - shade[at]) * share;
        soft[at] += (p.soft[j * p.w + i] - soft[at]) * a;
        cover[at] = was + a * (1 - was);
      }
    }
  }

  // ——— Wisps: thin, torn threads drawn out along the stream, winding inward with it.
  const vapour = new Float32Array(n);
  for (let k = 0; k < spec.wisps; k++) {
    const cx = next() * W;
    const cy = next() * H;
    const long = (0.1 + 0.14 * next()) * W;
    const broad = long * (0.025 + 0.045 * next());
    const bend = (next() - 0.5) * long * 0.25;
    const slope = -0.22 - 0.22 * next();
    const threads = 14 + Math.floor(next() * 14);
    const strong = 0.22 + 0.34 * next();
    for (let t = 0; t < threads; t++) {
      const off = (next() - 0.5) * broad * 2;
      const from = -0.5 + next() * 0.5;
      const to = from + 0.25 + next() * 0.55;
      const thick = broad * (0.08 + 0.3 * next() ** 2);
      const phase = next() * 6.28;
      const freq = 2 + next() * 5;
      const count = Math.ceil((long * (to - from)) / 2);
      for (let q = 0; q <= count; q++) {
        const s = from + ((to - from) * q) / count;
        const e = q / count;
        const taper = Math.sin(Math.PI * e) ** 0.8;
        const px = cx + s * long;
        const py = cy + slope * s * long + bend * (1 - 4 * s * s) + off * (1 - 0.6 * e) + Math.sin(s * freq * 6.28 + phase) * broad * 0.22;
        const radius = Math.max(1.5, thick * taper);
        const a = strong * taper * (0.55 + 0.45 * noise(px / (broad * 3), py / (broad * 0.8), k));
        for (let yy = Math.floor(py - radius); yy <= py + radius; yy++) {
          const row = wrap(yy, H) * W;
          for (let xx = Math.floor(px - radius); xx <= px + radius; xx++) {
            const d2 = ((xx - px) ** 2 + (yy - py) ** 2) / (radius * radius);
            if (d2 >= 1) continue;
            const at = row + wrap(xx, W);
            vapour[at] += a * (1 - d2) * 0.3 * (0.9 - vapour[at]) * 0.35;
          }
        }
      }
    }
  }

  // ——— The edge of the solid cloud as a ramp over its distance, crisp above and wide at the
  //     foot, and the vapour under half.
  const inside = new Uint8Array(n);
  for (let i = 0; i < n; i++) inside[i] = cover[i] > 0.5 ? 1 : 0;
  const { distance, from } = signedDistance(inside, W, H, 40 * SS);
  // The colours spread outward beyond the edge, so that no sampling there darkens it.
  for (let i = 0; i < n; i++) {
    if (cover[i] > 0.02 || from[i] < 0) continue;
    lit[i] = lit[from[i]];
    shade[i] = shade[from[i]];
    soft[i] = soft[from[i]];
  }
  const softly = blur(soft, W, H, 4 * SS, 1, true);
  const hazy = blur(cover, W, H, 5 * SS, 3, true);

  const data = new Uint8Array(spec.width * spec.height * 3);
  for (let y = 0; y < spec.height; y++) {
    for (let x = 0; x < spec.width; x++) {
      let d = 0;
      let l = 0;
      let s = 0;
      for (let j = 0; j < SS; j++) {
        for (let i = 0; i < SS; i++) {
          const at = (y * SS + j) * W + x * SS + i;
          const spread = (1.8 + 16 * softly[at] ** 2) * SS;
          // At the foot the edge is lost in its own haze.
          const ramp =
            clamp(0.5 + distance[at] / (2 * spread)) * (1 - softly[at] * 0.35) + hazy[at] * softly[at] * 0.35;
          const mist = vapour[at] * (1 - cover[at]) * 0.9;
          d += Math.max(ramp, mist);
          // Vapour is bright; the cloud has its own light.
          l += mist > ramp ? 0.82 : lit[at];
          s += mist > ramp ? 0.18 : shade[at];
        }
      }
      const at = (y * spec.width + x) * 3;
      data[at] = Math.round((d / (SS * SS)) * 255);
      data[at + 1] = Math.round((l / (SS * SS)) * 255);
      data[at + 2] = Math.round((s / (SS * SS)) * 255);
    }
  }
  return { width: spec.width, height: spec.height, data };
}

/** Distance to the edge of `inside`, positive within it, coming round both ways, at most
    `most`; and for each place outside, the nearest place inside. */
function signedDistance(inside: Uint8Array, W: number, H: number, most: number) {
  const w = W + 2 * most;
  const h = H + 2 * most;
  const at = (i: number, j: number) => wrap(j - most, H) * W + wrap(i - most, W);
  /** For each place, the nearest whose `inside` is `target`: two sweeps of passing on what the
      neighbours know (8SSEDT). */
  const nearest = (target: number) => {
    const near = new Int32Array(w * h).fill(-1);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inside[at(i, j)] === target) near[j * w + i] = j * w + i;
    const away = (p: number, i: number, j: number) => {
      const pj = (p / w) | 0;
      const pi = p - pj * w;
      return (pi - i) * (pi - i) + (pj - j) * (pj - j);
    };
    const ask = (i: number, j: number, di: number, dj: number) => {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) return;
      const known = near[nj * w + ni];
      if (known < 0) return;
      const here = j * w + i;
      if (near[here] < 0 || away(known, i, j) < away(near[here], i, j)) near[here] = known;
    };
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        ask(i, j, -1, 0);
        ask(i, j, 0, -1);
        ask(i, j, -1, -1);
        ask(i, j, 1, -1);
      }
      for (let i = w - 1; i >= 0; i--) ask(i, j, 1, 0);
    }
    for (let j = h - 1; j >= 0; j--) {
      for (let i = w - 1; i >= 0; i--) {
        ask(i, j, 1, 0);
        ask(i, j, 0, 1);
        ask(i, j, 1, 1);
        ask(i, j, -1, 1);
      }
      for (let i = 0; i < w; i++) ask(i, j, -1, 0);
    }
    return near;
  };
  const toInside = nearest(1);
  const toOutside = nearest(0);
  const distance = new Float32Array(W * H);
  const from = new Int32Array(W * H).fill(-1);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const p = (j + most) * w + i + most;
      const o = j * W + i;
      const measure = (q: number) =>
        q < 0 ? most : Math.min(most, Math.hypot((q % w) - (i + most), ((q / w) | 0) - (j + most)));
      if (inside[o]) {
        distance[o] = measure(toOutside[p]) - 0.5;
        continue;
      }
      distance[o] = -(measure(toInside[p]) - 0.5);
      const q = toInside[p];
      if (q >= 0) from[o] = at(q % w, (q / w) | 0);
    }
  }
  return { distance, from };
}

/** The picture at half its size each way, as a phone takes it: each pixel the mean of the four
    it stands for, so that it closes on itself as the large one does. */
export function half({ width, height, data }: Sheet): Sheet {
  const w = width / 2;
  const h = height / 2;
  const small = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let channel = 0; channel < 3; channel++) {
        const at = (y * 2 * width + x * 2) * 3 + channel;
        const sum = data[at] + data[at + 3] + data[at + width * 3] + data[at + width * 3 + 3];
        small[(y * w + x) * 3 + channel] = Math.round(sum / 4);
      }
    }
  }
  return { width: w, height: h, data: small };
}
