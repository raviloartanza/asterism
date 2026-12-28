import { describe, expect, it } from "vitest";
import { aGusts, blow, gustShape, GUSTS, readGusts } from "./gust";

/** Each gust running at `now`: where, how old, and how long it lasts. */
function running(gusts: ReturnType<typeof aGusts>, now: number) {
  const into = new Float32Array(GUSTS * 4);
  readGusts(gusts, now, into);
  return Array.from({ length: GUSTS }, (_, at) => [...into.subarray(at * 4, at * 4 + 4)]).filter(([, , age]) => age >= 0);
}

describe("a gust", () => {
  it("opens in half a second and has closed after 4 to 5 s", () => {
    for (let seed = 0; seed < 1; seed += 0.1) {
      const life = 4 + seed;
      expect(gustShape(0, life)).toBe(0);
      expect(gustShape(0.25, life)).toBeGreaterThan(0.2);
      expect(gustShape(0.5, life)).toBe(1);
      expect(gustShape(2, life)).toBe(1);
      expect(gustShape(life, life)).toBe(0);
    }
    const gusts = aGusts();
    blow(gusts, 100, 200, 1000);
    const [[x, y, age, life]] = running(gusts, 2000);
    expect([x, y, age]).toEqual([100, 200, 1]);
    expect(life).toBeGreaterThanOrEqual(4);
    expect(life).toBeLessThanOrEqual(5);
    expect(running(gusts, 1000 + 5001)).toEqual([]);
  });

  it("is one of at most three: a fourth sends the oldest away quickly, never at once", () => {
    const gusts = aGusts();
    const into = new Float32Array(GUSTS * 4);
    const ebb = new Float32Array(GUSTS);
    const at = (now: number) => {
      readGusts(gusts, now, into, undefined, ebb);
      return Array.from({ length: GUSTS }, (_, k) => ({ x: into[k * 4], on: into[k * 4 + 2] >= 0, ebb: ebb[k] }))
        .filter(({ on }) => on)
        .sort((a, b) => a.x - b.x);
    };
    [10, 20, 30, 40].forEach((x, k) => blow(gusts, x, 0, 1000 + k * 100));
    expect(at(1316).map(({ x }) => x)).toEqual([10, 20, 30, 40]);
    expect(at(1316)[0].ebb).toBeGreaterThan(0.95);
    expect(at(1500)[0].ebb).toBeGreaterThan(0.1);
    expect(at(1500)[0].ebb).toBeLessThan(0.9);
    expect(at(1500).slice(1).map(({ ebb }) => ebb)).toEqual([1, 1, 1]);
    expect(at(1800).map(({ x }) => x)).toEqual([20, 30, 40]);
    // Clicks one upon another: never more than three stay, and a new one is always taken.
    for (let k = 0; k < 12; k++) blow(gusts, 100 + k, 0, 2000 + k * 30);
    expect(at(2340).some(({ x }) => x === 111)).toBe(true);
    expect(at(2900).map(({ x }) => x)).toEqual([109, 110, 111]);
  });

  it("is as broad as it was blown: a tap's is narrower than a click's", () => {
    const gusts = aGusts();
    const [into, across] = [new Float32Array(GUSTS * 4), new Float32Array(GUSTS)];
    blow(gusts, 0, 0, 0);
    blow(gusts, 0, 0, 0, 180);
    readGusts(gusts, 100, into, across);
    expect([...across]).toEqual([240, 180, 240, 240]);
  });

  it("says whether any still runs", () => {
    const gusts = aGusts();
    const into = new Float32Array(GUSTS * 4);
    expect(readGusts(gusts, 0, into)).toBe(false);
    blow(gusts, 0, 0, 0);
    expect(readGusts(gusts, 100, into)).toBe(true);
    expect(readGusts(gusts, 6000, into)).toBe(false);
  });
});
