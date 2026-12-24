import { describe, expect, it } from "vitest";
import { budgetFor, createFrameTimes, QUALITY, ratioAt, stepFor } from "./quality";

describe("quality steps (docs/ARCHITECTURE.md)", () => {
  it("gives up pixels first, then depth of field, then shadow size, then small pieces", () => {
    const [best, fewer, noDepth, smallShadow, last] = QUALITY;
    expect(QUALITY).toHaveLength(5);
    expect(fewer.ratio).toBeLessThan(best.ratio);
    expect([fewer.depthOfField, noDepth.depthOfField]).toEqual([true, false]);
    expect(smallShadow.shadow).toBeLessThan(noDepth.shadow);
    expect([smallShadow.small, last.small]).toEqual([true, false]);
    expect(last.idle).toBe(false);
  });

  it("steps down when frames take much longer than the budget, and never past the last", () => {
    expect(stepFor(0, 17, 1000 / 60)).toBe(0);
    expect(stepFor(0, 30, 1000 / 60)).toBe(1);
    expect(stepFor(4, 500, 1000 / 60)).toBe(4);
    // A device that takes a tenth of a second or more for a frame goes straight down.
    expect(stepFor(0, 400, 1000 / 60)).toBe(4);
  });

  it("judges the average of the last frames, once there are enough", () => {
    const times = createFrameTimes(8);
    for (let i = 0; i < 5; i++) times.add(20);
    expect(times.average()).toBeNull();
    times.add(20);
    expect(times.average()).toBe(20);
    for (let i = 0; i < 8; i++) times.add(40);
    expect(times.average()).toBe(40);
    times.clear();
    expect(times.average()).toBeNull();
  });

  it("asks 60 frames a second of a laptop and 30 below it, and less of what only sways", () => {
    expect(budgetFor(1440, true)).toBeCloseTo(1000 / 60);
    expect(budgetFor(390, true)).toBeCloseTo(1000 / 30);
    // Swaying is drawn every other frame: that pace must not count as slow.
    expect(stepFor(0, 34, budgetFor(1440, false))).toBe(0);
    expect(stepFor(0, 60, budgetFor(1440, false))).toBe(1);
  });

  it("draws no finer than the step allows, nor finer than the device", () => {
    // A phone with three pixels to each of the page's draws two of them at best.
    expect(ratioAt(0, 3)).toBe(2);
    expect(ratioAt(1, 3)).toBe(1.5);
    expect(ratioAt(4, 3)).toBe(1);
    expect(ratioAt(0, 1)).toBe(1);
  });
});
