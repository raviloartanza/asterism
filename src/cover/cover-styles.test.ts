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

describe("the book by day", () => {
  const tokens = read("../app/tokens.css");
  const styles = read("cover.css");
  const oklch = (name: string) => {
    const [, written] = tokens.split(`--color-${name}: oklch(`);
    return written.slice(0, written.indexOf(")")).split(" ").map(Number);
  };
  /** How light an oklch colour is to the eye, as contrast is reckoned (WCAG). */
  const luminance = ([L, C, h]: number[]) => {
    const [a, b] = [C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
    const [l, m, s] = [
      L + 0.3963377774 * a + 0.2158037573 * b,
      L - 0.1055613458 * a - 0.0638541728 * b,
      L - 0.0894841775 * a - 1.291485548 * b,
    ].map((v) => v ** 3);
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((v) => Math.min(1, Math.max(0, v)));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };

  it("is bound in the day's leather as DESIGN.md gives it", () => {
    const [, written] = /\| `leather-day` \| `oklch\(([^)]+)\)` \|/.exec(read("../../DESIGN.md"))!;
    expect(oklch("leather-day")).toEqual(written.split(" ").map(Number));
  });

  it("wears a paler gold, still gold and no cream, well clear of that leather", () => {
    const [gold, pale] = [oklch("gold"), oklch("gold-day")];
    expect(pale[0]).toBeGreaterThan(gold[0] + 0.05);
    expect(pale[1]).toBeGreaterThanOrEqual(0.09);
    expect(Math.abs(pale[2] - gold[2])).toBeLessThanOrEqual(8);
    expect((luminance(pale) + 0.05) / (luminance(oklch("leather-day")) + 0.05)).toBeGreaterThanOrEqual(4);
  });

  it("is drawn in that gold wherever it is foil: its stops, its line, and its title", () => {
    for (const stop of [0, 1, 2, 3]) {
      const from = styles.indexOf(`.foil-stop-${stop} {`);
      const rule = styles.slice(from, styles.indexOf("}", from));
      expect(rule).toContain("--color-gold-day");
    }
    expect(/\.line-gold \{[^}]*\}/.exec(styles)![0]).toContain("--color-gold-day");
    const title = /\.closed-book-title \[data-line\] \{[^}]*\}/.exec(styles)![0];
    expect(title.match(/--color-gold-day/g)!.length).toBeGreaterThanOrEqual(4);
  });
});
