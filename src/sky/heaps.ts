/**
 * The heaped clouds of the day's whirl (docs/ARCHITECTURE.md, The sky by day): how each ring's
 * picture is laid out with them, and where each stands on the window as the ring turns and is
 * drawn in. The painter (scripts/clouds/) paints them where they are laid here, and the sky
 * finds them again, for the rays that break out from behind one and the birds that go from one
 * cloud to another.
 */
import { chance } from "./chance.ts";
import { periodOf, SHEETS, type SheetName } from "./whirl.ts";

export type Towers = {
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

/** The towers of each ring's picture, and the chance they are laid by. */
export const TOWERS: Record<SheetName, Towers & { seed: number }> = {
  near: { seed: 11, columns: 10, rows: 3, width: [0.07, 0.13], tall: [0.95, 1.4], skip: 0.24, lean: 0.3, back: 1 },
  mid: { seed: 23, columns: 14, rows: 3, width: [0.045, 0.085], tall: [0.85, 1.3], skip: 0.36, lean: 0.35, back: 1 },
  far: { seed: 37, columns: 20, rows: 3, width: [0.028, 0.056], tall: [0.7, 1.1], skip: 0.46, lean: 0.4, back: 1 },
};

/** A tower on a picture: the middle of its base, its breadth and height, its lean, and the
    chance it is heaped by. */
export type Tower = { x: number; y: number; w: number; h: number; lean: number; seed: number };

const wrapped = (x: number, round: number) => ((x % round) + round) % round;
const between = ([from, to]: [number, number], at: number) => from + (to - from) * at;

/** Lays the towers on a picture `W` by `H`, taking its chances from `next` in turn. */
export function layTowers(towers: Towers, next: () => number, W: number, H: number): Tower[] {
  const { columns, rows, skip, lean, back } = towers;
  const laid: Tower[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (next() < skip) continue;
      const w = between(towers.width, next() ** 1.4) * W;
      const h = between(towers.tall, next()) * w;
      const x = wrapped(((c - r * back + (next() - 0.5) * 0.55) / columns) * W, W);
      const y = ((r + (next() - 0.5) * 0.8) / rows) * H;
      const own = lean + (next() - 0.5) * 0.3;
      laid.push({ x, y, w, h, lean: own, seed: Math.floor(next() * 1e9) });
    }
  }
  return laid;
}

/** A heaped cloud on its ring's picture: its middle, as shares of the picture round the pole
    and outward, and how broad and tall it is as such shares. */
export type Heap = { u: number; t: number; wide: number; tall: number };

/** A picture is painted at so many pixels a side to each of its own (scripts/clouds/). */
const PAINTED = 2;

const laid = new Map<SheetName, readonly Heap[]>();

/** The heaped clouds of a ring's picture, the same each time. */
export function heapsOf(sheet: SheetName): readonly Heap[] {
  let heaps = laid.get(sheet);
  if (!heaps) {
    const W = SHEETS[sheet].width * PAINTED;
    const H = SHEETS[sheet].height * PAINTED;
    const towers = TOWERS[sheet];
    // Its middle: half way up, and as far aside as it leans by there.
    heaps = layTowers(towers, chance(towers.seed), W, H).map(({ x, y, w, h, lean }) => ({
      u: wrapped(x + 0.45 * lean * h, W) / W,
      t: wrapped(y - 0.45 * h, H) / H,
      wide: w / W,
      tall: h / H,
    }));
    laid.set(sheet, heaps);
  }
  return heaps;
}

/** Where a heap stands: its middle, CSS px, its distance from the pole as ln(distance / eye),
    and half its breadth and height, px. Written over for each. */
export type Spot = { x: number; y: number; v: number; wide: number; tall: number };

export const aSpot = (): Spot => ({ x: 0, y: 0, v: 0, wide: 0, tall: 0 });

/** How a ring stands just now, as its program is told: turns gone round, periods drawn in, and
    how far it is seen aside, px; the turns one run carries it, and the turns a run has carried
    it here. */
export type Stands = { turn: number; drawn: number; asideX: number; asideY: number; carried: number };

const TAU = 2 * Math.PI;

/**
 * Writes into `spot` where the heap of a ring's picture stands, `n` periods out from where its
 * picture begins, the ring standing as `stands` says round the pole at `x`, `y`.
 */
export function spotOf(spot: Spot, sheet: SheetName, heap: Heap, n: number, stands: Stands, x: number, y: number, eye: number) {
  const period = periodOf(sheet);
  const angle = TAU * (heap.u + stands.turn + stands.carried);
  const v = (heap.t + n - stands.drawn) * period;
  const r = eye * Math.exp(v);
  spot.x = x + r * Math.cos(angle) + stands.asideX;
  spot.y = y + r * Math.sin(angle) + stands.asideY;
  spot.v = v;
  spot.wide = (heap.wide * TAU * r) / 2;
  spot.tall = (heap.tall * period * r) / 2;
  return spot;
}
