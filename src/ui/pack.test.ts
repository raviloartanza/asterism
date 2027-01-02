// The two columns of a catalogue, packed (DESIGN.md, Photos and Mounts): no gap under a wide
// picture, and what stands first is still read first.
import { describe, expect, it } from "vitest";
import { columnsFor, pack } from "./pack";

describe("packing a catalogue", () => {
  const heights = [60, 200, 90, 40, 120, 70];
  const placed = pack(heights, 2, 12);

  it("puts each tile right under the one before it in its column, with the gap alone", () => {
    for (const column of [0, 1]) {
      const here = placed.at.map((at, index) => ({ ...at, height: heights[index] })).filter((at) => at.column === column);
      here.forEach((tile, index) => expect(tile.y).toBe(index ? here[index - 1].y + here[index - 1].height + 12 : 0));
    }
  });

  it("never puts a later tile above an earlier one, so that reading and the Tab key keep the order", () => {
    placed.at.forEach((tile, index) => index && expect(tile.y).toBeGreaterThanOrEqual(placed.at[index - 1].y));
  });

  it("is as high as its taller column", () => {
    const ends = placed.at.map((at, index) => at.y + heights[index]);
    expect(placed.height).toBe(Math.max(...ends));
    expect(pack([], 2, 12).height).toBe(0);
  });

  it("has two columns where a panel is narrow, and more where there is room for tiles of 136 px", () => {
    expect(columnsFor(296, 12)).toBe(2);
    expect(columnsFor(100, 12)).toBe(2);
    expect(columnsFor(780, 12)).toBe(5);
  });
});
