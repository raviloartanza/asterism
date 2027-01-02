// What a mount's piece shows (DESIGN.md, Interface Components, Mount): the upper left part of
// the photo, near enough that edge, corner, tape, and tear are told apart.
import { describe, expect, it } from "vitest";
import { nearView, PRINT_LONG } from "./mount-view";

const onTile = ({ scale, dx, dy }: ReturnType<typeof nearView>, x: number, y: number) => [x * scale + dx, y * scale + dy];

describe("the view of a mount's piece", () => {
  it.each([
    { width: 400, height: 300 },
    { width: 300, height: 400 },
    { width: 900, height: 300 },
  ])("stands the print's upper left corner a little inside the tile ($width by $height)", ({ width, height }) => {
    const view = nearView({ width, height }, 72);
    const [x, y] = onTile(view, -view.print.width / 2, -view.print.height / 2);
    expect(x / 72).toBeGreaterThan(0.2);
    expect(x / 72).toBeLessThan(0.35);
    expect(y).toBeCloseTo(x);
  });

  it("shows only a small part of the print, whatever its shape", () => {
    for (const size of [{ width: 400, height: 300 }, { width: 300, height: 400 }]) {
      const view = nearView(size, 72);
      expect(72 / view.scale).toBeLessThan(PRINT_LONG * 0.4);
    }
  });

  it("keeps the print's shape at a size of its own, so that the mount is to scale", () => {
    const { print } = nearView({ width: 1000, height: 500 }, 72);
    expect(print.width).toBe(PRINT_LONG);
    expect(print.height).toBe(PRINT_LONG / 2);
  });
});
