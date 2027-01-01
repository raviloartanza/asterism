import { describe, expect, it } from "vitest";
import {
  dockRows,
  openBookLayout,
  pagesShown,
  panelPlace,
  cataloguePlace,
  turnOf,
  BINDING,
  coverRect,
  viewOf,
  type Viewport,
  restingSides,
  sheetSides,
  cornerAt,
  cornerOf,
  glide,
} from "./open-book";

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

  /** From the sliver of the page before, left of the spine, to the far board. */
  const across = ({ right, spine, scale }: ReturnType<typeof openBookLayout>) =>
    right.x + right.width + (BINDING.block + BINDING.cover) * scale - (spine - BINDING.sliver * scale);

  it.each([
    ["a phone", phone, 0.9],
    ["a tablet held upright", tablet, 0.92],
  ] as const)("shows %s one page, the book most of the width, with sky on every side", (_, viewport, share) => {
    const layout = openBookLayout(viewport);
    expect(layout.left).toBeNull();
    expect(across(layout) / viewport.width).toBeCloseTo(share, 2);
    const left = layout.spine - BINDING.sliver * layout.scale;
    expect(left).toBeCloseTo(viewport.width - left - across(layout), 0);
    expect(layout.right.y).toBeGreaterThan(40);
    expect(viewport.height - layout.right.y - layout.right.height).toBeGreaterThan(40);
  });

  it.each([laptop, tablet, phone])("says what its boards cover, from their far edge to their far edge, %o", (viewport) => {
    const layout = openBookLayout(viewport);
    const { x, y, width, height } = coverRect(layout);
    const rim = (BINDING.block + BINDING.cover) * layout.scale;
    const left = layout.left ? layout.left.x - rim : layout.spine - BINDING.sliver * layout.scale;
    expect(x).toBeCloseTo(left, 0);
    expect(x + width).toBeCloseTo(layout.right.x + layout.right.width + rim, 0);
    expect(y).toBeCloseTo(layout.right.y - rim, 6);
    expect(height).toBeCloseTo(layout.right.height + rim * 2, 6);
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

  it("turns one sheet to a page far off: it leaves the one in view, and lands on the one asked for", () => {
    // From the first two of twelve to the ninth and tenth: the right page is the sheet's
    // front, the ninth its back, and the tenth lies under it.
    expect(sheetSides(0, 1, 2, 12, 8)).toMatchObject({
      to: 8,
      front: page(1, "left"),
      back: page(8, "right"),
      under: [page(0, "right"), page(9, "left")],
    });
    // And back again, the same sheet the other way.
    expect(sheetSides(8, -1, 2, 12, 0)).toMatchObject({ to: 0, front: page(1, "left"), back: page(8, "right") });
    // One page: the page in view lifts, and the one asked for lies under it.
    expect(sheetSides(2, 1, 1, 12, 7)).toMatchObject({ to: 7, front: page(2, "left"), under: [blank(1), page(7, "left")] });
    expect(sheetSides(0, 1, 2, 12, 0)).toBeNull();
    expect(sheetSides(0, 1, 2, 12, 12)).toBeNull();
  });

  it("has no sheet past either end", () => {
    expect(sheetSides(0, -1, 2, 12)).toBeNull();
    expect(sheetSides(10, 1, 2, 12)).toBeNull();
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

describe("the lower edge and the panels (DESIGN.md, Layout)", () => {
  const rects = (layout: ReturnType<typeof openBookLayout>) => [layout.left, layout.right].filter((rect) => rect !== null);
  const below = (viewport: Viewport) => viewport.height - (openBookLayout(viewport).right.y + openBookLayout(viewport).right.height);

  it("keeps room below the book for the dock: two rows on a phone held upright, else one", () => {
    expect(dockRows(390, 844)).toBe(2);
    expect(dockRows(320, 568)).toBe(2);
    expect(dockRows(820, 1180)).toBe(1);
    expect(dockRows(1440, 900)).toBe(1);
    // The dock is 68 px high in one row and 114 in two, and stands 12 px from the edge.
    for (const viewport of [tablet, laptop, { width: 1024, height: 700, dpr: 1 }]) {
      expect(below(viewport)).toBeGreaterThanOrEqual(88);
    }
    expect(below(phone)).toBeGreaterThanOrEqual(134);
  });

  it("keeps one row in a window on its side and low, where two would take a fifth of the page", () => {
    expect(dockRows(844, 390)).toBe(1);
    expect(dockRows(667, 375)).toBe(1);
    expect(below({ width: 844, height: 390, dpr: 3 })).toBeGreaterThanOrEqual(68);
    expect(below({ width: 844, height: 390, dpr: 3 })).toBeLessThan(100);
  });

  it.each([
    ["a laptop", laptop, 320],
    ["a tablet held sideways", { width: 1000, height: 700, dpr: 2 }, 300],
  ])("stands the properties panel at the right of %s, and the whole book moves aside", (_, viewport, size) => {
    expect(panelPlace(viewport)).toEqual({ side: "right", size });
    const layout = openBookLayout(viewport, "properties");
    expect(layout.shown).toBe(2);
    for (const rect of rects(layout)) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(viewport.width - size);
      expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height - 70);
    }
    // In the middle of the room that is left.
    expect(layout.spine).toBeCloseTo((viewport.width - size) / 2, 0);
    expect(layout.right.x - layout.spine).toBeCloseTo(layout.spine - (layout.left!.x + layout.left!.width), 6);
  });

  it("raises it from the bottom of an upright tablet, and the page stays whole above it", () => {
    expect(panelPlace(tablet)).toEqual({ side: "bottom", size: Math.round(1180 * 0.4) });
    const layout = openBookLayout(tablet, "properties", 1400);
    expect(layout.shown).toBe(openBookLayout(tablet).shown);
    for (const rect of rects(layout)) {
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.y + rect.height).toBeLessThanOrEqual(tablet.height - panelPlace(tablet).size);
    }
  });

  it.each([phone, { width: 320, height: 568, dpr: 2 }])(
    "keeps a phone's page its size, and moves it up until what is selected stands in view ($width)",
    (viewport) => {
      const { side, size } = panelPlace(viewport);
      expect(side).toBe("bottom");
      const was = openBookLayout(viewport).right;
      const foot = viewport.height - size;
      /** Where a place so far down the page is seen, with the panel up. */
      const seenAt = (at: number) => {
        const layout = openBookLayout(viewport, "properties", at);
        expect([layout.right.x, layout.right.width, layout.right.height]).toEqual([was.x, was.width, was.height]);
        return { top: layout.right.y, at: layout.right.y + at * layout.scale };
      };
      for (const at of [40, 400, 720, 1000, 1400]) {
        const seen = seenAt(at);
        expect(seen.at).toBeGreaterThanOrEqual(0);
        expect(seen.at).toBeLessThan(foot);
        // Never down, and never so far that the page's foot passes above the panel.
        expect(seen.top).toBeLessThanOrEqual(was.y);
        expect(seen.top + was.height).toBeGreaterThanOrEqual(Math.min(foot - 9, was.y + was.height - 1));
      }
      // Near the head of the page nothing need move.
      expect(seenAt(40).top).toBe(was.y);
      expect(seenAt(1400).top).toBeLessThan(was.y);
    },
  );

  it("shows a phone's whole page above the panel while nothing is selected, as for its paper", () => {
    const layout = openBookLayout(phone, "properties");
    expect(layout.right.y).toBeGreaterThanOrEqual(0);
    expect(layout.right.y + layout.right.height).toBeLessThanOrEqual(phone.height - panelPlace(phone).size);
    expect(layout.right.width).toBeLessThan(openBookLayout(phone).right.width);
  });

  it("stands a catalogue at the left of a laptop, and from the bottom of a tablet and a phone", () => {
    expect(cataloguePlace(laptop)).toEqual({ side: "left", size: 340 });
    expect(cataloguePlace(tablet)).toEqual({ side: "bottom", size: Math.round(1180 * 0.45) });
    expect(cataloguePlace(phone)).toEqual({ side: "bottom", size: Math.round(844 * 0.55) });
    expect(cataloguePlace({ width: 844, height: 390, dpr: 3 })).toEqual({ side: "left", size: 340 });
    // The book moves aside, or up, and stays whole.
    const beside = openBookLayout(laptop, "catalogue");
    for (const rect of rects(beside)) expect(rect.x).toBeGreaterThanOrEqual(340);
    const above = openBookLayout(phone, "catalogue", 1400);
    expect(above.right.y).toBeGreaterThanOrEqual(0);
    expect(above.right.y + above.right.height).toBeLessThanOrEqual(phone.height - cataloguePlace(phone).size);
  });

  it("stands it at the left of a window too low to give it the bottom", () => {
    expect(panelPlace({ width: 844, height: 390, dpr: 3 })).toEqual({ side: "left", size: 340 });
    expect(panelPlace({ width: 667, height: 375, dpr: 2 })).toEqual({ side: "left", size: 300 });
    expect(panelPlace({ width: 1200, height: 480, dpr: 1 })).toEqual({ side: "left", size: 340 });
    const layout = openBookLayout({ width: 844, height: 390, dpr: 3 }, "properties");
    for (const rect of rects(layout)) expect(rect.x).toBeGreaterThanOrEqual(340);
  });
});

describe("the way from one layout to another", () => {
  const sizes = [
    { width: 1440, height: 900, dpr: 1 },
    { width: 820, height: 1180, dpr: 2 },
    { width: 390, height: 844, dpr: 3 },
  ];

  it.each(sizes)("puts every page of the new one where it was in the old, at $width", (viewport) => {
    const [was, now] = [openBookLayout(viewport), openBookLayout(viewport, "properties")];
    const { x, y, scale } = glide(was, now);
    for (const side of ["left", "right"] as const) {
      const [from, to] = [was[side], now[side]];
      if (!from || !to) continue;
      // To a pixel: the gutter is rounded to whole device pixels in each.
      const off = [x + to.x * scale - from.x, y + to.y * scale - from.y, to.width * scale - from.width, to.height * scale - from.height];
      expect(Math.max(...off.map(Math.abs))).toBeLessThanOrEqual(1);
    }
  });
});
