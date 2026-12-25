import { describe, expect, it } from "vitest";
import { budgetFor, QUALITY, ratioAt, stepFor } from "./quality";

describe("quality steps (docs/ARCHITECTURE.md)", () => {
  it("gives up pixels first, then shadow size", () => {
    expect(QUALITY.map(({ ratio }) => ratio)).toEqual([2, 1.5, 1, 1, 1]);
    expect(QUALITY.map(({ shadow }) => shadow)).toEqual([2048, 2048, 2048, 1024, 512]);
  });

  it("steps down when frames take much longer than the budget, and never past the last", () => {
    expect(stepFor(0, 17, 1000 / 60)).toBe(0);
    expect(stepFor(0, 30, 1000 / 60)).toBe(1);
    expect(stepFor(4, 500, 1000 / 60)).toBe(4);
    // A device that takes a tenth of a second or more for a frame goes straight down.
    expect(stepFor(0, 400, 1000 / 60)).toBe(4);
  });

  it("asks 60 frames a second of a laptop and 30 below it", () => {
    expect(budgetFor(1440)).toBeCloseTo(1000 / 60);
    expect(budgetFor(390)).toBeCloseTo(1000 / 30);
  });

  it("draws no finer than the step allows, nor finer than the device", () => {
    // A phone with three pixels to each of the page's draws two of them at best.
    expect(ratioAt(0, 3)).toBe(2);
    expect(ratioAt(1, 3)).toBe(1.5);
    expect(ratioAt(4, 3)).toBe(1);
    expect(ratioAt(0, 1)).toBe(1);
  });
});
