// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { newBook, newTextBox } from "@/book/new";
import { newPhoto } from "@/book/photo";
import type { Page, Paper, TextBox } from "@/book/types";
import { drawItems } from "./draw-page";
import type { Held } from "./photos";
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
        // Every letter is 10 units wide, and an x leans 3 units into the o before it.
        if (key === "measureText") return (text: string) => ({ width: text.length * 10 - (text.includes("ox") ? 3 : 0) });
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

  // Letter by letter, each from its own width: every engine places them alike (PRD NFR-05).
  it("sets letters apart one by one, without the lean of one into the next", () => {
    const letters = written({ kind: "plain", tone: "white" }, { letterSpacing: 0.25, text: "oxo", lines: ["oxo"] });
    expect(letters.map(({ text }) => text)).toEqual(["o", "x", "o"]);
    expect(letters.map(({ x }) => x - letters[0].x)).toEqual([0, 10 + 11, 20 + 22]);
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

describe("photos as a page draws them", () => {
  /** What is put on the canvas, in order: the words and the pictures. */
  function drawn(photos: Held) {
    const put: unknown[] = [];
    const context = new Proxy(
      {},
      {
        get: (_, name) => {
          if (name === "drawImage") return (image: unknown, ...at: number[]) => put.push([image, ...at.map(Math.round)]);
          if (name === "fillText") return (text: string) => put.push(text);
          if (name === "measureText") return (text: string) => ({ width: text.length * 10 });
          if (name === "createLinearGradient") return () => ({ addColorStop: () => {} });
          return () => {};
        },
        set: () => true,
      },
    ) as unknown as CanvasRenderingContext2D;
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: () => "" } as unknown as CSSStyleDeclaration);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const book = newBook({ title: "", now: 0, makeId: () => "id" });
    const photo = newPhoto({ id: "p", photo: "f", natural: { width: 2000, height: 1500 }, x: 540, y: 720, mount: "none", seed: 1 });
    const page: Page = {
      ...book.pages[0],
      items: [{ ...photo, crop: { x: 100, y: 200, width: 1000, height: 750 } }, newTextBox({ id: "t", x: 540, y: 500, width: 400, text: "over", lines: ["over"] })],
    };
    drawItems(context, page, { width: 1080, height: 1440 }, photos);
    return put;
  }
  const held = (of: Held["of"]): Held => ({ of, missing: false, release: () => {} });

  it("draws the piece of the picture its crop says, on its print, under what lies over it", () => {
    const image = { name: "decoded" } as unknown as ImageBitmap;
    // Half the stored pixels: the crop is taken in the decoded picture's.
    expect(drawn(held(() => ({ image, scale: 0.5 })))).toEqual([[image, 50, 100, 500, 375, -280, -210, 560, 420], "over"]);
  });

  it("draws the print blank where the photo cannot be had, and all else as ever", () => {
    expect(drawn(held(() => null))).toEqual(["over"]);
  });
});
