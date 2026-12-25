import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "./closed-book";
import { COVER_STARS, SQUARE } from "./constellation";

const { width, height, figure, title } = CLOSED_BOOK;
/** A star's rays, opened by a pointer, reach this far from its middle, in the cover's units. */
const RAYS = 75;

describe("the place of the figure and the title on the closed book", () => {
  it("keeps the figure's square on the board, clear of the hinge and the edges", () => {
    expect(figure.x).toBeGreaterThan(width * 0.087);
    expect(figure.x + figure.side).toBeLessThan(width * 0.97);
    expect(figure.y).toBeGreaterThan(height * 0.03);
  });

  it("has no star near the cover's edge", () => {
    for (const star of COVER_STARS) {
      const x = figure.x + (star.x * figure.side) / SQUARE;
      const y = figure.y + (star.y * figure.side) / SQUARE;
      expect(x).toBeGreaterThan(width * 0.087 + RAYS);
      expect(x).toBeLessThan(width - width * 0.08);
      expect(y).toBeGreaterThan(height * 0.07);
    }
  });

  it("stands the title below the figure, never touching it even with three lines", () => {
    const lowest = Math.max(...COVER_STARS.map((star) => figure.y + (star.y * figure.side) / SQUARE));
    const threeLines = 3 * title.size * title.leading;
    expect(title.y - threeLines / 2).toBeGreaterThan(lowest + RAYS);
    // And above the lower edge of the board.
    expect(title.y + threeLines / 2).toBeLessThan(height * 0.93);
  });

  it("centres both on the board to the right of the hinge", () => {
    expect(figure.x + figure.side / 2).toBeCloseTo(title.x, -1);
    expect(title.x - title.width / 2).toBeGreaterThan(width * 0.087);
    expect(title.x + title.width / 2).toBeLessThan(width);
  });
});
