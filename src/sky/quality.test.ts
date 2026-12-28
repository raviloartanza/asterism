import { describe, expect, it } from "vitest";
import { byProcessor, DAY, dayAfter, LIGHT, NIGHT, nightAfter } from "./quality";

describe("the night's steps on a graphics chip", () => {
  it("take away no haze, no dust, and no stars", () => {
    expect(NIGHT[0]).toMatchObject({ dust: 1, stars: 900 });
    for (const step of NIGHT) {
      expect(step.small).toBeGreaterThan(0);
      expect(step.dust).toBe(NIGHT[0].dust);
      expect(step.stars).toBe(NIGHT[0].stars);
    }
  });

  it("give way in the haze's buffer, then in how often it is drawn, and last in pixels", () => {
    const [least, rarest] = [NIGHT[NIGHT.length - 1].small, NIGHT[NIGHT.length - 1].every];
    for (let at = 1; at < NIGHT.length; at++) {
      const [more, less] = [NIGHT[at - 1], NIGHT[at]];
      expect(less.small).toBeGreaterThanOrEqual(more.small);
      expect(less.every).toBeGreaterThanOrEqual(more.every);
      expect(less.ratio).toBeLessThanOrEqual(more.ratio);
      // Each is a step: something of it is less.
      expect(less).not.toEqual(more);
      if (less.every > NIGHT[0].every) expect(less.small).toBe(least);
      if (less.ratio < NIGHT[0].ratio) expect([less.small, less.every]).toEqual([least, rarest]);
    }
  });

  it("pass over those that would change nothing on this screen", () => {
    const whole = NIGHT.findLastIndex((step) => step.ratio === NIGHT[0].ratio);
    expect(nightAfter(0, 2)).toBe(1);
    // A screen of one pixel to a CSS px has no pixels to give.
    expect(nightAfter(whole, 1)).toBe(-1);
    expect(nightAfter(whole, 2)).toBe(whole + 1);
    expect(nightAfter(NIGHT.length - 1, 2)).toBe(-1);
  });
});

describe("the day's steps", () => {
  it("give way in the whirl's buffer, then in how often it is drawn, and in nothing one sees", () => {
    for (let at = 1; at < DAY.length - 1; at++) {
      const [more, less] = [DAY[at - 1], DAY[at]];
      expect(less.soft).toBeGreaterThanOrEqual(more.soft);
      expect(less.every).toBeGreaterThanOrEqual(more.every);
      expect(less.ratio).toBeLessThanOrEqual(more.ratio);
      // Nothing of the sky is a step's to take.
      expect(Object.keys(less).sort()).toEqual(["every", "ratio", "soft"]);
    }
    // The buffer shrinks before anything else is given up, and never past what the eye misses.
    expect(DAY[1]).toEqual({ ...DAY[0], soft: DAY[1].soft });
    expect(DAY[1].soft).toBeGreaterThan(DAY[0].soft);
    expect(Math.max(...DAY.map(({ soft }) => soft))).toBeLessThanOrEqual(1.25);
    expect(Math.max(...DAY.slice(0, -1).map(({ every }) => every))).toBeLessThanOrEqual(3);
  });

  it("never bring a graphics chip to the still picture, which is the processor's alone", () => {
    expect(DAY[DAY.length - 1].soft).toBe(0);
    expect(DAY.slice(0, -1).every((step) => step.soft > 0)).toBe(true);
    let at = 0;
    while (dayAfter(at) >= 0) at = dayAfter(at);
    expect(DAY[at].soft).toBeGreaterThan(0);
    expect(at).toBe(DAY.length - 2);
  });
});

describe("where the processor does the drawing", () => {
  it("has a lighter sky of its own, which is no step of a graphics chip's", () => {
    expect(LIGHT).toMatchObject({ small: 0, ratio: 1, dust: 0.3, stars: 350 });
    expect(NIGHT).not.toContainEqual(LIGHT);
  });

  it.each([
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "Microsoft Basic Render Driver Software",
  ])("is known by its name: %s", (renderer) => {
    expect(byProcessor(renderer)).toBe(true);
  });

  it.each(["ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)", "Mali-G78", "Apple GPU", ""])(
    "is not a graphics chip, nor where the browser will not say: %s",
    (renderer) => {
      expect(byProcessor(renderer)).toBe(false);
    },
  );
});
