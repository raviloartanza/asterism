/**
 * What the day's clouds are made from (DESIGN.md, Effects: Clouds, High streaks, Sun and
 * rays). Noise alone makes a wallpaper, so the sky is composed: every cloud is put where it is
 * to stand, as a heap of soft puffs, and between them are the calm gaps. The graphics card
 * then tears their edges, gives them their lumps and lights them, once (day-shaders.ts).
 * Measured in the chart's units, the pole at 0 0, angles as the screen has them. Plain
 * arithmetic, the same every time.
 */
import { chance } from "./chance.ts";

/** The clouds' pictures reach this far from the pole to each side, chart units. */
export const EXTENT = 1500;
/** Numbers to a puff: its middle, its two half-axes, its turn, and its weight. */
export const PUFF = 6;
/** The streaks' picture runs from the first to the second of these distances. */
export const STREAKS_FROM = 260;
export const STREAKS_TO = 1500;
/** Numbers to a streak (day-shaders.ts). */
export const STREAK = 12;
/** The rays round the sun, as a row of so many shares of a turn. */
export const RAY_STEPS = 1024;

const TAU = 2 * Math.PI;
const DEG = Math.PI / 180;

/** Where each heap of the low clouds stands: chart units from the sun, half its size, and how
    far it is drawn out the way round. Spread so that whichever way they have turned, a window
    wide or tall holds a few, of unlike sizes, with calm sky between. */
const HEAPS = [
  [-830, 320, 280, 1.3],
  [690, -560, 230, 1.6],
  [1060, 430, 170, 1.2],
  [-400, -760, 190, 1.9],
  [240, 860, 160, 1.4],
  [-1340, -360, 250, 1.5],
  [170, -1240, 260, 1.2],
  [-520, 1090, 240, 1.7],
  [600, 610, 95, 1.8],
  [-660, -300, 80, 2.2],
  [1330, -180, 200, 1.4],
  [-120, -600, 62, 2.6],
] as const;

/** The fields of small clouds in rows, at the middle height: degrees, distance, half their size,
    and how their rows lie against the way round. */
const FIELDS = [
  [103, 650, 235, 0.35],
  [-163, 700, 215, -0.25],
  [-6, 720, 175, 0.5],
  [-101, 560, 165, 0.15],
  [47, 1150, 275, -0.4],
  [-57, 1320, 250, 0.3],
  [215, 960, 205, 0.55],
] as const;

/** The thin veils high up: degrees, distance, half-length, half-breadth, and how their hairs
    lie against the way round: the wind up there does not keep to the sun's circles. */
const VEILS = [
  [-68, 760, 520, 210, 1.1],
  [38, 900, 560, 240, -0.8],
  [168, 1000, 600, 250, 0.9],
  [252, 560, 360, 170, -1.2],
  [-18, 1280, 520, 260, 0.75],
  [112, 470, 380, 160, -0.6],
] as const;
export const VEIL_COUNT = VEILS.length;

/** The veils for the graphics card: each its middle and the way its hairs lie, and its half
    length and breadth. */
export function composeVeils() {
  const at = new Float32Array(VEILS.length * 4);
  const size = new Float32Array(VEILS.length * 2);
  VEILS.forEach(([degrees, away, length, breadth, tilt], index) => {
    const angle = degrees * DEG;
    const way = angle + Math.PI / 2 + tilt;
    at.set([away * Math.cos(angle), away * Math.sin(angle), Math.cos(way), Math.sin(way)], index * 4);
    size.set([length, breadth], index * 2);
  });
  return { at, size };
}

/** The puffs of the low (0) or middle (1) clouds. */
export function composePuffs(layer: 0 | 1): Float32Array {
  const next = chance(6007 + layer * 101);
  const puffs: number[] = [];
  const add = (x: number, y: number, rx: number, ry: number, turn: number, weight: number) =>
    void puffs.push(x, y, rx, ry, turn, weight);

  if (layer === 0) {
    for (const [cx, cy, size, drawn] of HEAPS) {
      const angle = Math.atan2(cy, cx);
      // Drawn out the way the wind goes, which is round the sun.
      const [tx, ty, nx, ny] = [-Math.sin(angle), Math.cos(angle), Math.cos(angle), Math.sin(angle)];
      const at = (along: number, across: number) => [cx + tx * along * size + nx * across * size, cy + ty * along * size + ny * across * size];
      const ring = (count: number, from: number, to: number, radius: number, spread: number, weight: number) => {
        for (let k = 0; k < count; k++) {
          const round = ((k + next() * 0.8) / count) * TAU;
          const out = from + (to - from) * next();
          const [x, y] = at(Math.cos(round) * out * drawn, Math.sin(round) * out * 0.66);
          const r = size * (radius + spread * next());
          add(x, y, r, r * (0.74 + 0.3 * next()), angle + Math.PI / 2 + (next() - 0.5) * 0.4, weight);
        }
      };
      // A wide thin skirt of vapour round it all, which the noise tears into wisps.
      add(cx, cy, size * drawn * 1.45, size * 1.05, angle + Math.PI / 2, 0.16);
      ring(5, 0, 0.3, 0.42, 0.16, 0.3);
      ring(11, 0.3, 0.72, 0.22, 0.14, 0.24);
      ring(16, 0.7, 1.05, 0.11, 0.1, 0.2);
      // A few wisps drawn off it, ahead and behind.
      for (let k = 0; k < 5; k++) {
        const [x, y] = at((next() < 0.5 ? -1 : 1) * drawn * (0.85 + 0.55 * next()), (next() - 0.5) * 0.8);
        const r = size * (0.1 + 0.1 * next());
        add(x, y, r * 3.6, r * 0.55, angle + Math.PI / 2 + (next() - 0.5) * 0.4, 0.2);
      }
    }
  } else {
    for (const [degrees, away, size, tilt] of FIELDS) {
      const angle = degrees * DEG;
      const [cx, cy] = [away * Math.cos(angle), away * Math.sin(angle)];
      const row = angle + Math.PI / 2 + tilt;
      const [ax, ay, bx, by] = [Math.cos(row), Math.sin(row), -Math.sin(row), Math.cos(row)];
      const [along, across] = [40, 52];
      for (let i = -Math.ceil((size * 1.5) / along); i <= Math.ceil((size * 1.5) / along); i++)
        for (let j = -Math.ceil(size / across); j <= Math.ceil(size / across); j++) {
          // Rows that ripple, as a mackerel sky's do, thinning toward the field's edge.
          const u = i * along + (next() - 0.5) * 22;
          const v = j * across + 24 * Math.sin(u / 118 + j * 1.7) + (next() - 0.5) * 13;
          const edge = 1 - Math.hypot(u / (size * 1.5), v / size);
          const skip = next();
          if (edge <= 0.05 || skip < 0.1) continue;
          const r = (13 + 20 * Math.min(1, edge * 1.4)) * (0.65 + 0.7 * next());
          add(cx + ax * u + bx * v, cy + ay * u + by * v, r * (1.15 + 0.5 * next()), r * 0.9, row + (next() - 0.5) * 0.4, 0.3 + 0.26 * edge);
        }
    }
  }
  return new Float32Array(puffs);
}

/** The streaks of ice cloud, `count` of them, in sheaves with calm between: each its first
    angle, how far round it reaches, its distance, how that drifts along it, its breadth, its
    strength, which of the two heights, a seed, how its end hooks, its wobble and two spare. */
export function composeStreaks(count: number): Float32Array {
  const SHEAVES = 11;
  const next = chance(3319);
  const sheaves = Array.from({ length: SHEAVES }, (_, at) => ({
    // Round by the golden angle, so that any front of the list is spread all round.
    angle: at * 2.39996 + next() * 0.5,
    away: 430 + 930 * ((at * 0.618034 + 0.2 * next()) % 1),
    // How long, in chart units.
    long: 520 + 520 * next(),
    // Each combed across the circles its own way, inward or out, so that they never read as
    // the rings of a whirlpool.
    pitch: (at % 3 === 0 ? -1 : 1) * (0.34 + 0.46 * next()),
    broad: next(),
    height: at % 2,
  }));
  const made = new Float32Array(count * STREAK);
  for (let at = 0; at < count; at++) {
    const sheaf = sheaves[at % SHEAVES];
    const nth = Math.floor(at / SHEAVES);
    // The first few of a sheaf are its broad ones, the rest hairs beside them.
    const broad = nth < 2 ? 0.5 + 0.5 * next() : next() ** 2;
    const away = sheaf.away + (next() - 0.5) * 170 + ((nth % 7) - 3) * 14;
    const long = sheaf.long * (0.55 + 0.75 * next());
    const span = Math.max(40 * DEG, Math.min(160 * DEG, long / away));
    const width = (8 + 70 * broad * (0.45 + 0.55 * sheaf.broad)) * (nth < 2 ? 1 : 0.55);
    made.set(
      [
        sheaf.angle + (next() - 0.5) * 0.4 + nth * 0.035,
        span,
        away,
        sheaf.pitch * away * span + (next() - 0.5) * 50,
        Math.max(7, Math.min(70, width)),
        // Most are faint; a few stand out.
        0.08 + 0.42 * next() ** 2.4 * (broad > 0.5 ? 1 : 0.8),
        sheaf.height,
        next(),
        (next() - 0.3) * 90,
        4 + 12 * next(),
        0,
        0,
      ],
      at * STREAK,
    );
  }
  return made;
}

/** The rays: sixteen, no two of one width, as their strength round one turn. */
export function composeRays(): Uint8Array {
  const next = chance(911);
  const rays = Array.from({ length: 16 }, (_, at) => ({
    at: ((at + 0.15 + 0.7 * next()) / 16) * TAU,
    wide: (3 + 0.6 * at + next()) * DEG,
    strong: 0.45 + 0.55 * next(),
  }));
  const row = new Uint8Array(RAY_STEPS);
  for (let step = 0; step < RAY_STEPS; step++) {
    const angle = (step / RAY_STEPS) * TAU;
    let light = 0;
    for (const ray of rays) {
      const off = Math.abs(((angle - ray.at + 3 * Math.PI) % TAU) - Math.PI) / ray.wide;
      light += ray.strong * Math.exp(-off * off);
    }
    row[step] = Math.min(255, Math.round(light * 255));
  }
  return row;
}
