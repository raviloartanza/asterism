// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import type { Page, Paper, TextBox } from "@/book/types";
import { drawItems } from "./draw-page";
import { RULES } from "./rules";

vi.mock("./typefaces", () => ({ fontOf: () => "44px serif", loadTypeface: async () => true }));

afterEach(() => vi.restoreAllMocks());

/** The words drawItems puts down, where, and in what colour; a colour stands for itself. */
function written(paper: Paper, box: Partial<TextBox> = {}) {
  const words: { text: string; x: number; baseline: number; colour: string }[] = [];
  const state: Record<string | symbol, unknown> = { fillStyle: "" };
  let shift = 0;
  const context = new Proxy(
    {},
    {
      get: (_, key) => {
        if (key === "translate") return (_x: number, y: number) => (shift += y);
        if (key === "fillText") {
          return (text: string, x: number, y: number) =>
            words.push({ text, x, baseline: shift + y, colour: state.fillStyle as string });
        }
        // Every letter is 10 units wide.
        if (key === "measureText") return (text: string) => ({ width: text.length * 10 });
        return () => {};
      },
      set: (_, key, value) => ((state[key] = value), true),
    },
  ) as unknown as CanvasRenderingContext2D;
  vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => "" } as unknown as CSSStyleDeclaration);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const book = newBook({ title: "", now: 0, makeId: () => "id" });
  const lines = ["one", "two"];
  const page: Page = {
    ...book.pages[0],
    paper,
    items: [newTextBox({ id: "t", x: 540, y: 500, width: 400, text: "one two", lines, ...box })],
  };
  drawItems(context, page, { width: 1080, height: 1440 });
  return words;
}

describe("writing as a page draws it", () => {
  it("is in the paper's own ink where it was left in it: black, and white on black paper", () => {
    expect(written({ kind: "plain", tone: "white" })[0].colour).toBe("black");
    expect(written({ kind: "plain", tone: "black" })[0].colour).toBe("white");
    expect(written({ kind: "plain", tone: "black" }, { colour: "rubric" })[0].colour).toBe("rubric");
  });

  it("is written in the metal's colour where no picture of foil can be made", () => {
    expect(written({ kind: "plain", tone: "black" }, { finish: "gold" })[0].colour).toBe("gold");
  });

  // An engine whose canvas has no letter spacing of its own is given the letters one by one.
  it("sets letters apart by hand where the canvas cannot", () => {
    const letters = written({ kind: "plain", tone: "white" }, { letterSpacing: 0.25, text: "ox", lines: ["ox"] });
    expect(letters.map(({ text }) => text)).toEqual(["o", "x"]);
    expect(letters[1].x - letters[0].x).toBe(10 + 11);
  });

  it("stands above the lines of lined paper, a pace apart, and keeps its own spacing on plain", () => {
    for (const { baseline } of written({ kind: "lined", tone: "white" })) {
      const lines = (baseline + 6 - RULES.first) / RULES.pitch;
      expect(lines).toBeCloseTo(Math.round(lines), 9);
    }
    const [one, two] = written({ kind: "plain", tone: "white" }, { size: 80, lineSpacing: 1.5 });
    expect(two.baseline - one.baseline).toBe(120);
  });
});
