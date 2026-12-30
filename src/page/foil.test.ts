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
