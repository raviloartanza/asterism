/** The in-memory twin of the database, for tests: it can be told to be full, or to refuse. */
import { recordOf } from "@/book/record";
import type { Page } from "@/book/types";
import { done, failed, loaded, NAMED, namedBook, newestFirst, readPhoto, WRITING, type Failure, type Setting, type Storage } from "./storage";

export function createMemoryStorage() {
  const books = new Map<string, unknown>();
  const pages = new Map<string, unknown>();
  const settings = new Map<string, unknown>();
  const photos = new Map<string, unknown>();
  let failing: Exclude<Failure, "damaged"> | null = null;
  /** What each write that went through held, the latest last. */
  const written: string[][] = [];
  let kept = 0;

  const writing = (change: () => string[]) => {
    if (failing) return failed(failing);
    written.push(change());
    return done;
  };

  const put = (page: Page) => {
    pages.set(page.id, structuredClone(page));
    return `page ${page.id}`;
  };

  return {
    stores: { books, pages, settings, photos },
    written,
    /** How often the browser was asked to keep what is kept. */
    kept: () => kept,
    fail(how: typeof failing) {
      failing = how;
    },
    async loadBook() {
      if (failing === "refused") return failed("refused");
      const named = namedBook(settings.get(NAMED));
      if (!named.ok || named.value === null) return named.ok ? { ok: true as const, value: null } : named;
      return loaded(structuredClone(books.get(named.value)), structuredClone(pages));
    },
    saveBook: async (record, its = []) =>
      writing(() => {
        books.set(record.id, structuredClone(record));
        settings.set(NAMED, { name: NAMED, value: record.id });
        return [`book ${record.id}`, ...its.map(put)];
      }),
    savePage: async (page) => writing(() => [put(page)]),
    loadWriting: async () =>
      failing === "refused" ? failed("refused") : { ok: true as const, value: (settings.get(WRITING) as Setting | undefined)?.value },
    saveWriting: async (value) =>
      writing(() => {
        settings.set(WRITING, { name: WRITING, value });
        return [`setting ${WRITING}`];
      }),
    replaceBook: async (book) =>
      writing(() => {
        const old = namedBook(settings.get(NAMED));
        if (old.ok && old.value !== null) {
          books.delete(old.value);
          for (const [id, page] of pages) if ((page as Page).bookId === old.value) pages.delete(id);
          for (const photo of newestFirst([...photos.values()], old.value)) photos.delete(photo.id);
        }
        books.set(book.id, structuredClone(recordOf(book)));
        settings.set(NAMED, { name: NAMED, value: book.id });
        return [`book ${book.id}`, ...book.pages.map(put)];
      }),
    putPhoto: async (photo) =>
      writing(() => {
        photos.set(photo.id, { ...photo });
        return [`photo ${photo.id}`];
      }),
    getPhoto: async (id) =>
      failing === "refused" ? failed("refused") : { ok: true as const, value: readPhoto(photos.get(id)) },
    listPhotos: async (bookId) =>
      failing === "refused" ? failed("refused") : { ok: true as const, value: newestFirst([...photos.values()], bookId) },
    deleteUnusedPhotos: async (bookId, used) => {
      const gone = newestFirst([...photos.values()], bookId).flatMap(({ id }) => (used.has(id) ? [] : [id]));
      if (!gone.length) return done;
      return writing(() => {
        gone.forEach((id) => photos.delete(id));
        return gone.map((id) => `no photo ${id}`);
      });
    },
    keep: () => void (kept += 1),
  } satisfies Storage & Record<string, unknown>;
}
