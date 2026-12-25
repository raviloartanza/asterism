// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { TEXT_DEFAULTS } from "@/book/new";
import { DESCRIPTIONS } from "@/book/models";
import { MODELS } from "@/book/types";
import { LINED, paintPaper } from "./paper";

describe("lined paper", () => {
  it("is ruled at the pace of writing in the starting size (DESIGN.md, Typography)", () => {
    expect(LINED.pitch).toBe(TEXT_DEFAULTS.size * TEXT_DEFAULTS.lineSpacing);
  });
});

/** The lightness of black's and kraft's card, read from the tokens that are painted. */
const luminance = (name: string) => {
  const css = readFileSync(join(__dirname, "../app/tokens.css"), "utf8");
  const all = [...css.matchAll(/--color-([a-z-]+): (?:var\(--color-([a-z-]+)\)|oklch\(([\d.]+) ([\d.]+) ([\d.]+)\))/g)];
  // A token may stand for another; its first value is the day's.
  let token = all.find((found) => found[1] === name)!;
  while (token[2]) token = all.find((found) => found[1] === token[2])!;
  const [l, c, h] = token.slice(3).map(Number);
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ].map((v) => Math.min(1, Math.max(0, v)));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
};

describe.each(MODELS)("%s's label", (model) => {
  it("is lettered dark enough to read by night too (DESIGN.md, Accessibility)", () => {
    const { label, ink } = DESCRIPTIONS[model].paint;
    // By day the lettering has more than it needs: the night's light takes about a third of it.
    // Leather's letters are pale on a dark plate, so either may be the paler.
    const [one, other] = [luminance(`day-${label}`), luminance(`day-${ink}`)];
    expect((Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05)).toBeGreaterThan(6.5);
  });
});

/** A context that keeps every stroke and fill made on it, with the paint and strength of each. */
function recorded(paint: (context: CanvasRenderingContext2D) => void) {
  const rects: { x: number; y: number; width: number; height: number; colour: string; strength: number }[] = [];
  const strokes: { from: [number, number]; to: [number, number]; colour: string }[] = [];
  const state: Record<string | symbol, unknown> = { fillStyle: "", strokeStyle: "", globalAlpha: 1 };
  const nothing: unknown = new Proxy(function () {}, { get: () => nothing, apply: () => nothing });
  let at: [number, number] = [0, 0];
  const context = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "fillRect"
          ? (x: number, y: number, width: number, height: number) =>
              rects.push({ x, y, width, height, colour: state.fillStyle as string, strength: state.globalAlpha as number })
          : key === "moveTo"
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
  return { rects, strokes };
}

describe("a leaf that runs on under a wire", () => {
  // The strokes of the cut edge down one side of the sheet: every point of them by that side.
  const down = (side: "left" | "right", runsOn: "left" | "right") =>
    recorded((context) => paintPaper(context, { kind: "plain", tone: "white" }, "seed", runsOn)).strokes.filter(({ from, to }) =>
      [from, to].every(([x]) => (side === "left" ? x < 4 : x > 1076)),
    ).length;

  it.each([
    ["left", "right"],
    ["right", "left"],
  ] as const)("is not cut on its %s side, and still is on its %s", (on, other) => {
    expect(down(on, on)).toBe(0);
    expect(down(other, on)).toBeGreaterThan(0);
  });
});

describe("squared paper", () => {
  it("is ruled both ways at the pace of lined paper (DESIGN.md, Papers)", () => {
    const { strokes } = recorded((context) => paintPaper(context, { kind: "squared", tone: "white" }, "seed"));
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

describe("gingham", () => {
  const bands = (tone: "sky" | "chili") =>
    recorded((context) => paintPaper(context, { kind: "gingham", tone: tone as "sky" }, "seed")).rects.filter(
      (rect) => rect.colour === tone && rect.strength > 0.1,
    );

  it("is woven of bands of its tone both ways, so that they are darker where they cross", () => {
    const woven = bands("sky");
    const [down, across] = [woven.filter((rect) => rect.height > rect.width), woven.filter((rect) => rect.width > rect.height)];
    expect(down.length).toBeGreaterThan(5);
    expect(across.length).toBeGreaterThan(8);
    for (let i = 1; i < down.length; i++) expect(down[i].x - down[i - 1].x).toBeCloseTo(2 * LINED.pitch, 5);
    for (let i = 1; i < across.length; i++) expect(across[i].y - across[i - 1].y).toBeCloseTo(2 * LINED.pitch, 5);
  });

  it("takes its tone as a value", () => {
    expect(bands("chili").length).toBe(bands("sky").length);
  });

  it("keeps black writing at 4.5:1 where its bands cross", () => {
    const strength = Math.max(...bands("sky").map((rect) => rect.strength));
    // Two bands one over the other, mixed as the canvas mixes them, in sRGB's own values.
    const encode = (linear: number) => (linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055);
    const decode = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    const [paper, tone] = [encode(luminance("white")), encode(luminance("sky"))];
    const covered = 1 - (1 - strength) ** 2;
    const darkest = decode(paper + (tone - paper) * covered);
    expect((darkest + 0.05) / (luminance("black") + 0.05)).toBeGreaterThan(4.5);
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

describe("kraft paper", () => {
  it("keeps black text at 4.5 to 1 and more (DESIGN.md, Papers)", () => {
    expect((luminance("kraft") + 0.05) / (luminance("black") + 0.05)).toBeGreaterThan(4.5);
  });

  /** The colours a paper is painted with, in the order they are asked for. */
  function painted(kind: "plain" | "kraft") {
    const colours: string[] = [];
    const nothing: unknown = new Proxy(function () {}, { get: () => nothing, apply: () => nothing });
    const context = new Proxy(
      {},
      {
        get: (_, key) => (key === "createImageData" ? (w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) }) : nothing),
        set: (_, key, value) => {
          if ((key === "strokeStyle" || key === "fillStyle") && typeof value === "string") colours.push(value);
          return true;
        },
      },
    ) as unknown as CanvasRenderingContext2D;
    paintPaper(context, { kind, tone: kind === "kraft" ? "kraft" : "white" }, "seed");
    return colours;
  }

  beforeAll(() => {
    // The grain tile is painted once, on a canvas of its own.
    const grain = { createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) }), putImageData() {} };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(grain as unknown as RenderingContext);
    // The page's colours are read from the tokens; here each stands for itself.
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => "" } as unknown as CSSStyleDeclaration);
  });

  it("is its own sheet: kraft's colour, its dark fibres, and no rule", () => {
    const kraft = painted("kraft");
    expect(kraft[0]).toBe("kraft");
    expect(kraft).toContain("black");
    expect(kraft).not.toContain("paper-rule");
    expect(painted("plain")).not.toContain("black");
  });
});
