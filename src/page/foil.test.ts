// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import { foilFrame } from "./foil";
import { writeLines } from "./write-lines";

vi.mock("./typefaces", () => ({ fontOf: () => "40px serif" }));

describe("the picture of a box in foil", () => {
  it("covers the box and half a letter round it, in whole pixels of where it is shown", () => {
    const box = newTextBox({ id: "t", x: 0, y: 0, width: 200.3, size: 40, text: "Sea", lines: ["Sea"] });
    const frame = foilFrame(box, 1.5);
    expect([frame.x, frame.y]).toEqual([-20, -20]);
    expect(frame.pixels).toEqual({ width: Math.ceil(240.3 * 1.5), height: Math.ceil((box.height + 40) * 1.5) });
    expect(frame.width * 1.5).toBeCloseTo(frame.pixels.width, 9);
    expect(frame.height * 1.5).toBeCloseTo(frame.pixels.height, 9);
  });
});

describe("what is cut into foil", () => {
  it("is the outline of the letters and of the rule under them, where a line is stroked", () => {
    const called: string[] = [];
    const context = new Proxy({ measureText: () => ({ width: 40 }) } as Record<string, unknown>, {
      get: (target, name: string) => target[name] ?? (name === "letterSpacing" ? "0px" : () => void called.push(name)),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    const box = newTextBox({ id: "t", x: 0, y: 0, width: 200, size: 40, text: "Sea", lines: ["Sea"], underline: true });
    writeLines(context, box, "stroke");
    expect(called).toEqual(["strokeText", "strokeRect"]);
  });
});

describe("a line with room between its letters on a canvas", () => {
  // Every letter is 10 units wide; a canvas that still leans one into another sets "ox" 3 short.
  const written = (lean: number) => {
    const calls: string[] = [];
    const state: Record<string, unknown> = { letterSpacing: "0px" };
    const context = new Proxy(state, {
      get: (target, name: string) => {
        if (name === "measureText") return (text: string) => ({ width: text.length * (10 + parseFloat(String(target.letterSpacing))) - (text.includes("ox") ? lean : 0) });
        if (name === "fillText") return (text: string) => void calls.push(text);
        return name in target ? target[name] : () => {};
      },
      set: (target, name: string, value) => ((target[name] = value), true),
    }) as unknown as CanvasRenderingContext2D;
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      measureText: (text: string) => ({ width: text.length * 10 }),
    } as unknown as CanvasRenderingContext2D);
    writeLines(context, newTextBox({ id: "t", x: 0, y: 0, width: 200, size: 40, letterSpacing: 0.1, text: "ox", lines: ["ox"] }));
    return { calls, left: state.letterSpacing };
  };

  it("is written in one stroke of the pen where the canvas sets it as the page does", () => {
    expect(written(0)).toEqual({ calls: ["ox"], left: "0px" });
  });

  it("is written letter by letter where the canvas would set it otherwise", () => {
    expect(written(3)).toEqual({ calls: ["o", "x"], left: "0px" });
  });
});
