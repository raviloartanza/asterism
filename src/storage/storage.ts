/**
 * What keeps the visitor's books (docs/ARCHITECTURE.md, API Contracts), and how what was
 * kept is read back: through the schema, and never guessed at (docs/SECURITY.md, Trust
 * Boundaries). Every failure is told to whoever asked.
 */
import type { BookRecord } from "@/book/record";
import { readBook, readRecord } from "@/book/schema";
import type { Book, Page } from "@/book/types";

/** No room left; the browser will not have it; or what is stored does not fit a book. */
export type Failure = "full" | "refused" | "damaged";
export type Result<T = void> = { ok: true; value: T } | { ok: false; failure: Failure };

export const done: Result = { ok: true, value: undefined };
export const failed = (failure: Failure) => ({ ok: false, failure }) as const;

export type Listed = {
  books: BookRecord[];
  /** How many records do not fit a book, left in the database as they are. */
  setAside: number;
};

export type Storage = {
  listBooks(): Promise<Result<Listed>>;
  /** A book with its pages; null where there is none of this id. */
  loadBook(id: string): Promise<Result<Book | null>>;
  /** A book's record, and any of its pages with it, all written or none. */
  saveBook(record: BookRecord, pages?: readonly Page[]): Promise<Result>;
  savePage(page: Page): Promise<Result>;
  /** The record and every page of the book. */
  removeBook(id: string): Promise<Result>;
  /** Asks the browser not to clear what is kept; some ask the visitor first. */
  keep(): void;
};

export function listed(records: readonly unknown[]): Listed {
  const books = records.map(readRecord).flatMap((read) => (read.ok ? [read.value] : []));
  return { books, setAside: records.length - books.length };
}

/** `pages` is whatever is stored under the book's page ids, by id. */
export function loaded(record: unknown, pages: ReadonlyMap<string, unknown>): Result<Book | null> {
  if (record === undefined) return { ok: true, value: null };
  const read = readRecord(record);
  if (!read.ok) return failed("damaged");
  const { pageIds, ...cover } = read.value;
  const book = readBook({ ...cover, pages: pageIds.map((id) => pages.get(id)) });
  return book.ok ? { ok: true, value: book.value } : failed("damaged");
}
