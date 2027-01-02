/**
 * The shape of the die-cut edge round a piece (DESIGN.md, Photos and Mounts): `edge` out from
 * the line everywhere, and rounded into every bay narrower than the edge and its roundness
 * together, as a die cuts. Worked out from distances alone, so that it is the same in every
 * browser, and drawn as a path, so that it is sharp at every size.
 */
import { areaOf, boundsOf, thinned, type Point } from "@/book/cut-line";

/** Cells to the width of the edge: finer than this the eye sees no difference. */
const CELLS = 6;
/** The most cells the longer side is divided into. */
const MOST = 720;
const FAR = 1e9;

type Grid = { nx: number; ny: number; x: number; y: number; cell: number };

/**
 * For every node within `reach` of a segment, how far the nearest segment is. It runs over
 * millions of nodes for one edge: squares are compared, and roots are taken once at the end.
 */
function distances(grid: Grid, segments: readonly (readonly [Point, Point])[], reach: number) {
  const { nx, ny, x, y, cell } = grid;
  const out = new Float32Array(nx * ny).fill(FAR);
  for (const [[ax, ay], [bx, by]] of segments) {
    const dx = bx - ax;
    const dy = by - ay;
    const share = 1 / (dx * dx + dy * dy || 1);
    const left = Math.max(0, Math.floor((Math.min(ax, bx) - reach - x) / cell));
    const right = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + reach - x) / cell));
    const top = Math.max(0, Math.floor((Math.min(ay, by) - reach - y) / cell));
    const bottom = Math.min(ny - 1, Math.ceil((Math.max(ay, by) + reach - y) / cell));
    for (let j = top; j <= bottom; j++) {
      const py = y + j * cell - ay;
      for (let i = left, at = j * nx + left; i <= right; i++, at++) {
        const px = x + i * cell - ax;
        let along = (px * dx + py * dy) * share;
        along = along < 0 ? 0 : along > 1 ? 1 : along;
        const u = px - along * dx;
        const v = py - along * dy;
        const off = u * u + v * v;
        if (off < out[at]) out[at] = off;
      }
    }
  }
  for (let at = 0; at < out.length; at++) if (out[at] < FAR) out[at] = Math.sqrt(out[at]);
  return out;
}

/** The nodes inside a closed line: each of its sides tells the rows it crosses, and no other. */
function insides({ nx, ny, x, y, cell }: Grid, line: readonly Point[]) {
  const out = new Uint8Array(nx * ny);
  const crossings: number[][] = Array.from({ length: ny }, () => []);
  line.forEach(([ax, ay], at) => {
    const [bx, by] = line[(at + 1) % line.length];
    const last = Math.min(ny - 1, Math.ceil((Math.max(ay, by) - y) / cell));
    for (let j = Math.max(0, Math.floor((Math.min(ay, by) - y) / cell)); j <= last; j++) {
      const py = y + j * cell;
      if (ay > py !== by > py) crossings[j].push(ax + ((py - ay) / (by - ay)) * (bx - ax));
    }
  });
  crossings.forEach((row, j) => {
    row.sort((a, b) => a - b);
    for (let pair = 0; pair + 1 < row.length; pair += 2) {
      const from = Math.max(0, Math.ceil((row[pair] - x) / cell));
      const to = Math.min(nx - 1, Math.floor((row[pair + 1] - x) / cell));
      for (let i = from; i <= to; i++) out[j * nx + i] = 1;
    }
  });
  return out;
}

/**
 * The lines along which `value` crosses nought, as loops: round what is at most nought they
 * run clockwise on the screen, round a hole in it the other way.
 */
function contours({ nx, ny, x, y, cell }: Grid, value: Float32Array): Point[][] {
  /** An edge of the grid: twice its node's number, and one more where it runs down. */
  const across = (i: number, j: number) => (j * nx + i) * 2;
  const down = (i: number, j: number) => (j * nx + i) * 2 + 1;
  const next = new Map<number, number>();
  const at = new Map<number, Point>();
  const meet = (edge: number) => {
    if (at.has(edge)) return;
    const node = edge >> 1;
    const other = edge & 1 ? node + nx : node + 1;
    const share = value[node] / (value[node] - value[other]);
    const i = node % nx;
    const j = (node - i) / nx;
    at.set(edge, edge & 1 ? [x + i * cell, y + (j + share) * cell] : [x + (i + share) * cell, y + j * cell]);
  };
  const join = (from: number, to: number) => {
    meet(from);
    meet(to);
    next.set(from, to);
  };
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const tl = value[j * nx + i];
      const tr = value[j * nx + i + 1];
      const br = value[(j + 1) * nx + i + 1];
      const bl = value[(j + 1) * nx + i];
      const which = (tl <= 0 ? 1 : 0) | (tr <= 0 ? 2 : 0) | (br <= 0 ? 4 : 0) | (bl <= 0 ? 8 : 0);
      if (which === 0 || which === 15) continue;
      const t = across(i, j);
      const b = across(i, j + 1);
      const l = down(i, j);
      const r = down(i + 1, j);
      const middle = tl + tr + br + bl <= 0;
      // Two corners opposite one another: the middle says which two of them are one piece.
      if (which === 5) {
        const [first, second] = middle ? [[t, r], [b, l]] : [[t, l], [b, r]];
        join(first[0], first[1]);
        join(second[0], second[1]);
      } else if (which === 10) {
        const [first, second] = middle ? [[l, t], [r, b]] : [[r, t], [l, b]];
        join(first[0], first[1]);
        join(second[0], second[1]);
      } else {
        const way: Record<number, [number, number]> = {
          1: [t, l],
          2: [r, t],
          3: [r, l],
          4: [b, r],
          6: [b, t],
          7: [b, l],
          8: [l, b],
          9: [t, b],
          11: [r, b],
          12: [l, r],
          13: [t, r],
          14: [l, t],
        };
        join(...way[which]);
      }
    }
  }
  const loops: Point[][] = [];
  while (next.size) {
    let [edge] = next.keys();
    const loop: Point[] = [];
    while (next.has(edge)) {
      loop.push(at.get(edge)!);
      const to = next.get(edge)!;
      next.delete(edge);
      edge = to;
    }
    loops.push(loop);
  }
  return loops;
}

const segmentsOf = (loops: readonly (readonly Point[])[]) =>
  loops.flatMap((loop) => loop.map((point, at) => [point, loop[(at + 1) % loop.length]] as const));

/**
 * The outline of the edge round a closed line, in the line's own measure: `edge` wide, and
 * nowhere sharper than `round` where it turns into the piece. Holes are paper too.
 */
export function outlineOf(line: readonly Point[], edge: number, round: number): Point[] {
  if (line.length < 3 || !(edge > 0)) return [];
  const reach = edge + round;
  const bounds = boundsOf(line);
  const longer = Math.max(bounds.width, bounds.height) + reach * 2;
  const cell = Math.max(edge / CELLS, longer / MOST);
  const margin = reach + cell * 3;
  const grid: Grid = {
    cell,
    x: bounds.x - margin,
    y: bounds.y - margin,
    nx: Math.ceil((bounds.width + margin * 2) / cell) + 1,
    ny: Math.ceil((bounds.height + margin * 2) / cell) + 1,
  };
  // Out from the line by the edge and the roundness both.
  const off = distances(grid, segmentsOf([line]), reach + cell * 2);
  const within = insides(grid, line);
  const grown = new Float32Array(off.length);
  for (let i = 0; i < off.length; i++) grown[i] = (within[i] ? -off[i] : off[i]) - reach;
  // And back in by the roundness: what was narrower than twice the two stays filled.
  const back = distances(grid, segmentsOf(contours(grid, grown)), round + cell * 2);
  const shrunk = new Float32Array(off.length);
  for (let i = 0; i < off.length; i++) shrunk[i] = grown[i] <= 0 ? round - back[i] : round + back[i];
  let largest: Point[] = [];
  let most = 0;
  for (const loop of contours(grid, shrunk)) {
    const area = areaOf(loop);
    if (area > most) [largest, most] = [loop, area];
  }
  return thinned(largest, cell * 0.22, 1600);
}
