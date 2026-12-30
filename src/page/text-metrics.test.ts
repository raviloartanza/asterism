// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import { placed, underlineOf } from "./text-metrics";

// Every letter is 10 units wide, and a V leans 2 units into the A before it.
beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    font: "",
    measureText: (text: string) => ({ width: [...text].length * 10 - (text.includes("AV") ? 2 : 0), fontBoundingBoxAscent: 30, fontBoundingBoxDescent: 10 }),
  } as unknown as CanvasRenderingContext2D);
});

const box = (letterSpacing: number, underline = true) =>
  newTextBox({ id: "t", x: 540, y: 300, width: 200, size: 40, underline, letterSpacing, text: "tide", lines: ["tide"] });
const line = (anchor: "start" | "middle" | "end", x: number) => ({ text: "tide", x, baseline: 30, anchor });

describe("a line with room between its letters (PRD FR-11)", () => {
  // The browser's field gives each letter its room after it, the last one too: a centred or a
  // right line begins where the field's does.
  it("is as wide as its letters and their room, and begins where its alignment puts that", () => {
    expect(placed(line("start", 0), box(0.1), "40px serif")).toEqual({ x: 0, width: 56, spacing: 4 });
    expect(placed(line("middle", 100), box(0.1), "40px serif")).toEqual({ x: 72, width: 56, spacing: 4 });
    expect(placed(line("end", 200), box(0.1), "40px serif")).toEqual({ x: 144, width: 56, spacing: 4 });
    expect(placed(line("middle", 100), box(0), "40px serif")).toEqual({ x: 80, width: 40, spacing: 0 });
  });

  // Safari's engine leans no letter into another once they stand apart, so no engine does.
  it("is measured letter by letter, without the lean of one letter into the next", () => {
    const pair = { ...line("start", 0), text: "AV" };
    expect(placed(pair, box(0.1), "40px serif").width).toBe(28);
    expect(placed(pair, box(0), "40px serif").width).toBe(18);
  });

  it("is underlined from its first letter to its last", () => {
    expect(underlineOf(line("end", 200), box(0.1), "40px serif")).toMatchObject({ x: 144, width: 52 });
    expect(underlineOf(line("end", 200), box(0), "40px serif")).toMatchObject({ x: 160, width: 40 });
  });
});
