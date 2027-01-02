/**
 * How an open book lies: which pages are seen, what a turn shows, and where the pages are
 * on the screen. The 3D book and the flat page are both placed by this one layout, so that
 * one lies exactly over the other.
 */
import { PAGE_HEIGHT, PAGE_WIDTH } from "./types";

/** The window, and whether a finger works it, which makes its buttons larger. */
export type Viewport = { width: number; height: number; dpr: number; touch?: boolean };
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

/*
 * The editor round the book (DESIGN.md, Layout and Spacing), in CSS pixels: the rail at the left
 * edge, the left panel beside it and the properties panel at the right edge, and the dock under
 * the book. A phone has a thin row over the book, the bar of two rows under it, and its panels
 * from below; in a low window the dock stands upright at the right and there is neither row.
 * The styles hold the same sizes (app/editor.css).
 */
export const RAIL = 56;
export const LOW_RAIL = 48;
export const LEFT_PANEL = 248;
export const RIGHT_PANEL = 256;
/** The phone's thin row over the book. */
export const TOP_ROW = 56;
/** The phone's bar: the page buttons, and under them the tools. */
export const BAR = 112;
/** Under the book: the dock, and what stands free above and below it. */
export const DOCK = 84;
/** Beside it where the dock stands upright, two pieces wide at most. */
export const DOCK_BESIDE = 112;
/** Free round the book's room. */
const FREE = 12;
/** The buttons in the upper right corner, where the properties panel is folded: two pieces of a
    control, 32 px and 44 for a finger, 4 px apart and 8 px in from the edges. The book stays 4 px
    clear of them. */
const buttonsOf = ({ touch }: Viewport) => {
  const size = touch ? 44 : 32;
  return { width: 8 + size * 2 + 4 + 4, height: 8 + size + 4 };
};
/** What of the page stays in view above a panel from below, at the least. */
const KEPT = 180;

/** How the editor is laid: side by side, as a phone has it, or in a window under 500 px high. */
export type Shape = "wide" | "phone" | "low";
export const shapeOf = ({ width, height }: Pick<Viewport, "width" | "height">): Shape =>
  height < 500 ? "low" : width < 768 ? "phone" : "wide";

/** Whether both panels can stand open; else opening one folds the other. */
export const fitsBoth = (viewport: Viewport) => viewport.width >= 1280 && shapeOf(viewport) === "wide";

export const railWidth = (viewport: Viewport) => ({ wide: RAIL, low: LOW_RAIL, phone: 0 })[shapeOf(viewport)];

/** Which panels stand: the left one and the properties panel. */
export type Panels = { left: boolean; right: boolean };
export const NO_PANELS: Panels = { left: false, right: false };

/** How high a phone's panel rises over the bar: a share of the window, less where the page would
    otherwise be lost above it. */
export const sheetHeight = ({ height }: Viewport, side: "left" | "right") =>
  Math.max(0, Math.min(Math.round(height * (side === "left" ? 0.55 : 0.45)), height - TOP_ROW - BAR - KEPT));

/** What the interface takes of the window on each side: the book lies in what is left. */
export type Room = { left: number; right: number; top: number; bottom: number };
export function roomOf(viewport: Viewport, panels: Panels): Room {
  const shape = shapeOf(viewport);
  if (shape === "phone") {
    const up = panels.left ? "left" : panels.right ? "right" : null;
    return { left: 0, right: 0, top: TOP_ROW, bottom: BAR + (up ? sheetHeight(viewport, up) : 0) };
  }
  const low = shape === "low";
  return {
    left: railWidth(viewport) + (panels.left ? LEFT_PANEL : 0),
    right: (panels.right ? RIGHT_PANEL : 0) + (low ? DOCK_BESIDE : 0),
    top: FREE,
    bottom: low ? FREE : DOCK,
  };
}

/**
 * The book lies in the room the panels leave, in its middle and whole, and moves only as one of
 * them comes or goes. On a phone, where something is selected with the properties panel up,
 * `stands` is how far down its page, in page units: the page then keeps its size and moves up
 * behind the panel, far enough that the place is in view above it.
 */
export function openBookLayout(viewport: Viewport, panels: Panels = NO_PANELS, stands: number | null = null): Layout {
  const { dpr } = viewport;
  const shown = pagesShown(viewport);
  const phone = shapeOf(viewport) === "phone";
  const over = phone && panels.right && !panels.left && stands !== null;
  const inside = roomOf(viewport, over ? NO_PANELS : panels);
  const from = inside.left;
  const width = viewport.width - inside.left - inside.right;
  const rim = BINDING.block + BINDING.cover;
  const half = BINDING.gutter + PAGE_WIDTH + rim;
  const bookWidth = shown === 2 ? half * 2 : half + BINDING.sliver;
  // Sky is seen on every side of a phone's page; elsewhere 12 px stand free beside the book.
  const margin = phone ? width * 0.05 : FREE;
  const room = viewport.height - inside.top - inside.bottom;
  const bookHeight = PAGE_HEIGHT + rim * 2;
  let fit = Math.min((width - margin * 2) / bookWidth, room / bookHeight);
  // Where the book would reach under the corner's buttons it is made smaller, by its height or
  // by its width, whichever leaves it larger.
  if (shapeOf(viewport) === "wide" && !panels.right) {
    const corner = buttonsOf(viewport);
    const right = from + (width + bookWidth * fit) / 2;
    const top = inside.top + (room - bookHeight * fit) / 2;
    if (right > viewport.width - corner.width && top < corner.height) {
      const under = (room - 2 * (corner.height - inside.top)) / bookHeight;
      const beside = (2 * (viewport.width - corner.width - from) - width) / bookWidth;
      fit = Math.min(fit, Math.max(under, beside));
    }
  }

  // A page is 3k by 4k device pixels, so that both sides are whole and the shape is exact.
  const across = Math.max(3, Math.floor((PAGE_WIDTH * fit * dpr) / 3) * 3);
  const page = { width: across, height: (across / 3) * 4 };
  const scale = page.width / dpr / PAGE_WIDTH;
  const gutter = Math.max(1, Math.round(BINDING.gutter * scale * dpr));

  const spine =
    shown === 2
      ? Math.round((from + width / 2) * dpr)
      : Math.round((from + (width - bookWidth * scale) / 2 + BINDING.sliver * scale) * dpr);
  const rest = inside.top + (room - page.height / dpr) / 2;
  // Up until the place is in the middle of what is left in view: never down, and never so far
  // that the foot of the page passes above the panel.
  const foot = viewport.height - BAR - sheetHeight(viewport, "right");
  const lift = over
    ? Math.max(0, Math.min(rest + stands * scale - (TOP_ROW + foot) / 2, rest + page.height / dpr - (foot - 8)))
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
  // Round the spine, so that what the gutter's rounding leaves is shared by the two pages.
  return { x: was.spine - now.spine * scale, y: was.right.y - now.right.y * scale, scale };
}
