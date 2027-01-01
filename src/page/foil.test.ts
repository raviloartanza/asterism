// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import { foilFrame } from "./foil";
import { setting, writeLines } from "./write-lines";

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

describe("a setting, measured once and painted many times", () => {
  it("measures each letter that stands alone only once, and places each after the one before", () => {
    const measured: string[] = [];
    const drawn: [string, number][] = [];
    const context = new Proxy({} as Record<string, unknown>, {
      get: (_, name: string) =>
        name === "measureText"
          ? (text: string) => (measured.push(text), { width: 10 })
          : name === "fillText"
            ? (text: string, x: number) => drawn.push([text, x])
            : () => {},
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    const box = newTextBox({ id: "t", x: 0, y: 0, width: 200, size: 40, text: "sees", lines: ["sees"], letterSpacing: 0.1 });
    const set = setting(context, box);
    expect(measured).toEqual(["s", "e"]);
    writeLines(context, box, "fill", set);
    writeLines(context, box, "fill", set);
    expect(measured).toEqual(["s", "e"]);
    // Each after the one before and its room: a width of 10 and a tenth of 40 units.
    expect(drawn.slice(0, 4)).toEqual([["s", 0], ["e", 14], ["e", 28], ["s", 42]]);
    expect(drawn).toHaveLength(8);
  });
});
