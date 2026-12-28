// The chances and the noise the day's clouds are painted with: the same each time, so that a
// picture can be painted again.

/** A stream of numbers from 0 to 1, the same for the same seed. */
export function chance(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, from = 0, to = 1) => (v < from ? from : v > to ? to : v);
export const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const wrap = (i: number, len: number) => ((i % len) + len) % len;

function lattice(i: number, j: number, seed: number) {
  let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}

/** Value noise of the plane, -1 to 1; where `px` and `py` are given it comes round after as
    many cells. */
export function noise(x: number, y: number, seed: number, px = 0, py = 0) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const at = (a: number, b: number) => lattice(px ? wrap(a, px) : a, py ? wrap(b, py) : b, seed);
  const a = at(i, j);
  const b = at(i + 1, j);
  const c = at(i, j + 1);
  const d = at(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** A few octaves of it, -1 to 1. */
export function fbm(x: number, y: number, seed: number, octaves: number, gain = 0.55) {
  let sum = 0;
  let part = 1;
  let all = 0;
  for (let o = 0; o < octaves; o++) {
    sum += part * noise(x, y, seed + o * 17);
    all += part;
    x = x * 2.03 + 11.7;
    y = y * 2.03 + 3.1;
    part *= gain;
  }
  return sum / all;
}
