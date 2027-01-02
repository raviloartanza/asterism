/**
 * Where the item bar stands by the selected item (DESIGN.md, Layout): 12 px above it, below
 * it where there is no room, always inside the window and never over a handle.
 */
export type Around = { left: number; top: number; right: number; bottom: number };

/** Between the bar and its item, from a handle, and from the window's edges, in CSS pixels. */
const GAP = 12;
const CLEAR = 4;
const EDGE = 8;

/** The point of a bar at `place` that lies toward its item: what it grows out of, and into. */
export const originOf = (item: Around, place: { x: number; y: number }) =>
  `${(item.left + item.right) / 2 - place.x}px ${place.y < item.top ? "100%" : "0%"}`;

export function barPlace(
  item: Around,
  /** What the item's handles take, to be touched. */
  handles: Around,
  bar: { width: number; height: number },
  /** Where the bar may stand: the window less the top row, the dock, and a panel. */
  room: Around,
) {
  const middle = (item.left + item.right) / 2;
  const x = Math.min(Math.max(middle - bar.width / 2, room.left + EDGE), room.right - EDGE - bar.width);
  const above = Math.min(item.top - GAP, handles.top - CLEAR) - bar.height;
  if (above >= room.top) return { x, y: above };
  const below = Math.max(item.bottom + GAP, handles.bottom + CLEAR);
  // An item that fills the window leaves no side of it: the bar lies on it, at the top.
  return { x, y: below + bar.height <= room.bottom ? below : room.top };
}
