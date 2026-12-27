/**
 * The star trails (DESIGN.md, Effects): arcs about the pole, each the way one star has gone
 * over a night's exposure, the star at its leading end. One list for both drawings of the
 * sky: scripts/draw-chart.mts writes it into the first paint, and the canvas moves it, so that
 * the second takes the first's place without a step. Seeded: the same sky every time.
 *
 * Measured in the chart's units, the pole at 0 0 and 1000 units to the closed book's height;
 * angles as the screen has them, so that a growing angle turns clockwise. Runs in Node too,
 * which is why the import names its file.
 */
import { chance } from "./chance.ts";

export type Trail = {
  /** How far from the pole. */
  r: number;
  /** Where its star stands before the sky has turned, radians. */
  head: number;
  /** How far it reaches back from the star, radians. */
  sweep: number;
  /** CSS px. */
  width: number;
  /** Its share of the colour's strength, at the head. */
  strength: number;
  depth: 0 | 1 | 2;
  /** Gold by night and brass by day; else silver and black. */
  gold: boolean;
  /** By day, a wash of a map colour laid along it. */
  wash: 0 | 1 | 2 | 3 | null;
  /** Its star is cut with four rays; else it is a dot. */
  spark: boolean;
  /** Which screens show it (`shownOn`). */
  tier: 0 | 1 | 2;
};

export type Device = "laptop" | "tablet" | "phone";

/**
 * A tablet sees the least of the chart, so it needs the most of it; a phone's tall window the
 * least. A trail of tier 0 is on every screen, of 1 on a tablet and a laptop, of 2 on a tablet.
 */
export const shownOn = ({ tier }: Trail, device: Device) => tier <= (device === "tablet" ? 2 : device === "laptop" ? 1 : 0);

/**
 * Rings of the sky by distance from the pole: how many trails to a million square units, and
 * of them which share is on every screen, and which on a laptop too. Nearer than the first,
 * the closed book hides all. Beyond the last but one, only very wide and very low windows.
 */
const RINGS = [
  { from: 390, to: 920, density: 133, tiers: [0.55, 0.66] },
  { from: 920, to: 1470, density: 84, tiers: [0.82, 1] },
  { from: 1470, to: 1900, density: 46, tiers: [0.82, 1] },
];
/** Trails nearer to one another than this never meet. */
const GAP = 10;
/** The least a band of one depth is wide; between it and twice that. */
const BAND = 30;
/** The angle kept clear between two trails of a band, one behind the other, radians. */
const APART = 0.07;
const TURN = 2 * Math.PI;
const degrees = (n: number) => (n * Math.PI) / 180;

/** Whether the angle from one head back to another lies within either trail. */
const overlaps = (head: number, sweep: number, other: Trail) => {
  const between = (((head - other.head) % TURN) + TURN) % TURN;
  return between <= sweep + APART || TURN - between <= other.sweep + APART;
};

/** The middle of a trail, where it is judged how crowded its place is. */
const middle = (r: number, head: number, sweep: number) =>
  [r * Math.cos(head - sweep / 2), r * Math.sin(head - sweep / 2)] as const;

export function makeTrails(): Trail[] {
  const next = chance(1826);
  const made: Trail[] = [];
  const middles: (readonly [number, number])[] = [];
  /** Where each band's trails start in the list. */
  const starts: number[] = [];
  let depths: (0 | 1 | 2)[] = [];
  let depth: 0 | 1 | 2 = 0;
  let owed = 0;
  let goldAt = 0;
  let washAt = 0;

  for (const { from, to, density, tiers } of RINGS) {
    let low = from;
    while (low < to) {
      const high = to - low < 2 * BAND ? to : low + BAND * (1 + next());
      // Each band turns with one depth, and no two beside one another with the same.
      if (!depths.length) {
        depths = [0, 1, 2];
        for (let at = 2; at > 0; at--) {
          const other = Math.floor(next() * (at + 1));
          [depths[at], depths[other]] = [depths[other], depths[at]];
        }
        if (depths[0] === depth) depths.reverse();
      }
      depth = depths.shift()!;
      const first = made.length;
      starts.push(first);
      const near = starts[Math.max(0, starts.length - 3)];

      owed += (density * Math.PI * (high * high - low * low)) / 1e6;
      for (; owed >= 1; owed--) {
        // The emptiest of a few places: spread evenly, without the look of a grid.
        let best: { r: number; head: number; sweep: number; room: number } | null = null;
        for (let attempt = 0; attempt < 40 && (attempt < 12 || !best); attempt++) {
          const r = low + GAP / 2 + next() * (high - low - GAP);
          const head = next() * TURN;
          const sweep = degrees(15 + 55 * next() ** 1.15);
          let free = true;
          for (let at = first; free && at < made.length; at++)
            if (Math.abs(made[at].r - r) < GAP && overlaps(head, sweep, made[at])) free = false;
          if (!free) continue;
          const [x, y] = middle(r, head, sweep);
          let room = Infinity;
          for (let at = near; at < made.length; at++)
            room = Math.min(room, (middles[at][0] - x) ** 2 + (middles[at][1] - y) ** 2);
          if (!best || room > best.room) best = { r, head, sweep, room };
        }
        if (!best) continue;
        const { r, head, sweep } = best;

        const index = made.length;
        // One of each five is gold, and one of each eight has a wash.
        if (index % 5 === 0) goldAt = index + Math.floor(next() * 5);
        if (index % 8 === 0) washAt = index + Math.floor(next() * 8);
        // Many faint and few bright, as stars are.
        const strength = 0.24 + 0.76 * next() ** 2.4;
        const share = (index * 0.618034 + 0.1) % 1;
        made.push({
          r,
          head,
          sweep,
          width: Math.min(2, Math.max(1, 0.95 + 0.9 * strength + (next() - 0.5) * 0.3)),
          strength,
          depth,
          gold: index === goldAt,
          wash: index === washAt ? (Math.floor(next() * 4) as 0 | 1 | 2 | 3) : null,
          spark: strength > 0.82,
          tier: share < tiers[0] ? 0 : share < tiers[1] ? 1 : 2,
        });
        middles.push(middle(r, head, sweep));
      }
      low = high;
    }
  }
  return made;
}
