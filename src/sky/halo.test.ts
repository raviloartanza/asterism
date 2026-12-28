import { describe, expect, it } from "vitest";
import { haloAt } from "./halo";

describe("the rainbow halo", () => {
  /** When each showing begins and ends, over an hour, to a tenth of a second. */
  const shown = () => {
    const all: [number, number][] = [];
    let since: number | null = null;
    for (let tenth = 0; tenth <= 36000; tenth++) {
      const on = haloAt(tenth / 10) > 0;
      if (on && since === null) since = tenth / 10;
      if (!on && since !== null) {
        all.push([since, tenth / 10]);
        since = null;
      }
    }
    return all;
  };

  it("is not there as the page arrives, and first comes within a quarter of a minute", () => {
    expect(haloAt(0)).toBe(0);
    expect(shown()[0][0]).toBeLessThan(15);
  });

  it("comes every 45 to 75 s for about 12 s", () => {
    const all = shown();
    expect(all.length).toBeGreaterThan(50);
    for (let at = 0; at < all.length; at++) {
      expect(all[at][1] - all[at][0]).toBeCloseTo(12, 0);
      if (at === 0) continue;
      const gap = all[at][0] - all[at - 1][0];
      expect(gap).toBeGreaterThanOrEqual(45);
      expect(gap).toBeLessThanOrEqual(75);
    }
  });

  it("takes 3 s to come and 4 s to go, and is full between", () => {
    const [from, to] = shown()[0];
    expect(haloAt(from + 1.5)).toBeGreaterThan(0.3);
    expect(haloAt(from + 1.5)).toBeLessThan(0.7);
    expect(haloAt(from + 3.2)).toBe(1);
    expect(haloAt(to - 4.2)).toBe(1);
    expect(haloAt(to - 2)).toBeGreaterThan(0.3);
    expect(haloAt(to - 2)).toBeLessThan(0.7);
  });
});
