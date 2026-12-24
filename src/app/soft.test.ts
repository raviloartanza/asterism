import { describe, expect, it } from "vitest";
import { blur } from "./soft";

describe("the soft picture of the room", () => {
  it("leaves what is even as it was, to the very edge: no pale rim", () => {
    const pixels = new Uint8ClampedArray(6 * 4 * 4).fill(200);
    blur(pixels, 6, 4);
    expect(new Set(pixels)).toEqual(new Set([200]));
  });

  it("spreads a bright point evenly around it", () => {
    const pixels = new Uint8ClampedArray(7 * 7 * 4);
    const at = (x: number, y: number) => pixels[(y * 7 + x) * 4];
    pixels.fill(255, (3 * 7 + 3) * 4, (3 * 7 + 4) * 4);
    blur(pixels, 7, 7);
    expect([at(2, 3), at(4, 3), at(3, 2), at(3, 4)]).toEqual(Array(4).fill(at(2, 3)));
    expect(at(3, 3)).toBeGreaterThan(at(2, 3));
    expect(at(2, 3)).toBeGreaterThan(at(1, 3));
    expect(at(1, 3)).toBeGreaterThan(0);
  });
});
