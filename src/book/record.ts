import type { Book } from "./types";

/**
 * A book's own record, as it is stored (docs/ARCHITECTURE.md, Data Model): everything but
 * its pages and its cut-outs, which are stored one by one, so that a change writes one page.
 */
export type BookRecord = Omit<Book, "pages" | "cutouts"> & { pageIds: string[] };

export function recordOf({ pages, cutouts, ...book }: Book): BookRecord {
  void cutouts;
  return { ...book, pageIds: pages.map((page) => page.id) };
}
