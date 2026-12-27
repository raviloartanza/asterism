import { describe, expect, it } from "vitest";
import type { Lap } from "./laps";
import { DUST, dust, grain, LAP, packLaps, packStars, STAR } from "./pack";
import { makeTrails, onEveryScreen, shownTrails } from "./trails";

const trails = makeTrails();
const drawn = shownTrails(trails, 1400, 900);

describe("the arrays the graphics card draws from", () => {
  it("has one instance to a star drawn, in its order", () => {
    const made = packStars(trails, drawn, 12);
    expect(made).toHaveLength(drawn.length * STAR);
    drawn.forEach((at, slot) => {
      const star = trails[at];
      const [r, head, sweep, width, strength, hue, wash, seed, pace, depth] = made.subarray(slot * STAR, (slot + 1) * STAR);
      expect([r, head, sweep, width, strength, seed, pace]).toEqual(
        [star.r, star.head, star.sweep, star.width, star.strength, star.seed, star.pace].map((n) => Math.fround(n)),
      );
      expect([hue, wash, depth]).toEqual([star.hue, star.wash ?? -1, star.depth]);
    });
  });

  it("marks the few brightest for a cross, and those the first paint shows", () => {
    const made = packStars(trails, drawn, 12);
    const flags = drawn.map((_, slot) => made[slot * STAR + 11]);
    const crossed = drawn.filter((_, slot) => flags[slot] >= 2);
    expect(crossed).toHaveLength(12);
    const dimmest = Math.min(...crossed.map((at) => trails[at].strength));
    for (const at of drawn) if (!crossed.includes(at)) expect(trails[at].strength).toBeLessThanOrEqual(dimmest);
    const printed = drawn.filter((_, slot) => flags[slot] % 2 === 1);
    expect(printed).toEqual(drawn.filter((at) => onEveryScreen(trails).includes(at)));
  });

  it("writes each running lap at its star's place, and nothing anywhere else", () => {
    const lap = (star: number, over: Partial<Lap> = {}): Lap => ({
      kind: 0,
      star,
      start: 10,
      length: 4,
      tail: 0,
      race: 1,
      until: 14,
      ...over,
    });
    const out = new Float32Array(drawn.length * LAP).fill(7);
    packLaps([lap(drawn[3]), lap(drawn[8], { kind: 1, tail: 1.5 }), lap(2599)], drawn, out);
    expect(Array.from(out.subarray(3 * LAP, 4 * LAP))).toEqual([10, 4, 0, 14]);
    expect(Array.from(out.subarray(8 * LAP, 9 * LAP))).toEqual([10, 4, 1.5, 14]);
    expect(out.reduce((sum, n) => sum + Math.abs(n), 0)).toBeCloseTo(10 + 4 + 14 + 10 + 4 + 1.5 + 14, 5);
  });

  it("scatters the dust within what the window sees, its grains 0.5 to 2 px", () => {
    const made = dust(6000, 1500);
    expect(made).toHaveLength(6000 * DUST);
    for (let at = 0; at < made.length; at += DUST) {
      const [r, turn, size, seed] = made.subarray(at, at + DUST);
      expect(r).toBeGreaterThan(330);
      expect(r).toBeLessThanOrEqual(1500);
      expect(turn).toBeGreaterThanOrEqual(0);
      expect(size).toBeGreaterThanOrEqual(0.5);
      expect(size).toBeLessThanOrEqual(2);
      expect(seed).toBeLessThan(1);
    }
    expect(dust(100, 1500)).toEqual(dust(100, 1500));
    // Any part of the list is the whole of it, thinner: a step of quality takes from the end.
    const inner = (from: number, to: number) => {
      let near = 0;
      for (let at = from; at < to; at++) if (made[at * DUST] < 900) near++;
      return near / (to - from);
    };
    expect(inner(0, 2000)).toBeCloseTo(inner(4000, 6000), 1);
  });

  it("makes its grain of chance the same every time", () => {
    expect(grain(16)).toEqual(grain(16));
    expect(grain(16)).toHaveLength(16 * 16 * 4);
  });
});
