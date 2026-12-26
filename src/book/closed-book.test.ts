import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "./closed-book";
import { COVER_STARS, SQUARE } from "./constellation";
import { BINDING } from "./open-book";
import { PAGE_HEIGHT, PAGE_WIDTH } from "./types";

const { width, height, figure, title, clasp, spine, frame, sheet } = CLOSED_BOOK;
/** A star's rays, opened by a pointer, reach this far from its middle, in the cover's units. */
const RAYS = 75;
/** And with the pointer on it, this far: where nothing of the clasp may lie. */
const NEAR = 92;

const starAt = (star: (typeof COVER_STARS)[number]) => ({
  x: figure.x + (star.x * figure.side) / SQUARE,
  y: figure.y + (star.y * figure.side) / SQUARE,
});

describe("the place of the figure and the title on the closed book", () => {
  it("keeps the figure's square on the board, clear of the hinge and the edges", () => {
    expect(figure.x).toBeGreaterThan(width * 0.087);
    expect(figure.x + figure.side).toBeLessThan(width * 0.97);
    expect(figure.y).toBeGreaterThan(height * 0.03);
  });

  it("has no star near the cover's edge", () => {
    for (const star of COVER_STARS) {
      const { x, y } = starAt(star);
      expect(x).toBeGreaterThan(width * 0.087 + RAYS);
      expect(x).toBeLessThan(width - width * 0.08);
      expect(y).toBeGreaterThan(height * 0.07);
    }
  });

  it("stands the title below the figure, never touching it even with three lines", () => {
    const lowest = Math.max(...COVER_STARS.map((star) => starAt(star).y));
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

describe("the closed book as a thing", () => {
  it("is the board under one half of the open book", () => {
    const rim = BINDING.block + BINDING.cover;
    expect(width).toBe(BINDING.gutter + PAGE_WIDTH + rim);
    expect(height).toBe(PAGE_HEIGHT + 2 * rim);
  });

  it("lays the clasp's tongue where it touches no star and no title", () => {
    const from = clasp.y - clasp.width / 2;
    const to = clasp.y + clasp.width / 2;
    const left = width - clasp.reach;
    for (const star of COVER_STARS) {
      const { x, y } = starAt(star);
      const clear = x + NEAR < left || y + NEAR < from || y - NEAR > to;
      expect(clear, `star at ${x}, ${y}`).toBe(true);
    }
    expect(to).toBeLessThan(title.y - (3 * title.size * title.leading) / 2);
  });

  it("turns the board in a joint clear of the figure", () => {
    expect(spine.joint[0]).toBeGreaterThanOrEqual(spine.round);
    expect(spine.joint[1]).toBeLessThan(figure.x);
  });

  it("has five raised bands up the spine, evenly inside it, with room between for the title", () => {
    expect(spine.bands).toHaveLength(5);
    const steps = spine.bands.map((band, at) => band - (spine.bands[at - 1] ?? 0));
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(spine.bands[4]).toBeLessThan(height);
    // The title runs the length of the longest panel.
    const panel = [spine.title.from, spine.title.to];
    expect(spine.bands.filter((band) => band > panel[0] && band < panel[1])).toHaveLength(0);
    expect(panel[1] - panel[0]).toBeGreaterThan(height * 0.38);
  });

  it("is pictured with room round its cover for what stands out of it", () => {
    expect(frame.right).toBeGreaterThan(frame.left);
    for (const margin of Object.values(frame)) expect(margin).toBeGreaterThan(0);
  });

  it("keeps the gold of the cover and of the spine apart on one sheet", () => {
    expect(sheet.front).toEqual({ x: 0, width });
    expect(sheet.spine.x).toBeGreaterThan(sheet.front.x + sheet.front.width);
    expect(sheet.spine.x + sheet.spine.width).toBe(sheet.width);
    expect(sheet.height).toBe(height);
  });
});
