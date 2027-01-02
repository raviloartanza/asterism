/** The in-memory twin of the database, for tests: it can be told to be full, or to refuse. */
import { recordOf } from "@/book/record";
import type { Page } from "@/book/types";
import { carried, done, failed, loaded, NAMED, namedBook, newestFirst, NO_BOOK, readPhoto, spent, TOOLS, WRITING, type Failure, type Setting, type Storage } from "./storage";

export function createMemoryStorage() {
  const books = new Map<string, unknown>();
  const pages = new Map<string, unknown>();
  const settings = new Map<string, unknown>();
  const photos = new Map<string, unknown>();
  const cutouts = new Map<string, unknown>();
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

  const setting = (name: string) =>
    failing === "refused" ? failed("refused") : { ok: true as const, value: (settings.get(name) as Setting | undefined)?.value };
  const keep = (name: string, value: unknown) =>
    writing(() => {
      settings.set(name, { name, value });
      return [`setting ${name}`];
    });

  return {
    stores: { books, pages, settings, photos, cutouts },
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
      return loaded(structuredClone(books.get(named.value)), structuredClone(pages), structuredClone([...cutouts.values()]));
    },
    saveBook: async (record, its = [], cuts?) =>
      writing(() => {
        books.set(record.id, structuredClone(record));
        settings.set(NAMED, { name: NAMED, value: record.id });
        for (const cutout of cuts?.put ?? []) cutouts.set(cutout.id, structuredClone(cutout));
        for (const id of cuts?.gone ?? []) cutouts.delete(id);
        return [
          `book ${record.id}`,
          ...its.map(put),
          ...(cuts?.put ?? []).map(({ id }) => `cutout ${id}`),
          ...(cuts?.gone ?? []).map((id) => `no cutout ${id}`),
        ];
      }),
    savePage: async (page) => writing(() => [put(page)]),
    loadWriting: async () => setting(WRITING),
    saveWriting: async (value) => keep(WRITING, value),
    loadTools: async () => setting(TOOLS),
    saveTools: async (value) => keep(TOOLS, value),
    replaceBook: async (book) =>
      writing(() => {
        const old = namedBook(settings.get(NAMED));
        if (old.ok && old.value !== null) {
          books.delete(old.value);
          for (const [id, page] of pages) if ((page as Page).bookId === old.value) pages.delete(id);
          const { kept: theirs, gone } = carried([...cutouts.values()], old.value, book.id);
          for (const cutout of theirs) cutouts.set(cutout.id, cutout);
          for (const id of gone) cutouts.delete(id);
          const needed = new Set([...theirs, ...book.cutouts].map((cutout) => cutout.photo));
          for (const photo of newestFirst([...photos.values()], old.value)) {
            if (needed.has(photo.id)) photos.set(photo.id, { ...(photos.get(photo.id) as object), bookId: NO_BOOK });
            else photos.delete(photo.id);
          }
        }
        for (const cutout of book.cutouts) cutouts.set(cutout.id, structuredClone(cutout));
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
    deleteUnused: async (bookId, usedPhotos, usedCutouts) => {
      const { gone: cut, needed } = spent([...cutouts.values()], bookId, usedCutouts);
      const used = new Set([...usedPhotos, ...needed]);
      const theirs = [...newestFirst([...photos.values()], bookId), ...newestFirst([...photos.values()], NO_BOOK)];
      const gone = theirs.flatMap(({ id }) => (used.has(id) ? [] : [id]));
      if (!gone.length && !cut.size) return done;
      return writing(() => {
        cut.forEach((id) => cutouts.delete(id));
        gone.forEach((id) => photos.delete(id));
        return [...[...cut].map((id) => `no cutout ${id}`), ...gone.map((id) => `no photo ${id}`)];
      });
    },
    keep: () => void (kept += 1),
  } satisfies Storage & Record<string, unknown>;
}
