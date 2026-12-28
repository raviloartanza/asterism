import { describe, expect, it } from "vitest";
import { cloudsAt } from "./time";

describe("the shadows of clouds", () => {
  it("is the same every time it is asked", () => {
    expect(cloudsAt(37, 1440, 900)).toEqual(cloudsAt(37, 1440, 900));
  });

  it("moves one or two clouds across by day, 15 to 25 px a second", () => {
    const at = (time: number) => cloudsAt(time, 1440, 900);
    let most = 0;
    let least = 2;
    for (let time = 0; time < 600; time += 5) {
      const seen = at(time).filter(({ x, rx }) => x + rx > 0 && x - rx < 1440).length;
      most = Math.max(most, seen);
      least = Math.min(least, seen);
    }
    expect([least, most]).toEqual([1, 2]);
    const moved = at(11)[0].x - at(10)[0].x;
    expect(moved).toBeGreaterThanOrEqual(15);
    expect(moved).toBeLessThanOrEqual(25);
  });

  it("sends one cloud above the book and one below on a phone held upright, where the sky is seen", () => {
    // The book stands in the middle there, from near 0.27 of the height to near 0.73.
    const [high, low] = cloudsAt(0, 390, 844).map((cloud) => cloud.y / 844).sort();
    expect(high).toBeLessThan(0.27);
    expect(low).toBeGreaterThan(0.73);
  });
});
