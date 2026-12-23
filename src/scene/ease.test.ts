import { describe, expect, it } from "vitest";
import { bezier, durationOf, easeOf } from "./ease";

describe("motion tokens read by the scene", () => {
  it("reads a duration in milliseconds or seconds", () => {
    expect(durationOf(" 700ms")).toBe(700);
    expect(durationOf("1.2s")).toBe(1200);
  });

  it("follows a cubic-bezier as CSS does", () => {
    const linear = bezier(0, 0, 1, 1);
    expect(linear(0.3)).toBeCloseTo(0.3, 5);
    const out = easeOf("cubic-bezier(0.22, 0.7, 0.25, 1)");
    expect(out(0)).toBe(0);
    expect(out(1)).toBe(1);
    // Eases out: well over halfway at half the time, and never backwards.
    expect(out(0.5)).toBeGreaterThan(0.8);
    let last = 0;
    for (let t = 0; t <= 1; t += 0.01) {
      expect(out(t)).toBeGreaterThanOrEqual(last - 1e-9);
      last = out(t);
    }
  });

  it("falls back to a straight line for what it cannot read", () => {
    expect(easeOf("")(0.4)).toBeCloseTo(0.4, 5);
    expect(durationOf("")).toBe(0);
  });
});
