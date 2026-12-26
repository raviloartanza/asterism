import { describe, expect, it } from "vitest";
import { gapAt } from "./light";

describe("the light from between the pages", () => {
  it("comes out at the fore edge as the cover stirs", () => {
    expect(gapAt(0)).toBe(1);
  });

  it("lies just past the rising cover, where the page under it can be seen", () => {
    const early = gapAt(0.25);
    expect(early).toBeGreaterThan(0.6);
    expect(early).toBeLessThan(0.95);
    expect(gapAt(0.4)).toBeLessThan(early);
  });

  it("lies along the channel once the cover is past upright", () => {
    expect(gapAt(0.5)).toBeCloseTo(0);
    expect(gapAt(1)).toBe(0);
  });
});
