/**
 * The books in the browser's own database (docs/ARCHITECTURE.md, Data Model): `foldlore`,
 * with five stores and no unique index but the keys, because a Safari lost the old record of a
 * write that failed on one. A write is asked for without a pause where the database is open,
 * so that what is written as the page is hidden goes out with it.
 */
import type { Page } from "@/book/types";
import { done, failed, listed, loaded, type Failure, type Result, type Storage } from "./storage";

const NAME = "foldlore";
const VERSION = 1;

type Name = "books" | "pages";
type Stores = (name: Name) => IDBObjectStore;

/** All five stores are made in the first version, those of later parts among them. */
function make(database: IDBDatabase) {
  database.createObjectStore("books", { keyPath: "id" });
  database.createObjectStore("pages", { keyPath: "id" }).createIndex("bookId", "bookId");
  database.createObjectStore("photos", { keyPath: "id" });
  database.createObjectStore("cutouts", { keyPath: "id" });
  database.createObjectStore("settings", { keyPath: "name" });
}

const failureOf = (problem: unknown): Failure =>
  (problem as DOMException | null)?.name === "QuotaExceededError" ? "full" : "refused";

export function createIndexedStorage(): Storage {
  let open: IDBDatabase | null = null;
  let opening: Promise<IDBDatabase> | null = null;

  const forget = (gone: IDBDatabase) => {
    if (open !== gone) return;
    open = null;
    opening = null;
  };

  const connect = () =>
    (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      // Where storage is blocked, asking for it throws: the promise is refused with it.
      const request = indexedDB.open(NAME, VERSION);
      request.onupgradeneeded = () => make(request.result);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = (open = request.result);
        // A newer release in another tab needs the database: this connection gives way, once
        // what has been asked of it is written.
        database.onversionchange = () => {
          database.close();
          forget(database);
        };
        database.onclose = () => forget(database);
        resolve(database);
      };
    }).catch((problem: unknown) => {
      opening = null;
      throw problem;
    }));

  /** One transaction: `work` asks, and what it gives back is read once all is done. */
  async function run<T>(
    names: Name[],
    mode: IDBTransactionMode,
    work: (stores: Stores) => () => T,
    { commit = false, again = true } = {},
  ): Promise<Result<T>> {
    try {
      const database = open ?? (await connect());
      let transaction: IDBTransaction;
      try {
        transaction = database.transaction(names, mode);
      } catch (problem) {
        // A connection the browser has closed by itself: one new one is tried.
        forget(database);
        if (again) return run(names, mode, work, { commit, again: false });
        throw problem;
      }
      const ended = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
      });
      let result: () => T;
      try {
        result = work((name) => transaction.objectStore(name));
        // Told that nothing more is asked of it, it commits without waiting to be sure.
        if (commit) transaction.commit?.();
      } catch (problem) {
        ended.catch(() => {});
        transaction.abort();
        throw problem;
      }
      await ended;
      return { ok: true, value: result() };
    } catch (problem) {
      return failed(failureOf(problem));
    }
  }

  /** `commit`: all is asked at once, with no request that waits on the answer to another. */
  const write = async (names: Name[], work: (stores: Stores) => void, commit = true) => {
    const result = await run(
      names,
      "readwrite",
      (stores) => {
        work(stores);
        return () => {};
      },
      { commit },
    );
    return result.ok ? done : result;
  };

  return {
    async listBooks() {
      const result = await run(["books"], "readonly", (stores) => {
        const all = stores("books").getAll();
        return () => all.result as unknown[];
      });
      return result.ok ? { ok: true, value: listed(result.value) } : result;
    },

    async loadBook(id) {
      const result = await run(["books", "pages"], "readonly", (stores) => {
        const record = stores("books").get(id);
        const pages = stores("pages").index("bookId").getAll(id);
        return () => loaded(record.result, new Map((pages.result as Page[]).map((page) => [page.id, page])));
      });
      return result.ok ? result.value : result;
    },

    saveBook: (record, pages = []) =>
      write(["books", "pages"], (stores) => {
        for (const page of pages) stores("pages").put(page);
        stores("books").put(record);
      }),

    savePage: (page) => write(["pages"], (stores) => void stores("pages").put(page)),

    removeBook: (id) =>
      write(
        ["books", "pages"],
        (stores) => {
          stores("books").delete(id);
          const theirs = stores("pages").index("bookId").getAllKeys(id);
          theirs.onsuccess = () => theirs.result.forEach((key) => stores("pages").delete(key));
        },
        false,
      ),

    keep() {
      void navigator.storage?.persist?.().catch(() => {});
    },
  };
}
