/**
 * The book in the browser's own database (docs/ARCHITECTURE.md, Data Model): `asterism`,
 * with five stores and no unique index but the keys, because a Safari lost the old record of a
 * write that failed on one. A write is asked for without a pause where the database is open,
 * so that what is written as the page is hidden goes out with it.
 */
import { recordOf } from "@/book/record";
import type { Page } from "@/book/types";
import { carried, done, failed, loaded, NAMED, NO_BOOK, spent, namedBook, newestFirst, readPhoto, TOOLS, WRITING, type Failure, type Result, type Setting, type Storage, type StoredPhoto } from "./storage";

const NAME = "asterism";
const VERSION = 1;

type Name = "books" | "pages" | "photos" | "cutouts" | "settings";
type Stores = (name: Name) => IDBObjectStore;

/** Each record of the store in turn, one at a time: a photo's bytes are large. */
function each(store: IDBObjectStore, take: (cursor: IDBCursorWithValue) => void) {
  const asked = store.openCursor();
  asked.onsuccess = () => {
    const cursor = asked.result;
    if (!cursor) return;
    take(cursor);
    cursor.continue();
  };
}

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

/**
 * A picture as the database holds it: its bytes and their type. A WebKit that keeps nothing
 * past the tab, as in private browsing, cannot put a Blob away.
 */
type Bytes = { bytes: ArrayBuffer; type: string };
const bytesOf = async (blob: Blob): Promise<Bytes> => ({ bytes: await blob.arrayBuffer(), type: blob.type });
const blobOf = (kept: unknown) => {
  const { bytes, type } = (kept ?? {}) as Partial<Bytes>;
  return bytes && typeof type === "string" ? new Blob([bytes], { type }) : null;
};
const recordOfPhoto = async (photo: StoredPhoto) => ({ ...photo, blob: await bytesOf(photo.blob), small: await bytesOf(photo.small) });
/** What is read as a photo: its bytes made pictures again. */
const pictured = (record: unknown) => {
  const its = (record ?? {}) as Record<string, unknown>;
  return { ...its, blob: blobOf(its.blob), small: blobOf(its.small) };
};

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
        // A WebKit told to commit completes the transaction though a request of it failed.
        let refused: DOMException | null = null;
        transaction.onerror = (event) => void (refused ??= (event.target as IDBRequest).error);
        transaction.oncomplete = () => (refused ? reject(refused) : resolve());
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

  /**
   * Writes in one transaction. What is asked is asked at once, with `commit`, unless some of
   * it waits on an answer: then the transaction commits by itself once all of it is done.
   */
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

  const setting = (name: string) =>
    run(["settings"], "readonly", (stores) => {
      const asked = stores("settings").get(name);
      return () => (asked.result as Setting | undefined)?.value;
    });
  const keepSetting = (name: string, value: unknown) =>
    write(["settings"], (stores) => void stores("settings").put({ name, value }));

  return {
    async loadBook() {
      const result = await run(["settings", "books", "pages", "cutouts"], "readonly", (stores) => {
        const setting = stores("settings").get(NAMED);
        let named: ReturnType<typeof namedBook> = { ok: true, value: null };
        let record: IDBRequest | undefined;
        let pages: IDBRequest | undefined;
        let cutouts: IDBRequest | undefined;
        setting.onsuccess = () => {
          named = namedBook(setting.result);
          if (!named.ok || named.value === null) return;
          record = stores("books").get(named.value);
          pages = stores("pages").index("bookId").getAll(named.value);
          cutouts = stores("cutouts").getAll();
        };
        return () => {
          if (!named.ok) return named;
          const byId = new Map(((pages?.result ?? []) as Page[]).map((page) => [page.id, page]));
          return loaded(record?.result, byId, (cutouts?.result ?? []) as unknown[]);
        };
      });
      return result.ok ? result.value : result;
    },

    saveBook: (record, pages = [], cuts) =>
      write(cuts ? ["books", "pages", "cutouts", "settings"] : ["books", "pages", "settings"], (stores) => {
        for (const page of pages) stores("pages").put(page);
        for (const cutout of cuts?.put ?? []) stores("cutouts").put(cutout);
        for (const id of cuts?.gone ?? []) stores("cutouts").delete(id);
        stores("books").put(record);
        stores("settings").put({ name: NAMED, value: record.id });
      }),

    savePage: (page) => write(["pages"], (stores) => void stores("pages").put(page)),

    loadWriting: () => setting(WRITING),
    saveWriting: (value) => keepSetting(WRITING, value),
    loadTools: () => setting(TOOLS),
    saveTools: (value) => keepSetting(TOOLS, value),

    replaceBook: (book) =>
      write(
        ["books", "pages", "photos", "cutouts", "settings"],
        (stores) => {
          // Asked before the new name is written, so that it answers with the old one.
          const setting = stores("settings").get(NAMED);
          setting.onsuccess = () => {
            const old = namedBook(setting.result);
            if (!old.ok || old.value === null) return;
            const before = old.value;
            stores("books").delete(before);
            const theirs = stores("pages").index("bookId").getAllKeys(before);
            theirs.onsuccess = () => theirs.result.forEach((key) => stores("pages").delete(key));
            const cut = stores("cutouts").getAll();
            cut.onsuccess = () => {
              const { kept, gone } = carried(cut.result, before, book.id);
              for (const cutout of kept) stores("cutouts").put(cutout);
              for (const id of gone) stores("cutouts").delete(id);
              const needed = new Set([...kept, ...book.cutouts].map((cutout) => cutout.photo));
              each(stores("photos"), (cursor) => {
                const photo = cursor.value as { id: string; bookId?: unknown };
                if (photo.bookId !== before) return;
                if (needed.has(photo.id)) cursor.update({ ...photo, bookId: NO_BOOK });
                else cursor.delete();
              });
            };
          };
          for (const page of book.pages) stores("pages").put(page);
          for (const cutout of book.cutouts) stores("cutouts").put(cutout);
          stores("books").put(recordOf(book));
          stores("settings").put({ name: NAMED, value: book.id });
        },
        false,
      ),

    async putPhoto(photo) {
      let record: Awaited<ReturnType<typeof recordOfPhoto>>;
      try {
        record = await recordOfPhoto(photo);
      } catch (problem) {
        return failed(failureOf(problem));
      }
      return write(["photos"], (stores) => void stores("photos").put(record));
    },

    getPhoto: (id) =>
      run(["photos"], "readonly", (stores) => {
        const request = stores("photos").get(id);
        return () => readPhoto(pictured(request.result));
      }),

    listPhotos: (bookId) =>
      run(["photos"], "readonly", (stores) => {
        const listed: unknown[] = [];
        each(stores("photos"), (cursor) => {
          // All but the whole picture, which is let go at once.
          const { id, bookId: its, width, height, added, small } = cursor.value as Record<string, unknown>;
          listed.push({ id, bookId: its, width, height, added, small: blobOf(small) });
        });
        return () => newestFirst(listed, bookId);
      }),

    deleteUnused: (bookId, photos, cutouts) =>
      write(
        ["photos", "cutouts"],
        (stores) => {
          const cut = stores("cutouts").getAll();
          cut.onsuccess = () => {
            const { gone, needed } = spent(cut.result, bookId, cutouts);
            for (const id of gone) stores("cutouts").delete(id);
            const used = new Set([...photos, ...needed]);
            const keys = stores("photos").getAllKeys();
            keys.onsuccess = () => {
              for (const key of keys.result as string[]) {
                if (used.has(key)) continue;
                // Only one that nothing uses is read, to see whose it is.
                const one = stores("photos").get(key);
                one.onsuccess = () => {
                  const its = (one.result as { bookId?: unknown } | undefined)?.bookId;
                  if (its === bookId || its === NO_BOOK) stores("photos").delete(key);
                };
              }
            };
          };
        },
        false,
      ),

    keep() {
      void navigator.storage?.persist?.().catch(() => {});
    },
  };
}
