/**
 * How an open book lies: which pages are seen, what a turn shows, and where the pages are
 * on the screen. The 3D book and the flat page are both placed by this one layout, so that
 * one lies exactly over the other.
 */
import { PAGE_HEIGHT, PAGE_WIDTH } from "./types";

export type Viewport = { width: number; height: number; dpr: number };
export type Rect = { x: number; y: number; width: number; height: number };

/** In page units: the channel on each side of the spine, the page block's and the cover's rim. */
export const BINDING = { gutter: 9, block: 16, cover: 30, sliver: 56 } as const;

export type PagesShown = 1 | 2;

/** DESIGN.md, Layout: two facing pages from 1024 px; a tablet follows the way it is held. */
export function pagesShown({ width, height }: Viewport): PagesShown {
  if (width >= 1024) return 2;
  if (width >= 768 && width > height) return 2;
  return 1;
}

export type Layout = {
  viewport: Viewport;
  shown: PagesShown;
  /** One page in device pixels: what its pictures are drawn at. */
  page: { width: number; height: number };
  /** CSS pixels per page unit. */
  scale: number;
  /** The spine's place from the left, and half the channel about it, in CSS pixels. */
  spine: number;
  gutter: number;
  left: Rect | null;
  right: Rect;
};

/**
 * The rows of the dock under the open book: on a phone held upright the page buttons are its
 * upper row (app/globals.css has the same rule).
 */
export function dockRows(width: number, height: number): 1 | 2 {
  return (width < 768 && height >= 500) || width < 600 ? 2 : 1;
}

/** An edge of the window a panel stands at, and how much of the window it takes. */
export type PanelPlace = { side: "left" | "right" | "bottom"; size: number };

/**
 * Where the properties panel stands (DESIGN.md, Layout): a plate at the right edge of a laptop
 * and of a tablet held sideways, from the bottom of an upright tablet and of a phone, and at the
 * left of a window too low to give it the bottom.
 */
export function panelPlace({ width, height }: Viewport): PanelPlace {
  if (width > height && height < 500) return { side: "left", size: Math.min(340, Math.round(width * 0.45)) };
  if (width >= 1024) return { side: "right", size: 320 };
  if (width >= 768 && width > height) return { side: "right", size: 300 };
  return { side: "bottom", size: Math.round(height * (width >= 768 ? 0.4 : 0.45)) };
}

/**
 * Where a catalogue stands, such as the page overview (DESIGN.md, Layout): a plate at the left
 * edge of a laptop and of a window too low to give it the bottom, and from the bottom of a
 * tablet, 45% high, and of a phone, 55% high.
 */
export function cataloguePlace({ width, height }: Viewport): PanelPlace {
  if (width > height && height < 500) return { side: "left", size: Math.min(340, Math.round(width * 0.45)) };
  if (width >= 1024) return { side: "left", size: 340 };
  return { side: "bottom", size: Math.round(height * (width >= 768 ? 0.45 : 0.55)) };
}

/** The two kinds of panel the book makes way for; one stands at a time. */
export type PanelKind = "properties" | "catalogue";
export const placeOf = (viewport: Viewport, panel: PanelKind) =>
  panel === "catalogue" ? cataloguePlace(viewport) : panelPlace(viewport);

/** What is kept free under the book: for the dock, or for a panel that comes from below. */
export function keptUnder({ width, height }: Viewport, place: PanelPlace | null): number {
  if (place?.side === "bottom") return place.size + 8;
  // The dock takes its second row by the window's width; a plate at the right leaves it room.
  const beside = place?.side === "left" ? place.size : 0;
  return dockRows(width - beside, height) === 2 ? 136 : height < 500 ? 76 : 88;
}

/** What is kept free above the book: the row with the way back and the title. */
export const TOP_ROW = 60;

/**
 * `panel`: the one that is open, if any. The book moves aside, or up, and stays whole. Where
 * something is selected on a phone with the properties panel, `stands` is how far down its
 * page, in page units: the page then keeps its size and moves up behind a panel from below,
 * far enough that the place is in view above it.
 */
export function openBookLayout(viewport: Viewport, panel: PanelKind | null = null, stands: number | null = null): Layout {
  const { dpr } = viewport;
  const shown = pagesShown(viewport);
  const asked = panel ? placeOf(viewport, panel) : null;
  const over =
    panel === "properties" && asked?.side === "bottom" && viewport.width < 768 && stands !== null ? asked : null;
  const place = over ? null : asked;
  const beside = place && place.side !== "bottom" ? place.size : 0;
  const from = place?.side === "left" ? beside : 0;
  const width = viewport.width - beside;
  // A panel from the bottom holds the page buttons itself.
  const { height } = viewport;
  const under = keptUnder(viewport, place);
  const rim = BINDING.block + BINDING.cover;
  const half = BINDING.gutter + PAGE_WIDTH + rim;
  const bookWidth = shown === 2 ? half * 2 : half + BINDING.sliver;
  // Sky is seen on every side (DESIGN.md, Layout): beside two pages 3% of the width, and beside
  // one page 4% on a tablet and 5% on a phone.
  const margin = shown === 2 ? Math.max(16, width * 0.03) : width * (width < 768 ? 0.05 : 0.04);
  const room = height - TOP_ROW - under;
  const fit = Math.min((width - margin * 2) / bookWidth, room / (PAGE_HEIGHT + rim * 2));

  // A page is 3k by 4k device pixels, so that both sides are whole and the shape is exact.
  const across = Math.max(3, Math.floor((PAGE_WIDTH * fit * dpr) / 3) * 3);
  const page = { width: across, height: (across / 3) * 4 };
  const scale = page.width / dpr / PAGE_WIDTH;
  const gutter = Math.max(1, Math.round(BINDING.gutter * scale * dpr));

  const spine =
    shown === 2
      ? Math.round((from + width / 2) * dpr)
      : Math.round((from + (width - bookWidth * scale) / 2 + BINDING.sliver * scale) * dpr);
  const rest = TOP_ROW + (room - page.height / dpr) / 2;
  // Up until the place is in the middle of what is left in view: never down, and never so far
  // that the foot of the page passes above the panel.
  const lift =
    over && stands !== null
      ? Math.max(
          0,
          Math.min(
            rest + stands * scale - (TOP_ROW + height - over.size) / 2,
            rest + page.height / dpr - (height - over.size - 8),
          ),
        )
      : 0;
  const top = Math.round((rest - lift) * dpr);
  const at = (x: number): Rect => ({
    x: x / dpr,
    y: top / dpr,
    width: page.width / dpr,
    height: page.height / dpr,
  });

  return {
    viewport,
    shown,
    page,
    scale,
    spine: spine / dpr,
    gutter: gutter / dpr,
    left: shown === 2 ? at(spine - gutter - page.width) : null,
    right: at(spine + gutter),
  };
}

/** What the open book covers of the window, board to board. */
export function coverRect({ shown, spine, scale, right }: Layout): Rect {
  const rim = (BINDING.block + BINDING.cover) * scale;
  const x = spine - (shown === 2 ? (BINDING.gutter + PAGE_WIDTH) * scale + rim : BINDING.sliver * scale);
  return { x, y: right.y - rim, width: right.x + right.width + rim - x, height: right.height + rim * 2 };
}

/** The pages seen when `index` is on view: a pair, or one page on a small screen. */
export function viewOf(index: number, shown: PagesShown, count = Infinity) {
  if (shown === 1) return { first: index, left: null, right: index };
  const first = index - (index % 2);
  return { first, left: first, right: first + 1 < count ? first + 1 : null };
}

export type Turn = {
  /** The first page seen once the sheet has landed. */
  to: number;
  /** The sheet's two sides, by page index. A back of null is the paper's own back. */
  front: number;
  back: number | null;
  /** What lies under the sheet while it is in the air. */
  under: { left: number | null; right: number | null };
};

/**
 * The sheet of a turn from `first`, the way of `direction`, to the view next to it or, for a
 * jump from the overview of pages, to `to`, the first page of any other view: one sheet that
 * carries the page in view on one side and the page asked for on the other.
 */
export function turnOf(
  first: number,
  direction: 1 | -1,
  shown: PagesShown,
  count: number,
  to: number = first + direction * shown,
): Turn | null {
  if (to < 0 || to >= count || to === first) return null;
  // The sheet and what lies under it are the same whichever way it goes.
  const [low, high] = [Math.min(first, to), Math.max(first, to)];
  if (shown === 1) return { to, front: low, back: null, under: { left: null, right: high } };
  return {
    to,
    front: low + 1,
    back: high,
    under: { left: low, right: high + 1 < count ? high + 1 : null },
  };
}

/** One picture: a page, on the side of the spine it lies on. */
export type Side = {
  index: number;
  /** The page itself; its paper alone; or its back, with the writing faintly through it. */
  face: "page" | "blank" | "through";
  spine: "left" | "right";
};
export type Sides = [left: Side | null, right: Side | null];

const onLeft = (index: number): Side => ({ index, face: "page", spine: "right" });
const onRight = (index: number): Side => ({ index, face: "page", spine: "left" });
const paperOf = (index: number): Side => ({ index, face: "blank", spine: "right" });

/** What lies at rest on each side of the spine with `first` on view. */
export function restingSides(first: number, shown: PagesShown, count: number): Sides {
  if (shown === 2) return [onLeft(first), first + 1 < count ? onRight(first + 1) : null];
  // One page: what shows left of it is the paper of the sheets already turned.
  return [first > 0 ? paperOf(first - 1) : null, onRight(first)];
}

/** The two sides of the sheet in the air, and the pages at rest before, under, and after. */
export function sheetSides(first: number, direction: 1 | -1, shown: PagesShown, count: number, target?: number) {
  const turn = turnOf(first, direction, shown, count, target);
  if (!turn) return null;
  const { to, front, back, under } = turn;
  const beneath: Sides =
    shown === 2
      ? [under.left === null ? null : onLeft(under.left), under.right === null ? null : onRight(under.right)]
      : [front > 0 ? paperOf(front - 1) : null, under.right === null ? null : onRight(under.right)];
  return {
    to,
    front: onRight(front),
    back: back === null ? ({ index: front, face: "through", spine: "right" } as Side) : onLeft(back),
    before: restingSides(first, shown, count),
    under: beneath,
    after: restingSides(to, shown, count),
  };
}

/** The corner of the sheet that is held: at the head of the page or at its foot. */
export type Held = "top" | "bottom";

/** How far into the page a corner reaches, and how far past its edge, in CSS pixels. */
const CORNER = { in: 48, out: 20 };

/** The page corner at a point, if a turn can be started by dragging it. */
export function cornerAt(layout: Layout, point: { x: number; y: number }) {
  const { left, right } = layout;
  const zones = [
    { direction: 1 as const, edge: right.x + right.width, inward: -1 },
    { direction: -1 as const, edge: (left ?? right).x, inward: 1 },
  ];
  for (const { direction, edge, inward } of zones) {
    const across = (point.x - edge) * inward;
    if (across < -CORNER.out || across > CORNER.in) continue;
    for (const [held, end, toward] of [
      ["top", right.y, 1],
      ["bottom", right.y + right.height, -1],
    ] as const) {
      const down = (point.y - end) * toward;
      if (down >= -CORNER.out && down <= CORNER.in) return { direction, held: held as Held };
    }
  }
  return null;
}

/** Where the held corner lies before a turn: on the right going on, on the left going back. */
export function cornerOf(layout: Layout, direction: 1 | -1, held: Held) {
  const { spine, gutter, right } = layout;
  return {
    x: spine + direction * (gutter + right.width),
    y: held === "top" ? right.y : right.y + right.height,
  };
}

/**
 * The way from one layout to the next: what, laid over the new one as `translate(x, y)
 * scale(scale)` from the top left corner, puts its pages where they were. The pages, the
 * canvas, and the camera then travel back to nothing as one.
 */
export function glide(was: Layout, now: Layout) {
  const scale = was.right.width / now.right.width;
  return { x: was.right.x - now.right.x * scale, y: was.right.y - now.right.y * scale, scale };
}
