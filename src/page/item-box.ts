/**
 * The box an item takes on its page: of a photo, with what its mount adds round the print; of
 * a sticker, with its edge.
 */
import { mountMargin } from "@/book/photo";
import type { Item } from "@/book/types";
import { edgeOf } from "@/stickers/edge";
import { keptOnPage } from "./geometry";

export const marginOf = (item: Item) =>
  item.kind === "photo" ? mountMargin(item) : item.kind === "sticker" ? edgeOf(item.width, item.height) : 0;

/** The item's outer edge, which the handles, the guide lines, and the keys' limits take. */
export function outerOf(item: Item) {
  const margin = marginOf(item);
  return { x: item.x, y: item.y, width: item.width + margin * 2, height: item.height + margin * 2, tilt: item.tilt };
}

/** The item shifted until its outer edge lies on the page. */
export function keptWithin<T extends Item>(item: T): T {
  const { x, y } = keptOnPage(outerOf(item));
  return { ...item, x, y };
}

export const movedWithin = <T extends Item>(item: T, dx: number, dy: number): T => keptWithin({ ...item, x: item.x + dx, y: item.y + dy });
