import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(__dirname, file), "utf8");
const ms = (styles: string, name: string) => Number(new RegExp(`${name}:\\s*(\\d+)ms`).exec(styles)![1]);

describe("the rings of the stars that wait", () => {
  // A keyframe is told in shares of the round: they have to agree with the tokens' times.
  it("widen and fade within their own time, of a round of sixteen turns", () => {
    const tokens = read("../app/tokens.css");
    const [ripple, turn] = [ms(tokens, "--duration-ripple"), ms(tokens, "--duration-ripple-turn")];
    expect([ripple, turn]).toEqual([1600, 350]);
    // The widening and the fading each run on a curve of their own, over the same time.
    for (const name of ["ripple", "ripple-fade"]) {
      const share = new RegExp(`@keyframes ${name} \\{[^@]*?([\\d.]+)%,\\s*100%`).exec(read("cover.css"));
      expect(Number(share?.[1]), name).toBeCloseTo((ripple / (16 * turn)) * 100, 2);
    }
  });
});
