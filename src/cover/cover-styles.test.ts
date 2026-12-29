import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(join(__dirname, file), "utf8");
const figure = (found: RegExpExecArray | null) => Number(found?.[1]);

describe("the rings of the stars that wait", () => {
  // A keyframe is told in shares of the round: they have to agree with the tokens' times.
  it("widen and fade within their own time, of a round of sixteen turns", () => {
    const tokens = read("../app/tokens.css");
    const ripple = figure(/--duration-ripple:\s*(\d+)ms/.exec(tokens));
    const turn = figure(/--duration-ripple-turn:\s*(\d+)ms/.exec(tokens));
    expect([ripple, turn]).toEqual([1600, 350]);
    // The widening and the fading each run on a curve of their own, over the same time.
    const styles = read("cover.css");
    const shares = [
      figure(/@keyframes ripple \{[^@]*?([\d.]+)%,\s*100%/.exec(styles)),
      figure(/@keyframes ripple-fade \{[^@]*?([\d.]+)%,\s*100%/.exec(styles)),
    ];
    for (const share of shares) expect(share).toBeCloseTo((ripple / (16 * turn)) * 100, 2);
  });
});
