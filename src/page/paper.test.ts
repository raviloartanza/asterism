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
    expect((luminance(`day-${label}`) + 0.05) / (luminance(`day-${ink}`) + 0.05)).toBeGreaterThan(6.5);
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
