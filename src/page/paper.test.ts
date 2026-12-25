// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { TEXT_DEFAULTS } from "@/book/new";
import { LINED, paintPaper } from "./paper";

describe("lined paper", () => {
  it("is ruled at the pace of writing in the starting size (DESIGN.md, Typography)", () => {
    expect(LINED.pitch).toBe(TEXT_DEFAULTS.size * TEXT_DEFAULTS.lineSpacing);
  });
});

/** A context that keeps every stroke made on it, with the paint of each. */
function recorded(paint: (context: CanvasRenderingContext2D) => void) {
  const strokes: { from: [number, number]; to: [number, number]; colour: string }[] = [];
  const state: Record<string | symbol, unknown> = { strokeStyle: "" };
  const nothing: unknown = new Proxy(function () {}, { get: () => nothing, apply: () => nothing });
  let at: [number, number] = [0, 0];
  const context = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "moveTo"
            ? (x: number, y: number) => (at = [x, y])
            : key === "lineTo"
              ? (x: number, y: number) => {
                  strokes.push({ from: at, to: [x, y], colour: state.strokeStyle as string });
                  at = [x, y];
                }
              : nothing,
      set: (_, key, value) => ((state[key] = value), true),
    },
  ) as unknown as CanvasRenderingContext2D;
  const grain = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData() {} };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(grain as unknown as RenderingContext);
  vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => "" } as unknown as CSSStyleDeclaration);
  paint(context);
  return strokes;
}

describe("squared paper", () => {
  it("is ruled both ways at the pace of lined paper (DESIGN.md, Papers)", () => {
    const strokes = recorded((context) => paintPaper(context, { kind: "squared", tone: "white" }, "seed"));
    const ruled = strokes.filter((stroke) => stroke.colour === "paper-rule");
    for (const [along, across] of [
      [0, 1],
      [1, 0],
    ]) {
      // A rule that runs one way keeps its place the other way, give or take the hand's wander.
      const places = [
        ...new Set(
          ruled
            .filter((stroke) => Math.abs(stroke.to[along] - stroke.from[along]) > Math.abs(stroke.to[across] - stroke.from[across]))
            .map((stroke) => Math.round(stroke.from[across] / 5) * 5),
        ),
      ].sort((a, b) => a - b);
      const rules = places.filter((place, i) => i === 0 || place - places[i - 1] > 20);
      expect(rules.length).toBeGreaterThan(15);
      for (let i = 1; i < rules.length; i++) expect(Math.abs(rules[i] - rules[i - 1] - LINED.pitch)).toBeLessThanOrEqual(5);
    }
  });
});

describe("dotted paper", () => {
  /** Where a sheet was dotted, and in what colour. */
  function dots(kind: "plain" | "dotted") {
    const found: { x: number; y: number; radius: number; colour: string; strength: number }[] = [];
    const state: Record<string | symbol, unknown> = { fillStyle: "", globalAlpha: 1 };
    const nothing: unknown = new Proxy(function () {}, { get: () => nothing, apply: () => nothing });
    const context = new Proxy(
      {},
      {
        get: (_, key) =>
          key === "arc"
            ? (x: number, y: number, radius: number) =>
                found.push({ x, y, radius, colour: state.fillStyle as string, strength: state.globalAlpha as number })
            : nothing,
        set: (_, key, value) => ((state[key] = value), true),
      },
    ) as unknown as CanvasRenderingContext2D;
    const grain = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData() {} };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(grain as unknown as RenderingContext);
    // The page's colours are read from the tokens; here each stands for itself.
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => "" } as unknown as CSSStyleDeclaration);
    paintPaper(context, { kind, tone: "white" }, "seed");
    return found;
  }

  it("is dotted at the pace of lined paper, quietly, and nowhere else (DESIGN.md, Papers)", () => {
    const dotted = dots("dotted");
    for (const axis of ["x", "y"] as const) {
      const places = [...new Set(dotted.map((dot) => Math.round(dot[axis])))].sort((a, b) => a - b);
      expect(places.length).toBeGreaterThan(15);
      for (let i = 1; i < places.length; i++) expect(places[i] - places[i - 1]).toBe(LINED.pitch);
    }
    for (const { radius, colour, strength } of dotted) {
      expect(radius).toBeLessThan(3.5);
      expect(colour).toBe("paper-rule");
      expect(strength).toBeLessThan(1);
    }
    expect(dots("plain")).toHaveLength(0);
  });
});
