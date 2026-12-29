import { describe, expect, it } from "vitest";
import { birdsAt, groupOf, openGap, raysAt, raysLevel, RAYS_LAST } from "./moments";

const MANY = [...Array(2000).keys()];
const gaps = (at: (k: number) => number) => MANY.map((k) => at(k + 1) - at(k));

describe("when the day's moments come", () => {
  it.each([
    ["rays from behind a cloud, one every 20 to 35 s", raysAt, 20, 35],
    ["a group of birds, one every 12 to 25 s", birdsAt, 12, 25],
  ])("%s", (_, at, least, most) => {
    expect(Math.min(...gaps(at))).toBeGreaterThanOrEqual(least);
    expect(Math.max(...gaps(at))).toBeLessThanOrEqual(most);
    // Never at one fixed beat.
    expect(Math.max(...gaps(at)) - Math.min(...gaps(at))).toBeGreaterThan((most - least) / 2);
    expect(at(0)).toBeGreaterThan(2);
    expect(at(0)).toBeLessThan(most);
  });

  it("sends a few birds past behind the open book about every half minute", () => {
    const all = MANY.map(openGap);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(26);
    expect(Math.max(...all)).toBeLessThanOrEqual(34);
  });
});

describe("the rays' moment", () => {
  it("is about nine seconds, two of them to come and three to go", () => {
    expect(RAYS_LAST).toBeGreaterThanOrEqual(8);
    expect(RAYS_LAST).toBeLessThanOrEqual(10);
    expect(raysLevel(-1)).toBe(0);
    expect(raysLevel(0)).toBe(0);
    expect(raysLevel(1)).toBeCloseTo(0.5);
    expect(raysLevel(2)).toBe(1);
    expect(raysLevel(RAYS_LAST - 3)).toBe(1);
    expect(raysLevel(RAYS_LAST - 1.5)).toBeCloseTo(0.5);
    expect(raysLevel(RAYS_LAST)).toBe(0);
    expect(raysLevel(RAYS_LAST + 4)).toBe(0);
  });
});

describe("a group of birds", () => {
  const groups = MANY.map((k) => groupOf(k, false));
  const flocks = groups.flatMap((group, k) => (group.flock ? [k] : []));

  it("is mostly one, two, or three of them, now and then a flock of 12 to 20", () => {
    for (const group of groups) {
      if (group.flock) expect(group.count).toBeGreaterThanOrEqual(12);
      expect(group.count).toBeGreaterThanOrEqual(1);
      expect(group.count).toBeLessThanOrEqual(group.flock ? 20 : 3);
      // 8 to 14 s in sight.
      expect(group.lasts).toBeGreaterThanOrEqual(8);
      expect(group.lasts).toBeLessThanOrEqual(14);
    }
    for (const count of [1, 2, 3]) expect(groups.filter((group) => group.count === count).length).toBeGreaterThan(200);
  });

  it("is a flock about once a minute, never two in a row, and not by one fixed count", () => {
    const apart = flocks.slice(1).map((k, i) => birdsAt(k) - birdsAt(flocks[i]));
    const mean = apart.reduce((sum, gap) => sum + gap, 0) / apart.length;
    expect(mean).toBeGreaterThan(45);
    expect(mean).toBeLessThan(70);
    expect(Math.min(...flocks.slice(1).map((k, i) => k - flocks[i]))).toBeGreaterThan(1);
    expect(new Set(flocks.slice(1).map((k, i) => k - flocks[i])).size).toBeGreaterThan(1);
  });

  it("is a smaller flock on a phone", () => {
    for (const k of flocks) {
      expect(groupOf(k, true).count).toBeGreaterThanOrEqual(8);
      expect(groupOf(k, true).count).toBeLessThanOrEqual(12);
    }
  });
});
