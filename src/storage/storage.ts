/**
 * What keeps the visitor's book (docs/ARCHITECTURE.md, API Contracts), and how what was
 * kept is read back: through the schema, and never guessed at (docs/SECURITY.md, Trust
 * Boundaries). Every failure is told to whoever asked.
 */
import type { BookRecord } from "@/book/record";
import { readBook, readRecord } from "@/book/schema";
import { PHOTO_EDGE, type Book, type Page } from "@/book/types";

/** No room left; the browser will not have it; or what is stored does not fit a book. */
export type Failure = "full" | "refused" | "damaged";
export type Result<T = void> = { ok: true; value: T } | { ok: false; failure: Failure };

export const done: Result = { ok: true, value: undefined };
export const failed = (failure: Failure) => ({ ok: false, failure }) as const;

/** A photo as it is kept: written anew on import, without the metadata it came with. */
export type StoredPhoto = {
  id: string;
  /** The book it was added to: its photos go with it when it is replaced. */
  bookId: string;
  blob: Blob;
  /** A small copy, for the catalogue and the page overview. */
  small: Blob;
  width: number;
  height: number;
  /** When it was added; the catalogue shows the newest first. */
  added: number;
};

/** A photo as the catalogue lists it: its whole picture is asked for by its id. */
export type Listed = Omit<StoredPhoto, "blob">;

export type Storage = {
  /** The visitor's book, which the settings name, with its pages; null where there is none yet. */
  loadBook(): Promise<Result<Book | null>>;
  /** The visitor's record, any of its pages with it, and its name in the settings: all or none. */
  saveBook(record: BookRecord, pages?: readonly Page[]): Promise<Result>;
  savePage(page: Page): Promise<Result>;
  /** The ink and the typeface last used, as they were kept: whoever asks reads them strictly. */
  loadWriting(): Promise<Result<unknown>>;
  saveWriting(writing: unknown): Promise<Result>;
  /**
   * The book in the place of the visitor's: its record, its pages, and its name written, and
   * the old record, its pages, and its photos deleted, all or none.
   */
  replaceBook(book: Book): Promise<Result>;
  putPhoto(photo: StoredPhoto): Promise<Result>;
  /** Null where there is none, or where what is stored is no photo. */
  getPhoto(id: string): Promise<Result<StoredPhoto | null>>;
  /** The photos added to this book, the newest first. */
  listPhotos(bookId: string): Promise<Result<Listed[]>>;
  /** Deletes those of this book that are not among `used`. */
  deleteUnusedPhotos(bookId: string, used: ReadonlySet<string>): Promise<Result>;
  /** Asks the browser not to clear what is kept; some ask the visitor first. */
  keep(): void;
};

/** The setting that names the visitor's book. */
export const NAMED = "book";
/** The setting that holds the ink and the typeface last used. */
export const WRITING = "writing";
export type Setting = { name: string; value: unknown };

/** The id the setting gives; null where nothing is named. */
export function namedBook(setting: unknown): Result<string | null> {
  if (setting === undefined) return { ok: true, value: null };
  const value = (setting as Setting).value;
  return typeof value === "string" ? { ok: true, value } : failed("damaged");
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

const side = (value: unknown) => Number.isInteger(value) && (value as number) >= 1 && (value as number) <= PHOTO_EDGE;

/** A stored record as the catalogue lists a photo; null where it does not fit one. */
function readListed(value: unknown): Listed | null {
  const record = value as Partial<StoredPhoto> | undefined;
  if (!record || typeof record.id !== "string" || typeof record.bookId !== "string") return null;
  if (!(record.small instanceof Blob)) return null;
  if (!side(record.width) || !side(record.height) || typeof record.added !== "number") return null;
  return record as Listed;
}

/** A stored record as a photo; null where it does not fit one. */
export function readPhoto(value: unknown): StoredPhoto | null {
  const record = readListed(value) as Partial<StoredPhoto> | null;
  return record?.blob instanceof Blob ? (record as StoredPhoto) : null;
}

export const newestFirst = (records: unknown[], bookId: string) =>
  records
    .map(readListed)
    .filter((photo): photo is Listed => photo?.bookId === bookId)
    .sort((a, b) => b.added - a.added);
