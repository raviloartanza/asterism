import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { paleAt, strangersGap, SUNRISE, turnSun } from "./sun";

describe("a sunrise and a sunset", () => {
  it("takes 2 s from one sky to the other", () => {
    expect(SUNRISE).toBe(2000);
    expect(turnSun(0, 1, 1000)).toBeCloseTo(0.5);
    expect(turnSun(0, 1, 2000)).toBe(1);
    expect(turnSun(1, 0, 2000)).toBe(0);
  });

  it("turns round from where it stands, without a jump", () => {
    let p = 0;
    for (let at = 0; at < 50; at++) p = turnSun(p, 1, 16);
    expect(p).toBeCloseTo(0.4);
    const turned = turnSun(p, 0, 16);
    expect(turned).toBeCloseTo(0.392);
    let back = p;
    for (let at = 0; at < 50; at++) back = turnSun(back, 0, 16);
    expect(back).toBe(0);
  });

  it("pales the stars from the middle outward, the faint ones first", () => {
    expect(paleAt(0, 0, 0.05)).toBe(1);
    expect(paleAt(1, 1, 1)).toBe(0);
    // Halfway there: the sky round the book is bright already, its edge not yet.
    expect(paleAt(0.45, 0.2, 0.3)).toBeLessThan(paleAt(0.45, 0.9, 0.3));
    // And the bright ones last, so that they are the first to come back at sunset.
    expect(paleAt(0.45, 0.5, 0.1)).toBeLessThan(paleAt(0.45, 0.5, 0.95));
  });

  it("never gives back a star it has paled, on the way to day", () => {
    for (const [away, strength] of [[0, 0.05], [0.5, 0.5], [1, 1]]) {
      let last = 1;
      for (let p = 0; p <= 1.001; p += 0.01) {
        const now = paleAt(p, away, strength);
        expect(now).toBeLessThanOrEqual(last + 1e-9);
        last = now;
      }
    }
  });
});

describe("the strangers that fly through", () => {
  const gaps = (touch: boolean, open: boolean) => Array.from({ length: 200 }, (_, k) => strangersGap(k, touch, open));

  it.each([
    ["a laptop", false, false, 30, 50],
    ["a touch screen", true, false, 40, 60],
    ["behind the open book", false, true, 25, 35],
  ])("come on %s every so often", (_, touch, open, least, most) => {
    const all = gaps(touch, open);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(least);
    expect(Math.max(...all)).toBeLessThanOrEqual(most);
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(5);
  });
});

it("takes as long as the styles and the scene are told a sunrise takes", () => {
  const tokens = readFileSync("src/app/tokens.css", "utf8");
  expect(tokens).toContain(`--duration-sunrise: ${SUNRISE}ms;`);
});
