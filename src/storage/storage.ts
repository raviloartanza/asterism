/**
 * What keeps the visitor's book (docs/ARCHITECTURE.md, API Contracts), and how what was
 * kept is read back: through the schema, and never guessed at (docs/SECURITY.md, Trust
 * Boundaries). Every failure is told to whoever asked.
 */
import type { BookRecord } from "@/book/record";
import { readBook, readCutout, readRecord } from "@/book/schema";
import { PHOTO_EDGE, type Book, type Cutout, type Page } from "@/book/types";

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

/** The cut-outs that a change wrote, and those it took away. */
export type Cuts = { put: readonly Cutout[]; gone: readonly string[] };

/**
 * The book id of a photo that only "My stickers" still needs, its book gone: no book's
 * catalogue lists it.
 */
export const NO_BOOK = "";

export type Storage = {
  /**
   * The visitor's book, which the settings name, with its pages, its cut-outs, and those
   * "My stickers" keeps from books before; null where there is none yet.
   */
  loadBook(): Promise<Result<Book | null>>;
  /** The visitor's record, any of its pages and cut-outs with it, and its name: all or none. */
  saveBook(record: BookRecord, pages?: readonly Page[], cuts?: Cuts): Promise<Result>;
  savePage(page: Page): Promise<Result>;
  /** The ink and the typeface last used, as they were kept: whoever asks reads them strictly. */
  loadWriting(): Promise<Result<unknown>>;
  saveWriting(writing: unknown): Promise<Result>;
  /** What the drawing tools are set to, kept and read as the writing is. */
  loadTools(): Promise<Result<unknown>>;
  saveTools(tools: unknown): Promise<Result>;
  /**
   * The book in the place of the visitor's: its record, its pages, and its name written, and
   * the old record and its pages deleted, all or none. What "My stickers" keeps stays, with
   * the photos it needs; the old book's other cut-outs and photos go.
   */
  replaceBook(book: Book): Promise<Result>;
  putPhoto(photo: StoredPhoto): Promise<Result>;
  /** Null where there is none, or where what is stored is no photo. */
  getPhoto(id: string): Promise<Result<StoredPhoto | null>>;
  /** The photos added to this book, the newest first. */
  listPhotos(bookId: string): Promise<Result<Listed[]>>;
  /**
   * Deletes the cut-outs of this book that neither a page (`cutouts`) nor "My stickers" uses,
   * and then the photos, its own and those kept for "My stickers" alone, that neither a page
   * (`photos`) nor a cut-out left uses.
   */
  deleteUnused(bookId: string, photos: ReadonlySet<string>, cutouts: ReadonlySet<string>): Promise<Result>;
  /** Asks the browser not to clear what is kept; some ask the visitor first. */
  keep(): void;
};

/** The setting that names the visitor's book. */
export const NAMED = "book";
/** The setting that holds the ink and the typeface last used. */
export const WRITING = "writing";
/** The setting that holds what the drawing tools are set to. */
export const TOOLS = "tools";
export type Setting = { name: string; value: unknown };

/** The id the setting gives; null where nothing is named. */
export function namedBook(setting: unknown): Result<string | null> {
  if (setting === undefined) return { ok: true, value: null };
  const value = (setting as Setting).value;
  return typeof value === "string" ? { ok: true, value } : failed("damaged");
}

/**
 * Of the stored records, the cut-outs a book has: its own, and those "My stickers" keeps, the
 * oldest first. One that does not fit a cut-out is left out, and left where it is.
 */
function cutoutsOf(records: readonly unknown[], bookId: string): Cutout[] {
  return records
    .flatMap((value) => {
      const read = readCutout(value);
      return read.ok && (read.value.bookId === bookId || read.value.kept) ? [read.value] : [];
    })
    .sort((a, b) => a.added - b.added || a.id.localeCompare(b.id));
}

/** What of the cut-outs a book being closed no longer needs, and the photos those left need. */
export function spent(records: readonly unknown[], bookId: string, used: ReadonlySet<string>) {
  const all = records as Partial<Cutout>[];
  const gone = new Set(all.flatMap((one) => (one.bookId === bookId && one.kept !== true && !used.has(one.id!) ? [one.id!] : [])));
  return { gone, needed: all.filter((one) => !gone.has(one.id!)).map((one) => one.photo!) };
}

/** What replacing a book does to the cut-outs: those kept go to the new one, its others go. */
export function carried(records: readonly unknown[], old: string, next: string) {
  const all = records as Partial<Cutout>[];
  return {
    kept: all.filter((one) => one.kept === true).map((one) => ({ ...one, bookId: next })) as Cutout[],
    gone: all.filter((one) => one.kept !== true && one.bookId === old).map((one) => one.id!),
  };
}

/** `pages` is whatever is stored under the book's page ids, by id; `cutouts`, all there are. */
export function loaded(record: unknown, pages: ReadonlyMap<string, unknown>, cutouts: readonly unknown[]): Result<Book | null> {
  if (record === undefined) return { ok: true, value: null };
  const read = readRecord(record);
  if (!read.ok) return failed("damaged");
  const { pageIds, ...cover } = read.value;
  const book = readBook({ ...cover, pages: pageIds.map((id) => pages.get(id)), cutouts: cutoutsOf(cutouts, cover.id) });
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
