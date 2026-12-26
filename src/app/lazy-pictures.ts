import type { Pictures } from "@/page/pictures";

/**
 * The open book's pictures of pages, whose drawing is fetched when a picture is first asked
 * for. The styles of the typefaces a page is written in come with it, and the first load owes
 * them nothing.
 */
export function lazyPictures(most: number): Pictures {
  let made: Promise<Pictures> | null = null;
  return async (...asked) => (await (made ??= import("@/page/pictures").then((drawing) => drawing.createPictures(most))))(...asked);
}
