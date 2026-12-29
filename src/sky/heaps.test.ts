import { describe, expect, it } from "vitest";
import { aSpot, heapsOf, spotOf, TOWERS, type Stands } from "./heaps";
import { periodOf } from "./whirl";

const still: Stands = { turn: 0, drawn: 0, asideX: 0, asideY: 0, carried: 0 };

describe("the heaped clouds of a ring", () => {
  it("are its towers, the same each time, their middles on the picture", () => {
    for (const sheet of ["near", "mid", "far"] as const) {
      const heaps = heapsOf(sheet);
      const { columns, rows, width } = TOWERS[sheet];
      expect(heaps.length).toBeGreaterThan(0.3 * columns * rows);
      expect(heaps.length).toBeLessThanOrEqual(columns * rows);
      expect(heapsOf(sheet)).toBe(heaps);
      for (const heap of heaps) {
        for (const share of [heap.u, heap.t]) {
          expect(share).toBeGreaterThanOrEqual(0);
          expect(share).toBeLessThan(1);
        }
        expect(heap.wide).toBeGreaterThanOrEqual(width[0]);
        expect(heap.wide).toBeLessThanOrEqual(width[1]);
      }
    }
  });
});

describe("where a heap stands", () => {
  const heap = { u: 0.25, t: 0.5, wide: 0.05, tall: 0.2 };
  const at = (stands: Partial<Stands> = {}, n = 0) => spotOf(aSpot(), "mid", heap, n, { ...still, ...stands }, 700, 400, 300);

  it("is its place on the picture, round the pole and outward from the eye", () => {
    const spot = at();
    const r = 300 * Math.exp(0.5 * periodOf("mid"));
    // A quarter of a turn: below the pole, since the angle grows clockwise on the screen.
    expect(spot.x).toBeCloseTo(700, 3);
    expect(spot.y).toBeCloseTo(400 + r, 3);
    expect(spot.v).toBeCloseTo(0.5 * periodOf("mid"), 6);
    expect(spot.wide).toBeCloseTo((0.05 * 2 * Math.PI * r) / 2, 3);
    expect(spot.tall).toBeCloseTo((0.2 * periodOf("mid") * r) / 2, 3);
  });

  it("turns with the ring and with a run, is drawn in with it, and is seen aside with it", () => {
    const whole = at();
    expect(at({ turn: 0.25 }).x).toBeLessThan(whole.x - 100);
    expect(at({ carried: 0.25 }).x).toBeCloseTo(at({ turn: 0.25 }).x, 6);
    expect(at({ drawn: 0.1 }).v).toBeCloseTo(whole.v - 0.1 * periodOf("mid"), 6);
    expect(at({ asideX: 12, asideY: -5 }).x).toBeCloseTo(whole.x + 12, 6);
    // Each period outward the same heap comes again, so much farther out.
    expect(at({}, 1).v).toBeCloseTo(whole.v + periodOf("mid"), 6);
  });
});
