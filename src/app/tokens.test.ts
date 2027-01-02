/*
 * The tokens as DESIGN.md gives them (Colour, Typography, Layout and Spacing, Motion,
 * Accessibility): each role in both modes, the corners, sizes, and times the editor is drawn
 * with, and every pair of the role table at the contrast it asks for.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/app/tokens.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const [theme, rest] = source.split("@layer base");
const dark = rest.split(':root[data-theme="dark"] {')[1].split("}")[0];
const declared = (block: string) =>
  new Map(Array.from(block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g), ([, name, value]) => [name, value.trim()]));
const light = declared(theme);
const night = new Map([...light, ...declared(dark)]);
const modes = { light, dark: night };

/** A token's value with every `var()` it names followed to the end. */
const value = (of: Map<string, string>, name: string): string => {
  const own = of.get(name);
  if (own === undefined) return "";
  const other = /^var\((--[a-z0-9-]+)\)$/.exec(own);
  return other ? value(of, other[1]) : own;
};

const OKLCH = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/;
/** The relative luminance (WCAG) of an oklch colour on a screen. */
function luminance(colour: string) {
  const [L, C, h] = OKLCH.exec(colour)!.slice(1).map(Number);
  const [a, b] = [C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const [r, g, blue] = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((part) => Math.min(1, Math.max(0, part)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * blue;
}
const contrast = (one: string, other: string) => {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};

describe("the colour roles (DESIGN.md, Colour)", () => {
  it.each([
    ["surface", "oklch(0.99 0.002 85)", "oklch(0.17 0.008 50)"],
    ["surface-dim", "oklch(0.88 0.03 85)", "oklch(0.17 0.04 245)"],
    ["surface-raised", "oklch(0.955 0.003 85)", "oklch(0.24 0.005 60)"],
    ["hairline", "oklch(0.9 0.004 85)", "oklch(0.3 0.005 60)"],
    ["text", "oklch(0.17 0.008 50)", "oklch(0.93 0.012 85)"],
    ["text-muted", "oklch(0.45 0.006 60)", "oklch(0.73 0.006 85)"],
    ["border", "oklch(0.6 0.006 60)", "oklch(0.57 0.006 60)"],
    ["action", "oklch(0.78 0.11 85)", "oklch(0.78 0.11 85)"],
    ["on-action", "oklch(0.17 0.008 50)", "oklch(0.17 0.008 50)"],
    ["danger", "oklch(0.5 0.17 28)", "oklch(0.75 0.14 28)"],
    ["success", "oklch(0.44 0.08 165)", "oklch(0.79 0.1 165)"],
    ["focus", "oklch(0.17 0.008 50)", "oklch(0.93 0.012 85)"],
    ["focus-on-leather", "oklch(0.93 0.012 85)", "oklch(0.93 0.012 85)"],
  ])("gives %s its colour in each mode", (role, byDay, byNight) => {
    expect(value(light, `--color-${role}`)).toBe(byDay);
    expect(value(night, `--color-${role}`)).toBe(byNight);
  });

  it("has no edge of brass round what is gold: gold is a filled surface", () => {
    expect(light.has("--color-action-edge")).toBe(false);
  });

  it.each(["light", "dark"] as const)("keeps every pair legible in %s", (mode) => {
    const of = (role: string) => value(modes[mode], `--color-${role}`);
    for (const ground of ["surface", "surface-raised"]) {
      for (const text of ["text", "text-muted", "danger", "success"]) {
        expect(contrast(of(text), of(ground)), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
      for (const edge of ["border", "focus"]) expect(contrast(of(edge), of(ground)), `${edge} on ${ground}`).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(of("on-action"), of("action"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the type of the interface (DESIGN.md, Typography)", () => {
  /** [size, line, weight] in rem. */
  const role = (name: string) => [value(light, `--text-${name}`), value(light, `--text-${name}--line-height`), value(light, `--text-${name}--font-weight`)];

  it.each([
    ["body", "0.875rem", "1.25rem", "500"],
    ["label", "0.8125rem", "1.125rem", "500"],
    ["mini", "0.75rem", "1rem", "500"],
    ["name", "0.875rem", "1.25rem", "600"],
    ["heading", "1.125rem", "1.5rem", "600"],
    ["field", "1.125rem", "1.5rem", "400"],
  ])("sets %s", (name, size, line, weight) => expect(role(name)).toEqual([size, line, weight]));

  it("is larger under a finger", () => {
    const touch = rest.split("@media (pointer: coarse) {")[1];
    const said = declared(touch);
    expect([said.get("--text-body"), said.get("--text-body--line-height")]).toEqual(["1rem", "1.5rem"]);
    expect([said.get("--text-label"), said.get("--text-label--line-height")]).toEqual(["0.875rem", "1.25rem"]);
    expect([said.get("--size-control"), said.get("--size-piece")]).toEqual(["2.75rem", "2.75rem"]);
  });

  it("keeps the old letters for the book's title and the line in the sky alone", () => {
    expect(light.get("--font-text")).toBe("var(--font-instrument)");
    expect(light.get("--default-font-family")).toBe("var(--font-instrument)");
  });
});

describe("corners, sizes, and times (DESIGN.md, Layout and Spacing, Motion)", () => {
  it.each([
    ["--radius-control", "8px"],
    ["--radius-piece", "10px"],
    ["--radius-float", "12px"],
    ["--radius-dock", "16px"],
    ["--size-control", "2rem"],
    ["--size-piece", "2.5rem"],
    ["--duration-feedback", "120ms"],
    ["--duration-panel-open", "240ms"],
    ["--duration-panel-close", "200ms"],
    ["--duration-glide", "200ms"],
    ["--duration-dock", "240ms"],
    ["--duration-content", "160ms"],
    ["--duration-stagger", "24ms"],
    ["--duration-pop", "140ms"],
    ["--duration-pop-out", "100ms"],
    ["--duration-icon", "160ms"],
  ])("sets %s", (name, set) => expect(light.get(name)).toBe(set));

  it("eases no movement of the interface past 300 ms or beyond its end", () => {
    for (const name of ["--duration-panel-open", "--duration-panel-close", "--duration-glide", "--duration-dock", "--duration-content", "--duration-pop"]) {
      expect(parseFloat(light.get(name)!)).toBeLessThan(300);
    }
    for (const [name, curve] of light) {
      if (!name.startsWith("--ease-") || !curve.startsWith("cubic-bezier")) continue;
      const [, y1, , y2] = curve.slice("cubic-bezier(".length, -1).split(",").map(Number);
      expect(Math.max(y1, y2), name).toBeLessThanOrEqual(1);
    }
  });
});
