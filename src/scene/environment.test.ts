import { Color, DataUtils, EquirectangularReflectionMapping } from "three";
import { describe, expect, it } from "vitest";
import { studio } from "./environment";

const colour = (name: string) =>
  new Color({ gold: "#d9b45f", white: "#ece8df", ivory: "#f1e8d6", midnight: "#0d1d33", dusk: "#4a6390", black: "#14100d", brass: "#9a7440", sunlight: "#fef9df", "day-pale": "#aae1f8", "day-blue": "#53a9ed", "day-deep": "#2f82d6", "cloud-mid": "#c8d9f2", "cloud-shade": "#98adde" }[name] ?? "#808080");

/** The light that comes from a direction: the mean of its three parts. */
function light(texture: ReturnType<typeof studio>, x: number, y: number, z: number) {
  const { data, width, height } = texture.image as { data: Uint16Array; width: number; height: number };
  const length = Math.hypot(x, y, z);
  const u = Math.atan2(z, x) / (2 * Math.PI) + 0.5;
  const v = Math.asin(y / length) / Math.PI + 0.5;
  const at = (Math.min(height - 1, Math.floor(v * height)) * width + (Math.floor(u * width) % width)) * 4;
  return [0, 1, 2].reduce((sum, c) => sum + DataUtils.fromHalfFloat(data[at + c]), 0) / 3;
}

/** The three parts of the light from a direction. */
function hue(texture: ReturnType<typeof studio>, x: number, y: number, z: number) {
  const { data, width, height } = texture.image as { data: Uint16Array; width: number; height: number };
  const length = Math.hypot(x, y, z);
  const u = Math.atan2(z, x) / (2 * Math.PI) + 0.5;
  const v = Math.asin(y / length) / Math.PI + 0.5;
  const at = (Math.min(height - 1, Math.floor(v * height)) * width + (Math.floor(u * width) % width)) * 4;
  return [0, 1, 2].map((c) => DataUtils.fromHalfFloat(data[at + c]));
}

describe("the room that the gold answers to", () => {
  const night = studio(colour, true);
  const day = studio(colour, false);

  it("is a picture all round, made here", () => {
    expect(night.mapping).toBe(EquirectangularReflectionMapping);
    expect(night.image.width).toBe(2 * night.image.height);
  });

  it("has its great soft box up and to the left, before the book", () => {
    for (const room of [night, day]) {
      const box = light(room, -0.52, 0.56, 0.65);
      expect(box).toBeGreaterThan(1.5);
      // Straight ahead it is at its edge or past it, and to the lower right there is little.
      expect(light(room, 0.3, -0.3, 0.9)).toBeLessThan(box / 3);
    }
  });

  it("is noon by day: a white sun behind the book, deep blue overhead, and the clouds' light from below", () => {
    const [sunRed, , sunBlue] = hue(day, 0.1, 0.25, -1);
    // Warmer than it is blue, but no golden hour.
    expect(sunRed).toBeGreaterThan(sunBlue);
    expect(sunRed).toBeLessThan(1.6 * sunBlue);
    const [upRed, , upBlue] = hue(day, -0.2, 1, -0.2);
    expect(upBlue).toBeGreaterThan(1.8 * upRed);
    const [downRed, , downBlue] = hue(day, 0, -1, 0.1);
    expect(downBlue).toBeGreaterThanOrEqual(downRed);
  });

  it("has light behind, which finds the edges and the gilt", () => {
    expect(light(night, 0.45, 0.2, -0.87)).toBeGreaterThan(0.6);
    expect(light(night, -0.35, -0.55, -0.76)).toBeGreaterThan(0.3);
  });

  it("is a paper's warm bounce from below by day, and a dark ground by night", () => {
    expect(light(day, 0, -1, 0.1)).toBeGreaterThan(light(night, 0, -1, 0.1) * 3);
  });
});
