import { describe, expect, it } from "vitest";
import { codeOf, figuresOf, hexOf, HUES, TONES } from "./colour";
import { NAMED_COLOURS } from "./types";

describe("the free colour picker's two figures and its code (DESIGN.md, Color)", () => {
  it("makes a code of a hue and a depth, and finds both again", () => {
    for (const hue of [0, 30, 100, 185, 260, 340]) {
      for (const depth of [10, 40, 70, 95]) {
        const code = hexOf(hue, depth);
        expect(code).toMatch(/^#[0-9a-f]{6}$/);
        const found = figuresOf(code);
        expect(Math.abs(found.depth - depth)).toBeLessThanOrEqual(1);
        expect(Math.min(Math.abs(found.hue - hue), 360 - Math.abs(found.hue - hue))).toBeLessThanOrEqual(3);
      }
    }
  });

  it("shows its hues as it would give them, round to where they began", () => {
    const hues = HUES.split(", ");
    expect(hues).toHaveLength(13);
    expect(hues[0]).toBe(hexOf(0, 55));
    expect(hues[4]).toBe(hexOf(120, 55));
    expect(hues[12]).toBe(hues[0]);
  });

  it("goes from light to dark as the depth grows", () => {
    const brightness = (code: string) => [1, 3, 5].reduce((sum, at) => sum + parseInt(code.slice(at, at + 2), 16), 0);
    expect(brightness(hexOf(30, 5))).toBeGreaterThan(brightness(hexOf(30, 50)));
    expect(brightness(hexOf(30, 50))).toBeGreaterThan(brightness(hexOf(30, 95)));
  });

  it("reads a code as a visitor types it, and refuses what is none", () => {
    expect(codeOf("#A1b2C3")).toBe("#a1b2c3");
    expect(codeOf(" a1b2c3 ")).toBe("#a1b2c3");
    expect(codeOf("#fa0")).toBe("#ffaa00");
    for (const none of ["", "#12", "#1234", "red", "#ggg"]) expect(codeOf(none)).toBeNull();
  });

  it("has a light and a deep tone of every map colour, each a colour the book can keep", () => {
    expect(TONES.map(({ hue }) => hue)).toEqual(["rubric", "rose", "ochre", "verdigris", "dusk", "midnight"]);
    for (const { light, base, deep } of TONES) {
      for (const colour of [light, base, deep]) expect(NAMED_COLOURS).toContain(colour);
    }
  });
});
