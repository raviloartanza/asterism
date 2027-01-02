import { describe, expect, it } from "vitest";
import { FIRST_SETTINGS, readDrawSettings, strokeStart, widthOf, withColour, withWidth } from "./draw-settings";

describe("what the drawing tools are set to", () => {
  it("begins as the design says", () => {
    expect(readDrawSettings(undefined)).toEqual({
      tool: "pen",
      widths: { pen: 8, marker: 40, gold: 12, eraser: 48 },
      pen: "paper-ink",
      marker: "ochre-light",
      metal: "gold",
    });
  });

  it("is read back part by part, and a part that does not fit is the first", () => {
    const read = readDrawSettings({
      tool: "gold",
      widths: { pen: 20, marker: 900, gold: "12", eraser: 16 },
      pen: "#123456",
      marker: "url(x)",
      metal: "silver",
      more: 1,
    });
    expect(read).toEqual({ tool: "gold", widths: { pen: 20, marker: 40, gold: 12, eraser: 16 }, pen: "#123456", marker: "ochre-light", metal: "silver" });
    for (const not of [null, 3, "pen", [], { widths: null, tool: "brush" }]) expect(readDrawSettings(not)).toEqual(FIRST_SETTINGS);
  });

  it("keeps each tool's own width and colour", () => {
    let settings = withWidth(FIRST_SETTINGS, "marker", 60);
    settings = withColour({ ...settings, tool: "marker" }, "rubric");
    settings = withColour({ ...settings, tool: "pen" }, "black");
    settings = withColour({ ...settings, tool: "gold" }, "silver");
    expect(settings).toMatchObject({ pen: "black", marker: "rubric", metal: "silver" });
    expect(widthOf(settings)).toBe(12);
    expect(widthOf({ ...settings, tool: "marker" })).toBe(60);
    // A width is kept within what its tool may be.
    expect(withWidth(settings, "pen", 200).widths.pen).toBe(24);
    expect(withWidth(settings, "pen", 0).widths.pen).toBe(4);
    // The eraser has no colour to take.
    expect(withColour({ ...settings, tool: "eraser" }, "black")).toEqual({ ...settings, tool: "eraser" });
  });

  it("says what a stroke of the tool in use begins with", () => {
    expect(strokeStart(FIRST_SETTINGS)).toEqual({ tool: "pen", width: 8, colour: "paper-ink", finish: "ink" });
    expect(strokeStart({ ...FIRST_SETTINGS, tool: "marker" })).toEqual({ tool: "marker", width: 40, colour: "ochre-light" });
    expect(strokeStart({ ...FIRST_SETTINGS, tool: "gold" })).toEqual({ tool: "gold", width: 12, finish: "gold" });
    expect(strokeStart({ ...FIRST_SETTINGS, tool: "eraser" })).toEqual({ tool: "eraser", width: 48 });
  });
});
