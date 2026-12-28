/**
 * How an icon is cut (DESIGN.md, Icons): a drawing names the middle of each line on a grid of
 * 24, and here the line gets its width and its ends. One nib for the whole set, so that all
 * the icons are of one hand: a line that goes down to the right is heavy, one that goes up to
 * the right is light, every line swells toward its middle, and every open end is cut at the
 * one angle a burin is held at. Run by scripts/cut-icons.mts; nothing of it is shipped.
 */

/** A line: its middle as path data (M, L, C, Q, Z, absolute), and how heavy it is. */
export type Line = { d: string; weight?: number; anew?: true };
/** A four-rayed star: its middle and the length of a ray. */
export type Star = { star: [number, number, number]; anew?: true };
/** A solid shape, as path data. */
export type Solid = { solid: string; anew?: true };
export type Stroke = Line | Star | Solid;

/** The way the stroke that is drawn anew is drawn: to the left, right, up, or down. */
export type Way = "l" | "r" | "u" | "d";
/** An icon as shipped: the outlines at rest, the outline drawn anew, and its way. */
export type Cut = readonly [rest: string, anew: string, way: Way];

/** The lightest and the heaviest a line may be, in units of the grid. */
export const LIGHT = 1.25;
export const HEAVY = 2;

type P = [number, number];
type Seg = { p: [P, P, P, P]; straight?: true };
type Path = { segs: Seg[]; closed: boolean };

/** The angle the burin is held at, as a direction in the drawing (y grows downward). */
const CUT: P = [Math.cos(-0.62), Math.sin(-0.62)];

const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const times = (a: P, k: number): P => [a[0] * k, a[1] * k];
const long = (a: P) => Math.hypot(a[0], a[1]);
const unit = (a: P): P => {
  const l = long(a) || 1;
  return [a[0] / l, a[1] / l];
};
const cross = (a: P, b: P) => a[0] * b[1] - a[1] * b[0];
const normal = (t: P): P => [-t[1], t[0]];
const between = (a: P, b: P, share: number): P => add(a, times(sub(b, a), share));
const straight = (a: P, b: P): Seg => ({ p: [a, between(a, b, 1 / 3), between(a, b, 2 / 3), b], straight: true });

function point(seg: Seg, t: number): P {
  const [a, b, c, d] = seg.p;
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]) as P;
}

/** Path data into runs of curves: each M begins a run, each Z closes it. */
export function parse(d: string): Path[] {
  const words = d.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? [];
  const paths: Path[] = [];
  let at = 0;
  let command = "";
  let here: P = [0, 0];
  let start: P = [0, 0];
  const take = (): P => [Number(words[at++]), Number(words[at++])];
  while (at < words.length) {
    if (/[MLCQZ]/.test(words[at])) command = words[at++];
    if (command === "M") {
      here = start = take();
      paths.push({ segs: [], closed: false });
      command = "L";
      continue;
    }
    const path = paths[paths.length - 1];
    if (command === "Z") {
      if (long(sub(start, here)) > 0.01) path.segs.push(straight(here, start));
      path.closed = true;
      here = start;
      continue;
    }
    if (command === "L") {
      const to = take();
      path.segs.push(straight(here, to));
      here = to;
    } else if (command === "Q") {
      const bend = take();
      const to = take();
      path.segs.push({ p: [here, between(here, bend, 2 / 3), between(to, bend, 2 / 3), to] });
      here = to;
    } else {
      const one = take();
      const two = take();
      const to = take();
      path.segs.push({ p: [here, one, two, to] });
      here = to;
    }
  }
  return paths;
}

/** The directions of the three edges of a curve's polygon, none of them nothing. */
function edges(seg: Seg): [P, P, P] {
  const [a, b, c, d] = seg.p;
  const whole = sub(d, a);
  const first = [sub(b, a), sub(c, a), whole].find((v) => long(v) > 0.01)!;
  const last = [sub(d, c), sub(d, b), whole].find((v) => long(v) > 0.01)!;
  const middle = long(sub(c, b)) > 0.01 ? sub(c, b) : whole;
  return [unit(first), unit(middle), unit(last)];
}

/** How wide the line is where it goes in direction `t`, `share` of its way along. */
function width(t: P, share: number, open: boolean, weight: number) {
  // Heaviest going down to the right, lightest going up to the right.
  const nib = Math.abs(Math.sin(Math.atan2(t[1], t[0]) + Math.PI / 4));
  const swell = open ? 0.88 + 0.18 * Math.sin(Math.PI * share) : 1;
  return Math.min(HEAVY, Math.max(LIGHT, (1.32 + 0.6 * nib) * swell * weight));
}

/** Where the line through a and b meets the one through c and d, unless they run together. */
function meet(a: P, b: P, c: P, d: P): P | null {
  const one = sub(b, a);
  const two = sub(d, c);
  const under = cross(unit(one), unit(two));
  if (Math.abs(under) < 0.08) return null;
  return add(a, times(one, cross(sub(c, a), two) / cross(one, two)));
}

/** One side of a curve, `side` half widths away from it (Tiller and Hanson's way). */
function beside(seg: Seg, half: number[], side: 1 | -1): Seg {
  const [p0, p1, p2, p3] = seg.p;
  const [n0, n1, n2] = edges(seg).map((t) => times(normal(t), side));
  const shift = (p: P, n: P, h: number) => add(p, times(n, h));
  const inner = (p: P, from: [P, P], to: [P, P], a: P, b: P, h: number) => {
    const found = meet(from[0], from[1], to[0], to[1]);
    return found && long(sub(found, p)) < 3 * h + 0.5 ? found : shift(p, unit(add(a, b)), h);
  };
  const first: [P, P] = [shift(p0, n0, half[0]), shift(p1, n0, half[1])];
  const middle: [P, P] = [shift(p1, n1, half[1]), shift(p2, n1, half[2])];
  const last: [P, P] = [shift(p2, n2, half[2]), shift(p3, n2, half[3])];
  return {
    p: [first[0], inner(p1, first, middle, n0, n1, half[1]), inner(p2, middle, last, n1, n2, half[2]), last[1]],
    straight: seg.straight,
  };
}

/** The outline of one line: a ring and its hollow for a closed one, one ring for an open one. */
function outline({ segs, closed }: Path, weight: number): Seg[][] {
  const lengths = segs.map((seg) => {
    let sum = 0;
    for (let i = 1; i <= 16; i++) sum += long(sub(point(seg, i / 16), point(seg, (i - 1) / 16)));
    return sum;
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let before = 0;
  const halves = segs.map((seg, i) => {
    const [t0, t1, t2] = edges(seg);
    const heading = [t0, unit(add(t0, t1)), unit(add(t1, t2)), t2];
    const half = heading.map((t, k) => width(t, (before + (lengths[i] * k) / 3) / total, !closed, weight) / 2);
    before += lengths[i];
    return half;
  });

  const sides = ([1, -1] as const).map((side) => {
    const run = segs.map((seg, i) => beside(seg, halves[i], side));
    // Where two curves meet at a corner, their sides are led to the one point, or cut across.
    const joined: Seg[] = [];
    for (let i = 0; i < run.length; i++) {
      const next = i + 1 < run.length ? i + 1 : closed ? 0 : -1;
      joined.push(run[i]);
      if (next < 0) continue;
      const a = run[i].p[3];
      const b = run[next].p[0];
      if (long(sub(a, b)) < 0.05) continue;
      const found = meet(run[i].p[2], a, b, run[next].p[1]);
      if (found && long(sub(found, segs[i].p[3])) < 2.6 * halves[i][3]) {
        run[i].p[3] = found;
        run[next].p[0] = found;
      } else joined.push(straight(a, b));
    }
    return joined;
  });
  const [left, right] = sides;
  if (closed) return [left, right];

  // The two open ends, cut at the burin's angle.
  const slant = (out: P, n: P, half: number) => {
    const under = cross(out, CUT);
    if (Math.abs(under) < 0.25) return times(out, 0);
    const s = (-half * cross(n, CUT)) / under;
    return times(out, Math.max(-half, Math.min(half, s)));
  };
  const last = segs.length - 1;
  const endOut = edges(segs[last])[2];
  const startIn = edges(segs[0])[0];
  const end = slant(endOut, normal(endOut), halves[last][3]);
  const start = slant(startIn, normal(startIn), halves[0][0]);
  const a = left[0];
  const z = left[left.length - 1];
  const b = right[0];
  const y = right[right.length - 1];
  a.p[0] = add(a.p[0], start);
  b.p[0] = sub(b.p[0], start);
  z.p[3] = add(z.p[3], end);
  y.p[3] = sub(y.p[3], end);
  const back = reversed(right);
  return [[...left, straight(z.p[3], y.p[3]), ...back, straight(b.p[0], a.p[0])]];
}

const reversed = (run: Seg[]): Seg[] =>
  [...run].reverse().map((seg) => ({ p: [seg.p[3], seg.p[2], seg.p[1], seg.p[0]], straight: seg.straight }));

/** Twice the area a ring takes in, with the way round it goes as its sign. */
function area(run: Seg[]) {
  const points = run.flatMap((seg) => [0, 0.25, 0.5, 0.75].map((t) => point(seg, t)));
  return points.reduce((sum, p, i) => sum + cross(p, points[(i + 1) % points.length]), 0);
}

const turned = (run: Seg[], way: 1 | -1) => (Math.sign(area(run)) === way ? run : reversed(run));

/** A four-rayed star, its rays not quite alike. */
function star([x, y, r]: [number, number, number]): Seg[] {
  const k = r * 0.17;
  const tips: P[] = [
    [x, y - r * 1.12],
    [x + r * 0.94, y],
    [x, y + r],
    [x - r * 0.94, y],
  ];
  const waists: P[] = [
    [x + k, y - k],
    [x + k, y + k],
    [x - k, y + k],
    [x - k, y - k],
  ];
  return tips.map((tip, i) => {
    const to = tips[(i + 1) % 4];
    return { p: [tip, between(tip, waists[i], 2 / 3), between(to, waists[i], 2 / 3), to] };
  });
}

const figure = (n: number) => String(Math.round(n * 10) / 10);

function write(run: Seg[]) {
  const at = (p: P) => `${figure(p[0])} ${figure(p[1])}`;
  let d = `M${at(run[0].p[0])}`;
  for (const seg of run) d += seg.straight ? `L${at(seg.p[3])}` : `C${at(seg.p[1])} ${at(seg.p[2])} ${at(seg.p[3])}`;
  return `${d}Z`;
}

/** Every ring of a stroke, each going the way that lets the strokes lie over one another. */
function rings(stroke: Stroke): Seg[][] {
  if ("star" in stroke) return [turned(star(stroke.star), 1)];
  if ("solid" in stroke) return parse(stroke.solid).map((path) => turned(path.segs, 1));
  return parse(stroke.d).flatMap((path) => {
    const made = outline(path, stroke.weight ?? 1);
    if (made.length === 1) return [turned(made[0], 1)];
    const [one, two] = made;
    const [outer, hollow] = Math.abs(area(one)) > Math.abs(area(two)) ? [one, two] : [two, one];
    return [turned(outer, 1), turned(hollow, -1)];
  });
}

/** The way a stroke is drawn: from where it begins to where it ends, the longer of the two. */
function wayOf(stroke: Stroke): Way {
  if (!("d" in stroke)) return "r";
  const [first] = parse(stroke.d);
  const [dx, dy] = sub(first.segs[first.segs.length - 1].p[3], first.segs[0].p[0]);
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "r" : "l";
  return dy >= 0 ? "d" : "u";
}

export function cut(strokes: readonly Stroke[]): Cut {
  const anew = strokes.filter((stroke) => stroke.anew);
  if (anew.length !== 1) throw new Error("An icon has one stroke that is drawn anew.");
  const drawn = (list: readonly Stroke[]) => list.flatMap(rings).map(write).join("");
  return [drawn(strokes.filter((stroke) => !stroke.anew)), drawn(anew), wayOf(anew[0])];
}
