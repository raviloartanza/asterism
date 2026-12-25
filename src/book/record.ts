import type { Book } from "./types";

/**
 * A book's own record, as the shelf reads it (docs/ARCHITECTURE.md, Data Model): everything
 * but its pages, which are stored one by one, so that a change writes one page.
 */
export type BookRecord = Omit<Book, "pages"> & { pageIds: string[] };

export function recordOf({ pages, ...book }: Book): BookRecord {
  return { ...book, pageIds: pages.map((page) => page.id) };
}
