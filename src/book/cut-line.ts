/**
 * The line a visitor draws round something in a photo (DESIGN.md, Photos and Mounts), in the
 * photo's own pixels. It is closed: its last point joins its first. Plain sums.
 */

export type Point = readonly [number, number];

/** A kept line never has more (docs/SECURITY.md, Input Validation). */
export const MAX_CUT_POINTS = 2000;
/** What one line may hold while it is looked through for crossings. */
const MOST_CROSSED = 700;
/** Nearer than this, two points are one. */
const SAME = 1e-6;

/** The area a closed line goes round, positive one way round and negative the other. */
export function areaOf(line: readonly Point[]): number {
  let twice = 0;
  for (let at = 0; at < line.length; at++) {
    const [x, y] = line[at];
    const [u, v] = line[(at + 1) % line.length];
    twice += x * v - u * y;
  }
  return twice / 2;
}

export function boundsOf(line: readonly Point[]) {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const [x, y] of line) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return line.length ? { x: left, y: top, width: right - left, height: bottom - top } : { x: 0, y: 0, width: 0, height: 0 };
}

/** A point put back inside the frame where the hand ran off it. */
export function within([x, y]: Point, frame: { x: number; y: number; width: number; height: number }): Point {
  return [
    Math.min(frame.x + frame.width, Math.max(frame.x, x)),
    Math.min(frame.y + frame.height, Math.max(frame.y, y)),
  ];
}

/** How far a point is from the segment between two others. */
function fromSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const along = length ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
  return Math.hypot(x - ax - along * dx, y - ay - along * dy);
}

/** Douglas and Peucker: the points of a run that stand further than `by` from what is kept. */
function simplified(run: readonly Point[], by: number): Point[] {
  const keep = new Uint8Array(run.length);
  keep[0] = keep[run.length - 1] = 1;
  const spans: [number, number][] = [[0, run.length - 1]];
  while (spans.length) {
    const [from, to] = spans.pop()!;
    let far = by;
    let found = -1;
    for (let at = from + 1; at < to; at++) {
      const off = fromSegment(run[at], run[from], run[to]);
      if (off > far) [far, found] = [off, at];
    }
    if (found < 0) continue;
    keep[found] = 1;
    spans.push([from, found], [found, to]);
  }
  return run.filter((_, at) => keep[at]);
}

/**
 * The closed line with only the points its shape needs: none further than `tolerance` from
 * what is left, and never more than `most`, coarser where it must be.
 */
export function thinned(line: readonly Point[], tolerance: number, most: number): Point[] {
  if (line.length < 4) return [...line];
  // Opened at its first point and at the point furthest from it, and each half simplified.
  let far = 0;
  let furthest = 0;
  line.forEach(([x, y], at) => {
    const off = Math.hypot(x - line[0][0], y - line[0][1]);
    if (off > far) [far, furthest] = [off, at];
  });
  for (let by = tolerance; ; by *= 1.5) {
    const there = simplified(line.slice(0, furthest + 1), by);
    const back = simplified([...line.slice(furthest), line[0]], by);
    const kept = [...there, ...back.slice(1, -1)];
    if (kept.length <= most) return kept;
  }
}

/** Every point of the line, and every point where two of its segments meet or cross. */
function noded(line: readonly Point[]) {
  const points: Point[] = [];
  const known = new Map<string, number>();
  const numberOf = ([x, y]: Point) => {
    const key = `${Math.round(x / SAME)} ${Math.round(y / SAME)}`;
    let number = known.get(key);
    if (number === undefined) {
      known.set(key, (number = points.length));
      points.push([x, y]);
    }
    return number;
  };
  const ends = line.map(numberOf);
  /** For each segment, what lies on it and how far along. */
  const on: [number, number][][] = line.map((_, at) => [
    [0, ends[at]],
    [1, ends[(at + 1) % line.length]],
  ]);
  const boxes = line.map((from, at) => {
    const to = line[(at + 1) % line.length];
    return [Math.min(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[0], to[0]), Math.max(from[1], to[1])];
  });
  /** Puts a point on a segment, if it lies on it between its ends. */
  const take = (segment: number, point: Point) => {
    const from = line[segment];
    const to = line[(segment + 1) % line.length];
    if (fromSegment(point, from, to) > SAME) return;
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const along = ((point[0] - from[0]) * dx + (point[1] - from[1]) * dy) / (dx * dx + dy * dy || 1);
    if (along > SAME && along < 1 - SAME) on[segment].push([along, numberOf(point)]);
  };
  for (let i = 0; i < line.length; i++) {
    for (let j = i + 1; j < line.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a[0] > b[2] + SAME || b[0] > a[2] + SAME || a[1] > b[3] + SAME || b[1] > a[3] + SAME) continue;
      const [p, q] = [line[i], line[(i + 1) % line.length]];
      const [r, s] = [line[j], line[(j + 1) % line.length]];
      // One's end lying on the other, as where a line is traced back along itself.
      take(i, r);
      take(i, s);
      take(j, p);
      take(j, q);
      const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
      if (Math.abs(d) < SAME) continue;
      const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
      const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
      if (t <= SAME || t >= 1 - SAME || u <= SAME || u >= 1 - SAME) continue;
      const number = numberOf([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      on[i].push([t, number]);
      on[j].push([u, number]);
    }
  }
  /** What each point is joined to. */
  const joined = points.map(() => new Set<number>());
  for (const along of on) {
    along.sort((a, b) => a[0] - b[0]);
    for (let at = 1; at < along.length; at++) {
      const [from, to] = [along[at - 1][1], along[at][1]];
      if (from === to) continue;
      joined[from].add(to);
      joined[to].add(from);
    }
  }
  return { points, joined };
}

/** A face without the dead ends it went out along and came back. */
function trimmed(face: number[]) {
  const kept: number[] = [];
  for (const point of face) {
    if (kept.length > 1 && kept[kept.length - 2] === point) kept.pop();
    else kept.push(point);
  }
  // And round the join of its end to its start.
  while (kept.length > 2) {
    if (kept[1] === kept[kept.length - 1]) {
      kept.shift();
      kept.pop();
    } else if (kept[0] === kept[kept.length - 2]) kept.splice(-2);
    else break;
  }
  return kept;
}

/**
 * The largest of the shapes a closed line goes round. A line that does not cross itself is
 * that shape; where it crosses itself, the loops it makes are told apart and the largest is cut.
 */
export function largestShape(drawn: readonly Point[]): Point[] {
  const line = thinned(drawn, 0.25, MOST_CROSSED);
  if (line.length < 3) return line;
  const { points, joined } = noded(line);
  const around = joined.map((others, at) =>
    [...others].sort(
      (a, b) =>
        Math.atan2(points[a][1] - points[at][1], points[a][0] - points[at][0]) -
        Math.atan2(points[b][1] - points[at][1], points[b][0] - points[at][0]),
    ),
  );
  const walked = new Set<string>();
  let largest: Point[] = [];
  let most = 0;
  joined.forEach((others, start) => {
    for (const next of others) {
      if (walked.has(`${start} ${next}`)) continue;
      const face: number[] = [];
      let from = start;
      let to = next;
      while (!walked.has(`${from} ${to}`)) {
        walked.add(`${from} ${to}`);
        face.push(from);
        // The sharpest turn one way: so each walk keeps to one face.
        const ways = around[to];
        const onward = ways[(ways.indexOf(from) + ways.length - 1) % ways.length];
        [from, to] = [to, onward];
      }
      const shape = trimmed(face).map((at) => points[at]);
      // A face walked this way round has a positive area; the ground outside has a negative one.
      const area = areaOf(shape);
      if (area > most) [largest, most] = [shape, area];
    }
  });
  return largest;
}
