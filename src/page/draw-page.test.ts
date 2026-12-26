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
  const words: { text: string; baseline: number; colour: string }[] = [];
  const state: Record<string | symbol, unknown> = { fillStyle: "" };
  let shift = 0;
  const context = new Proxy(
    {},
    {
      get: (_, key) => {
        if (key === "translate") return (_x: number, y: number) => (shift += y);
        if (key === "fillText") {
          return (text: string, _x: number, y: number) =>
            words.push({ text, baseline: shift + y, colour: state.fillStyle as string });
        }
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

  it("stands above the lines of lined paper, a pace apart, and keeps its own spacing on plain", () => {
    for (const { baseline } of written({ kind: "lined", tone: "white" })) {
      const lines = (baseline + 6 - RULES.first) / RULES.pitch;
      expect(lines).toBeCloseTo(Math.round(lines), 9);
    }
    const [one, two] = written({ kind: "plain", tone: "white" }, { size: 80, lineSpacing: 1.5 });
    expect(two.baseline - one.baseline).toBe(120);
  });
});
