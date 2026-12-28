import { describe, expect, it } from "vitest";
import { aGusts, blow, GUSTS, readGusts } from "./gust";
import { aStirred } from "./hand";
import { MOST_SEEDS, placeSeeds, SEED, seedsFor } from "./seeds";

const VIEW = { x: 720, y: 420, scale: 0.612, width: 1440, height: 900 };
const still = () => new Float32Array(GUSTS * 4).fill(-1);

type Seed = { x: number; y: number; turn: number; size: number; kind: number; soft: number; alpha: number };
function read(data: Float32Array, count: number): Seed[] {
  return Array.from({ length: count }, (_, at) => {
    const [x, y, turn, size, kind, soft, alpha] = data.subarray(at * SEED, at * SEED + SEED);
    return { x, y, turn, size, kind, soft, alpha };
  });
}
function seeds(time: number, { touch = false, hand = aStirred(), gusts = still() } = {}) {
  const data = new Float32Array(MOST_SEEDS * SEED);
  return read(data, placeSeeds(data, time, VIEW, seedsFor(touch), hand, gusts));
}

describe("the dandelion seeds", () => {
  it("are about 20 on a laptop and 10 on a tablet or a phone, 14 to 60 px", () => {
    expect(seeds(3)).toHaveLength(20);
    expect(seeds(3, { touch: true })).toHaveLength(10);
    for (const seed of seeds(3)) {
      expect(seed.size).toBeGreaterThanOrEqual(14);
      expect(seed.size).toBeLessThanOrEqual(60);
    }
    // The nearest ones are soft.
    const all = seeds(3);
    const [small, large] = [all.filter((s) => s.size < 30), all.filter((s) => s.size > 40)];
    expect(Math.max(...small.map((s) => s.soft))).toBeLessThan(Math.min(...large.map((s) => s.soft)));
  });

  it("thin out one by one as fewer are wanted, never at once", () => {
    const data = new Float32Array(MOST_SEEDS * SEED);
    const some = read(data, placeSeeds(data, 3, VIEW, 17.5, aStirred(), still()));
    expect(some).toHaveLength(18);
    expect(some[17].alpha).toBeCloseTo(some[16].alpha / 2);
  });

  it("float past clockwise, each its own way", () => {
    const [before, after] = [seeds(30), seeds(32)];
    const turned = before.map((seed, at) => {
      const [a, b] = [Math.atan2(seed.y - VIEW.y, seed.x - VIEW.x), Math.atan2(after[at].y - VIEW.y, after[at].x - VIEW.x)];
      return ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    });
    for (const angle of turned) expect(angle).toBeGreaterThan(0);
    expect(Math.max(...turned) - Math.min(...turned)).toBeGreaterThan(0.01);
  });

  it("are blown aside by a pointer within 160 px", () => {
    const calm = seeds(8);
    const near = calm[4];
    const hand = aStirred();
    hand.wake.set([near.x - 40, near.y, 0, 0]);
    hand.glow[0] = 1;
    const blown = seeds(8, { hand })[4];
    expect(blown.x - near.x).toBeGreaterThan(15);
    // One far from it stays.
    const far = calm.findIndex((s) => Math.hypot(s.x - near.x, s.y - near.y) > 300);
    expect(seeds(8, { hand })[far].x).toBeCloseTo(calm[far].x, 3);
  });

  it("are joined by 6 to 10 more at a click, which drift out of sight", () => {
    const gusts = aGusts();
    const into = new Float32Array(GUSTS * 4);
    blow(gusts, 300, 300, 0);
    readGusts(gusts, 300, into);
    const sent = seeds(5, { gusts: into }).slice(20);
    expect(sent.length).toBeGreaterThanOrEqual(6);
    expect(sent.length).toBeLessThanOrEqual(10);
    for (const seed of sent) expect(Math.hypot(seed.x - 300, seed.y - 300)).toBeLessThan(80);
    readGusts(gusts, 3500, into);
    const later = seeds(8, { gusts: into }).slice(20);
    for (const seed of later) expect(Math.hypot(seed.x - 300, seed.y - 300)).toBeGreaterThan(60);
    readGusts(gusts, 20000, into);
    expect(seeds(25, { gusts: into })).toHaveLength(20);
  });
});
