// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { TEXT_DEFAULTS } from "@/book/new";
import { PAPER_KINDS, PAPER_TONES, type Paper } from "@/book/types";
import { paintPaper } from "./paper";
import { RULES } from "./rules";

afterEach(() => vi.restoreAllMocks());

type Call = { name: string; args: number[]; fill: string; stroke: string; alpha: number };

/** Every call a painter makes, with the paint it was made in; each colour stands for itself. */
function painted(paper: Paper, seed = "seed"): Call[] {
  const calls: Call[] = [];
  const state: Record<string | symbol, unknown> = { fillStyle: "", strokeStyle: "", globalAlpha: 1 };
  const nothing: unknown = new Proxy(function () {}, { get: () => nothing, apply: () => nothing });
  // The page's own canvas and every one the painter makes for itself are written down alike.
  const context = new Proxy(
    {},
    {
      get: (_, name: string) =>
        name === "createImageData"
          ? (w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) })
          : (...args: number[]) => {
              calls.push({
                name,
                args: args.filter((arg) => typeof arg === "number"),
                fill: state.fillStyle as string,
                stroke: state.strokeStyle as string,
                alpha: state.globalAlpha as number,
              });
              return nothing;
            },
      set: (_, key, value) => ((state[key] = value), true),
    },
  ) as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as RenderingContext);
  vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => "" } as unknown as CSSStyleDeclaration);
  paintPaper(context, paper, seed);
  return calls;
}

/** The colours strokes and fills of paths were made in. */
const inks = (calls: Call[]) =>
  new Set([
    ...calls.filter((call) => call.name === "stroke").map((call) => call.stroke),
    ...calls.filter((call) => call.name === "fill").map((call) => call.fill),
  ]);

const RULE_INK = { white: "paper-rule", cream: "paper-rule-cream", grey: "paper-rule-grey", black: "paper-rule-black" };

describe("the five papers in four colours (PRD FR-16)", () => {
  it.each(PAPER_KINDS.flatMap((kind) => PAPER_TONES.map((tone) => ({ kind, tone }))))(
    "lays $kind paper in $tone on its own colour",
    (paper) => {
      const first = painted(paper).find((call) => call.name === "fillRect")!;
      expect(first.fill).toBe(`paper-${paper.tone}`);
      expect(first.args).toEqual([0, 0, 1080, 1440]);
    },
  );

  it.each(PAPER_TONES)("prints in %s's own pale or dark ink", (tone) => {
    for (const kind of ["lined", "squared", "dotted"] as const) {
      expect(inks(painted({ kind, tone }))).toContain(RULE_INK[tone]);
    }
    for (const kind of ["plain", "textured"] as const) {
      expect(inks(painted({ kind, tone }))).not.toContain(RULE_INK[tone]);
    }
  });

  it("is dyed black with its own tooth, not white paper turned inside out", () => {
    for (const kind of PAPER_KINDS) {
      const used = inks(painted({ kind, tone: "black" }));
      expect(used).not.toContain("paper-glint");
      expect(used).not.toContain("paper-fibre");
      expect(used).toContain("paper-black-glint");
    }
  });

  it("is the same sheet every time it is painted from one seed, and another from another", () => {
    // The grain is made at the first painting and kept: the second is compared with the third.
    painted({ kind: "textured", tone: "cream" });
    const sheet = (seed: string) => JSON.stringify(painted({ kind: "textured", tone: "cream" }, seed));
    expect(sheet("a")).toBe(sheet("a"));
    expect(sheet("a")).not.toBe(sheet("b"));
  });

  it("gives textured paper its hollows, which plain paper has not", () => {
    const hollows = (kind: Paper["kind"]) =>
      painted({ kind, tone: "white" }).filter((call) => call.name === "createRadialGradient").length;
    expect(hollows("textured")).toBeGreaterThan(hollows("plain") + 40);
  });
});

/** The places of the rules that run one way, to the nearest few units. */
function rulesOf(calls: Call[], along: 0 | 1, ink: string) {
  const places: number[] = [];
  let from: number[] = [0, 0];
  for (const call of calls) {
    if (call.name === "moveTo") from = call.args;
    if (call.name === "lineTo") {
      const across = 1 - along;
      const runs = Math.abs(call.args[along] - from[along]) > Math.abs(call.args[across] - from[across]);
      if (runs && call.stroke === ink) places.push(Math.round(from[across] / 5) * 5);
      from = call.args;
    }
  }
  const sorted = [...new Set(places)].sort((a, b) => a - b);
  return sorted.filter((place, i) => i === 0 || place - sorted[i - 1] > 20);
}

describe("the pace of the printing (DESIGN.md, Papers and Typography)", () => {
  it("is that of writing in the starting size", () => {
    expect(RULES.pitch).toBe(TEXT_DEFAULTS.size * TEXT_DEFAULTS.lineSpacing);
  });

  it("rules lined paper where writing expects its lines", () => {
    const rules = rulesOf(painted({ kind: "lined", tone: "white" }), 0, "paper-rule");
    expect(rules.length).toBeGreaterThan(20);
    for (const rule of rules) {
      const step = (rule - RULES.first) / RULES.pitch;
      expect(Math.abs(rule - RULES.first - Math.round(step) * RULES.pitch)).toBeLessThanOrEqual(3);
    }
  });

  it("rules squared paper both ways, its level rules where writing expects them", () => {
    const calls = painted({ kind: "squared", tone: "white" });
    for (const along of [0, 1] as const) {
      const rules = rulesOf(calls, along, "paper-rule");
      expect(rules.length).toBeGreaterThan(15);
      for (let i = 1; i < rules.length; i++) expect(Math.abs(rules[i] - rules[i - 1] - RULES.pitch)).toBeLessThanOrEqual(5);
    }
    for (const rule of rulesOf(calls, 0, "paper-rule")) {
      const step = Math.round((rule - RULES.first) / RULES.pitch);
      expect(Math.abs(rule - RULES.first - step * RULES.pitch)).toBeLessThanOrEqual(3);
    }
  });

  it("dots dotted paper at that pace, quietly, and no other paper", () => {
    const dots = (kind: Paper["kind"]) =>
      painted({ kind, tone: "white" }).filter((call) => call.name === "arc" && call.fill === "paper-rule");
    const dotted = dots("dotted");
    for (const axis of [0, 1]) {
      const places = [...new Set(dotted.map((dot) => Math.round(dot.args[axis])))].sort((a, b) => a - b);
      expect(places.length).toBeGreaterThan(15);
      for (let i = 1; i < places.length; i++) expect(places[i] - places[i - 1]).toBe(RULES.pitch);
    }
    for (const dot of dotted) {
      expect(dot.args[2]).toBeLessThan(3.5);
      expect(dot.alpha).toBeLessThan(1);
    }
    expect(dots("plain")).toHaveLength(0);
    expect(dots("textured")).toHaveLength(0);
  });
});
