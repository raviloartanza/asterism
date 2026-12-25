/** The in-memory twin of the database, for tests: it can be told to be full, or to refuse. */
import type { Page } from "@/book/types";
import { done, failed, listed, loaded, type Failure, type Storage } from "./storage";

export function createMemoryStorage() {
  const books = new Map<string, unknown>();
  const pages = new Map<string, unknown>();
  let failing: Exclude<Failure, "damaged"> | null = null;
  /** What each write that went through held, the latest last. */
  const written: string[][] = [];
  let kept = 0;

  const reading = <T>(value: () => T) => (failing === "refused" ? failed("refused") : value());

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
    stores: { books, pages },
    written,
    /** How often the browser was asked to keep what is kept. */
    kept: () => kept,
    fail(how: typeof failing) {
      failing = how;
    },
    listBooks: async () => reading(() => ({ ok: true as const, value: listed(structuredClone([...books.values()])) })),
    loadBook: async (id) => reading(() => loaded(structuredClone(books.get(id)), structuredClone(pages))),
    saveBook: async (record, its = []) =>
      writing(() => {
        books.set(record.id, structuredClone(record));
        return [`book ${record.id}`, ...its.map(put)];
      }),
    savePage: async (page) => writing(() => [put(page)]),
    removeBook: async (id) =>
      writing(() => {
        books.delete(id);
        for (const [key, page] of pages) if ((page as Page).bookId === id) pages.delete(key);
        return [`remove ${id}`];
      }),
    keep: () => void (kept += 1),
  } satisfies Storage & Record<string, unknown>;
}
