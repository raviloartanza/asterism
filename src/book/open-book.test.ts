import { describe, expect, it } from "vitest";
import { liftedSides, openBookLayout, pagesShown, turnOf, viewOf, type Viewport, restingSides, sheetSides, cornerAt, cornerOf } from "./open-book";

const laptop: Viewport = { width: 1440, height: 900, dpr: 1 };
const tablet: Viewport = { width: 820, height: 1180, dpr: 2 };
const phone: Viewport = { width: 390, height: 844, dpr: 3 };

describe("how many pages lie open (DESIGN.md, Layout)", () => {
  it("is two on the laptop, one on the phone", () => {
    expect(pagesShown(laptop)).toBe(2);
    expect(pagesShown(phone)).toBe(1);
  });

  it("follows the way a tablet is held", () => {
    expect(pagesShown(tablet)).toBe(1);
    expect(pagesShown({ width: 1000, height: 700, dpr: 2 })).toBe(2);
  });

  it("stays two on a laptop window from 1024 px, whatever its height", () => {
    expect(pagesShown({ width: 1024, height: 1300, dpr: 1 })).toBe(2);
  });
});

describe("where the open book lies", () => {
  const cases: Viewport[] = [
    laptop,
    tablet,
    phone,
    { width: 1536, height: 730, dpr: 1.25 },
    { width: 844, height: 390, dpr: 3 },
    { width: 320, height: 568, dpr: 2 },
  ];

  it.each(cases)("puts 3:4 pages on whole device pixels inside %o", (viewport) => {
    const layout = openBookLayout(viewport);
    const rects = [layout.left, layout.right].filter((rect) => rect !== null);
    expect(rects).toHaveLength(layout.shown);
    for (const rect of rects) {
      for (const value of [rect.x, rect.y, rect.width, rect.height]) {
        expect(value * viewport.dpr).toBeCloseTo(Math.round(value * viewport.dpr), 6);
      }
      expect(rect.width * 4).toBeCloseTo(rect.height * 3, 6);
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width);
      expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height);
    }
    expect(layout.page.width).toBe(Math.round(layout.right.width * viewport.dpr));
    expect(layout.scale).toBeCloseTo(layout.right.width / 1080, 9);
  });

  it("lays two pages evenly about the spine", () => {
    const layout = openBookLayout(laptop);
    expect(layout.right.x - layout.spine).toBeCloseTo(layout.spine - (layout.left!.x + layout.left!.width), 6);
    expect(layout.right.y).toBe(layout.left!.y);
  });

  it("gives a phone's one page nearly the whole width", () => {
    const layout = openBookLayout(phone);
    expect(layout.left).toBeNull();
    expect(layout.right.width).toBeGreaterThan(phone.width * 0.87);
    expect(layout.spine).toBeGreaterThan(0);
  });

  it("opens a channel as wide as the book asks, its pages the same size and whole", () => {
    const [usual, wide] = [openBookLayout(laptop), openBookLayout(laptop, { channel: 30 })];
    expect(wide.page).toEqual(usual.page);
    expect(wide.gutter).toBeGreaterThan(2.5 * usual.gutter);
    expect(wide.gutter).toBeCloseTo(30 * wide.scale, 0);
    expect(wide.right.x - wide.spine).toBeCloseTo(wide.gutter, 6);
    expect(wide.spine - (wide.left!.x + wide.left!.width)).toBeCloseTo(wide.gutter, 6);
    // On one page, which is as wide as the window lets it be, it costs a few pixels of it.
    const [one, ringed] = [openBookLayout(phone), openBookLayout(phone, { channel: 30 })];
    expect(ringed.right.width).toBeGreaterThan(one.right.width * 0.97);
    expect(ringed.right.x + ringed.right.width).toBeLessThanOrEqual(phone.width);
  });

  it("says that a leaf on a wire lies flat, with no fold to be shaded", () => {
    expect(openBookLayout(laptop).fold).toBe(true);
    expect(openBookLayout(laptop, { channel: 32, punch: 26 }).fold).toBe(false);
  });

  it("leaves room for the controls below the book", () => {
    const layout = openBookLayout(laptop);
    expect(laptop.height - (layout.right.y + layout.right.height)).toBeGreaterThanOrEqual(64);
  });
});

describe("which pages are seen, and what a turn does", () => {
  const count = 12;

  it("shows pairs on two pages, and one page at a time on one", () => {
    expect(viewOf(5, 2)).toEqual({ first: 4, left: 4, right: 5 });
    expect(viewOf(5, 1)).toEqual({ first: 5, left: null, right: 5 });
    expect(viewOf(10, 2, 11)).toEqual({ first: 10, left: 10, right: null });
  });

  it("turns a two-page spread on one sheet: its front and its back", () => {
    expect(turnOf(2, 1, 2, count)).toEqual({
      to: 4,
      front: 3,
      back: 4,
      under: { left: 2, right: 5 },
    });
    // Backwards the same kind of sheet comes back from the left.
    expect(turnOf(4, -1, 2, count)).toEqual({
      to: 2,
      front: 3,
      back: 4,
      under: { left: 2, right: 5 },
    });
  });

  it("turns one page at a time on one page, with the paper's back", () => {
    expect(turnOf(3, 1, 1, count)).toEqual({
      to: 4,
      front: 3,
      back: null,
      under: { left: null, right: 4 },
    });
    expect(turnOf(4, -1, 1, count)).toEqual({
      to: 3,
      front: 3,
      back: null,
      under: { left: null, right: 4 },
    });
  });

  it("stops at both ends", () => {
    expect(turnOf(0, -1, 2, count)).toBeNull();
    expect(turnOf(10, 1, 2, count)).toBeNull();
    expect(turnOf(11, 1, 1, count)).toBeNull();
    expect(turnOf(0, -1, 1, count)).toBeNull();
  });

  it("shows a blank side where an odd book has no page", () => {
    expect(turnOf(8, 1, 2, 11)).toEqual({ to: 10, front: 9, back: 10, under: { left: 8, right: null } });
  });
});

describe("what is painted where", () => {
  const page = (index: number, spine: "left" | "right") => ({ index, face: "page", spine });
  const blank = (index: number) => ({ index, face: "blank", spine: "right" });

  it("rests two facing pages, the spine between them", () => {
    expect(restingSides(2, 2, 12)).toEqual([page(2, "right"), page(3, "left")]);
  });

  it("rests one page, with blank paper on the sliver once a page has been turned", () => {
    expect(restingSides(0, 1, 12)).toEqual([null, page(0, "left")]);
    expect(restingSides(3, 1, 12)).toEqual([blank(2), page(3, "left")]);
  });

  it("puts the two real pages on the two sides of the sheet", () => {
    expect(sheetSides(2, 1, 2, 12)).toEqual({
      to: 4,
      front: page(3, "left"),
      back: page(4, "right"),
      before: [page(2, "right"), page(3, "left")],
      under: [page(2, "right"), page(5, "left")],
      after: [page(4, "right"), page(5, "left")],
    });
  });

  it("is the same sheet on the way back", () => {
    const back = sheetSides(4, -1, 2, 12)!;
    expect([back.front, back.back]).toEqual([page(3, "left"), page(4, "right")]);
    expect(back.under).toEqual([page(2, "right"), page(5, "left")]);
    expect(back.after).toEqual([page(2, "right"), page(3, "left")]);
  });

  it("gives the sheet of a one-page view its own paper for a back, the writing through it", () => {
    expect(sheetSides(3, 1, 1, 12)).toEqual({
      to: 4,
      front: page(3, "left"),
      back: { index: 3, face: "through", spine: "right" },
      before: [blank(2), page(3, "left")],
      under: [blank(2), page(4, "left")],
      after: [blank(3), page(4, "left")],
    });
  });

  it("has no sheet past either end", () => {
    expect(sheetSides(0, -1, 2, 12)).toBeNull();
    expect(sheetSides(10, 1, 2, 12)).toBeNull();
  });
});

describe("the leaves that lift with the cover", () => {
  const right = (index: number) => ({ index, face: "page", spine: "left" });
  const left = (index: number) => ({ index, face: "page", spine: "right" });

  it("are the sheet of the right page and the sheet under it, both sides, and the page below", () => {
    expect(liftedSides(2, 2, 12)).toEqual({ over: right(3), back: left(4), below: right(5), underside: left(6), under: right(7) });
  });

  it("are the same on one page, their backs the paper with the writing faintly through", () => {
    const through = (index: number) => ({ index, face: "through", spine: "right" });
    expect(liftedSides(3, 1, 12)).toEqual({ over: right(3), back: through(3), below: right(4), underside: through(4), under: right(5) });
  });

  it("end where the book ends", () => {
    expect(liftedSides(10, 2, 12)).toEqual({ over: right(11), back: { index: 11, face: "through", spine: "right" }, below: null, underside: null, under: null });
    expect(liftedSides(8, 2, 12)).toEqual({ over: right(9), back: left(10), below: right(11), underside: { index: 11, face: "through", spine: "right" }, under: null });
  });

  it("are none where no page lies to the right", () => {
    expect(liftedSides(10, 2, 11)).toBeNull();
  });
});

describe("the corners a page is turned by", () => {
  const two = openBookLayout(laptop);
  const one = openBookLayout(phone);

  it("turns forward from the outer corners of the right page", () => {
    const { x, y, width, height } = two.right;
    expect(cornerAt(two, { x: x + width - 10, y: y + 10 })).toEqual({ direction: 1, held: "top" });
    expect(cornerAt(two, { x: x + width - 10, y: y + height - 10 })).toEqual({ direction: 1, held: "bottom" });
  });

  it("turns back from the outer corners of the left page", () => {
    const { x, y, height } = two.left!;
    expect(cornerAt(two, { x: x + 10, y: y + height - 10 })).toEqual({ direction: -1, held: "bottom" });
  });

  it("turns back from the spine side of a single page", () => {
    const { x, y } = one.right;
    expect(cornerAt(one, { x: x + 8, y: y + 8 })).toEqual({ direction: -1, held: "top" });
  });

  it("leaves the rest of the page, and the table, alone", () => {
    const { x, y, width, height } = two.right;
    expect(cornerAt(two, { x: x + width / 2, y: y + 10 })).toBeNull();
    expect(cornerAt(two, { x: x + width - 10, y: y + height / 2 })).toBeNull();
    expect(cornerAt(two, { x: x + width + 60, y: y + 10 })).toBeNull();
  });

  it("knows where the held corner lies before the turn", () => {
    const { x, y, width, height } = two.right;
    expect(cornerOf(two, 1, "bottom")).toEqual({ x: x + width, y: y + height });
    expect(cornerOf(two, -1, "top").x).toBeCloseTo(two.left!.x, 6);
  });
});
