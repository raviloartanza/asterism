import { describe, expect, it } from "vitest";
import { byProcessor, DAY, dayAfter, LIGHT, NIGHT, nightAfter, sharpOf } from "./quality";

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
  const after = (most: number) => {
    const all = [0];
    while (dayAfter(all[all.length - 1], most) >= 0) all.push(dayAfter(all[all.length - 1], most));
    return all;
  };

  it("give way in the whirl's buffer, then in how often it is drawn, and in nothing one sees", () => {
    for (let at = 1; at < DAY.length - 1; at++) {
      const [more, less] = [DAY[at - 1], DAY[at]];
      expect(less.sharp).toBeLessThanOrEqual(more.sharp);
      expect(less.every).toBeGreaterThanOrEqual(more.every);
      expect(less.ratio).toBeLessThanOrEqual(more.ratio);
      // Nothing of the sky is a step's to take.
      expect(Object.keys(less).sort()).toEqual(["every", "ratio", "sharp"]);
    }
    // The buffer shrinks before anything else is given up, and never past what the eye misses.
    expect(DAY[1]).toEqual({ ...DAY[0], sharp: 1 });
    expect(DAY[2]).toEqual({ ...DAY[1], sharp: DAY[2].sharp });
    expect(Math.min(...DAY.slice(0, -1).map(({ sharp }) => sharp))).toBeGreaterThanOrEqual(0.8);
    expect(Math.max(...DAY.slice(0, -1).map(({ every }) => every))).toBeLessThanOrEqual(3);
  });

  it("draw the whirl finer on a fine screen, as far as the dawn's reads allow", () => {
    // Canvas px to a CSS px: a phone, a laptop of a fine screen, a plain one.
    expect(sharpOf(0, 2)).toBeCloseTo(1.44);
    expect(sharpOf(0, 2.5)).toBe(1.5);
    expect(sharpOf(0, 1.5)).toBeCloseTo(1.08);
    expect(sharpOf(0, 1)).toBe(1);
    expect(sharpOf(1, 2)).toBe(1);
    expect(sharpOf(2, 2)).toBeCloseTo(0.8);
    // Reads to a canvas pixel in a frame: the whirl's 3.4 to a pixel of its buffer, at rest
    // every other frame, and one to lay it on the canvas. The dawn made 1.9 and 2.8.
    for (let ratio = 1.4; ratio <= 2; ratio += 0.02) {
      const share = (sharpOf(0, ratio) / ratio) ** 2;
      expect(0.5 * 3.4 * share + 1).toBeLessThanOrEqual(1.9);
      expect(3.4 * share + 1).toBeLessThanOrEqual(2.8);
    }
  });

  it("try no step that would change nothing on the screen there is", () => {
    expect(after(2)).toEqual([0, 1, 2, 3]);
    expect(after(1.3)).toEqual([0, 2, 3]);
    expect(after(1)).toEqual([0, 2, 3]);
  });

  it("never bring a graphics chip to the still picture, which is the processor's alone", () => {
    expect(DAY[DAY.length - 1].sharp).toBe(0);
    expect(DAY.slice(0, -1).every((step) => step.sharp > 0)).toBe(true);
    let at = 0;
    while (dayAfter(at, 2) >= 0) at = dayAfter(at, 2);
    expect(DAY[at].sharp).toBeGreaterThan(0);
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
