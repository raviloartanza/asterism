/**
 * The outlines pieces are cut along, as SVG path text in drawing units (x right, y down), so
 * that the 3D room and the flat one cut the very same shapes. Only M, L, C, Q, and Z, all
 * absolute; each part that starts with M is a shape of its own.
 */
export type Command = ["M" | "L", number, number] | ["Q", number, number, number, number] | ["C", number, number, number, number, number, number] | ["Z"];

export type Corner = [x: number, y: number];

const TAKES: Record<string, number> = { M: 2, L: 2, Q: 4, C: 6, Z: 0 };

export function parsePath(d: string): Command[][] {
  const parts: Command[][] = [];
  const found = d.match(/[a-zA-Z][^a-zA-Z]*/g) ?? [];
  for (const chunk of found) {
    const letter = chunk[0];
    const numbers = chunk.slice(1).trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (!(letter in TAKES) || numbers.length !== TAKES[letter] || numbers.some(Number.isNaN)) {
      throw new Error(`Cannot cut along "${chunk.trim()}"`);
    }
    if (letter === "M") parts.push([]);
    parts.at(-1)!.push([letter, ...numbers] as Command);
  }
  return parts;
}

export function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (value: number) => +value.toFixed(2);

/**
 * A polygon cut by hand: each edge strays a little on its way, `round` softens the corners,
 * and the same seed cuts the same shape.
 */
export function poly(points: Corner[], { seed = 1, wander = 0.9, round = 0 } = {}): string {
  const random = seeded(seed);
  const count = points.length;
  const toward = (a: Corner, b: Corner, far: number): Corner => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const share = Math.min(0.5, far / length);
    return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
  };
  let d = "";
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % count];
    const start = round ? toward(a, b, round) : a;
    const end = round ? toward(b, a, round) : b;
    if (i === 0) d += `M${n(start[0])} ${n(start[1])}`;
    else if (round) d += ` Q${n(a[0])} ${n(a[1])} ${n(start[0])} ${n(start[1])}`;
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const steps = Math.max(3, Math.min(9, Math.round(length / 28)));
    const across: Corner = [-(end[1] - start[1]) / (length || 1), (end[0] - start[0]) / (length || 1)];
    for (let step = 1; step <= steps; step++) {
      const off = step === steps ? 0 : (random() - 0.5) * 2 * wander;
      const t = step / steps;
      d += ` L${n(start[0] + (end[0] - start[0]) * t + across[0] * off)} ${n(start[1] + (end[1] - start[1]) * t + across[1] * off)}`;
    }
  }
  if (round) {
    const first = points[0];
    const begin = toward(first, points[1], round);
    d += ` Q${n(first[0])} ${n(first[1])} ${n(begin[0])} ${n(begin[1])}`;
  }
  return `${d} Z`;
}

export const cut = (points: Corner[], seed: number) => poly(points, { seed });

/** A strip with a hem of scallops, each a little wider or narrower than the next. */
export function scallops(
  x0: number,
  x1: number,
  y: number,
  { drop, count, seed, strip = 6 }: { drop: number; count: number; seed: number; strip?: number },
): string {
  const random = seeded(seed);
  const widths = Array.from({ length: count }, () => 0.7 + random() * 0.6);
  const total = widths.reduce((sum, width) => sum + width, 0);
  let d = `M${n(x0)} ${n(y - strip)} L${n(x1)} ${n(y - strip + (random() - 0.5))} L${n(x1)} ${n(y)}`;
  let x = x1;
  widths.forEach((width, i) => {
    const next = i === count - 1 ? x0 : x - (width / total) * (x1 - x0);
    d += ` Q${n((x + next) / 2 + (random() - 0.5) * 2)} ${n(y + drop * (1.6 + random() * 0.5))} ${n(next)} ${n(y)}`;
    x = next;
  });
  return `${d} Z`;
}
