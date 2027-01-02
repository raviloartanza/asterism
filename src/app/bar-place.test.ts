import { describe, expect, it } from "vitest";
import { barPlace, originOf } from "./bar-place";

const room = { left: 0, top: 60, right: 1000, bottom: 700 };
const bar = { width: 300, height: 52 };
const at = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

describe("where the item bar stands (DESIGN.md, Layout)", () => {
  it("is 12 px above its item, about its middle", () => {
    const item = at(400, 300, 600, 360);
    expect(barPlace(item, item, bar, room)).toEqual({ x: 350, y: 300 - 12 - 52 });
  });

  it("stands clear of a handle that reaches further up", () => {
    const item = at(400, 300, 600, 360);
    expect(barPlace(item, at(378, 260, 622, 382), bar, room).y).toBe(260 - 4 - 52);
  });

  it("goes below where there is no room above", () => {
    const item = at(400, 90, 600, 160);
    expect(barPlace(item, at(378, 60, 622, 182), bar, room).y).toBe(182 + 4);
  });

  it("stays inside the window at its sides, and beside a panel", () => {
    expect(barPlace(at(0, 300, 40, 340), at(0, 300, 40, 340), bar, room).x).toBe(8);
    expect(barPlace(at(960, 300, 1000, 340), at(960, 300, 1000, 340), bar, { ...room, right: 680 }).x).toBe(680 - 8 - 300);
  });

  it("lies on an item that leaves no room on either side, at the top", () => {
    const item = at(100, 70, 900, 690);
    expect(barPlace(item, item, bar, room).y).toBe(60);
  });
});

describe("what the bar grows out of", () => {
  const item = at(400, 300, 600, 360);

  it("is the item's upper edge where it stands above, about the item's middle", () => {
    expect(originOf(item, { x: 350, y: 236 })).toBe("150px 100%");
  });

  it("is the lower edge where it stands below, also where it could not follow the item to the side", () => {
    expect(originOf(item, { x: 680, y: 372 })).toBe("-180px 0%");
  });
});
