import { describe, expect, it, vi } from "vitest";
import { newTextBox } from "@/book/new";
import { foilFrame } from "./foil";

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
