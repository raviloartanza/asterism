/** As much of IndexedDB as the application asks of it, over Maps, for tests. */
import { vi } from "vitest";

type Store = Map<string, unknown>;
const NAMES = ["books", "pages", "photos", "cutouts", "settings"] as const;
const keyOf = (name: string, record: Record<string, unknown>) => record[name === "settings" ? "name" : "id"] as string;

export function fakeDatabase({ refusing = false, full = false, asked = [] as string[] } = {}) {
  const stores = Object.fromEntries(NAMES.map((name) => [name, new Map() as Store])) as Record<(typeof NAMES)[number], Store>;
  const how = { refusing, full };
  /**
   * What a request gives, as things stood when it was asked, since requests are carried out in
   * the order asked; told to its listener once the asking is over.
   */
  const request = <T>(result: () => T) => {
    const found = result();
    const one = { result: undefined as T | undefined, onsuccess: () => {} };
    setTimeout(() => {
      one.result = found;
      one.onsuccess();
    });
    return one;
  };
  const transaction = () => {
    const its = {
      oncomplete: () => {},
      onerror: (() => {}) as (event: unknown) => void,
      onabort: () => {},
      error: null as DOMException | null,
      commit: () => {},
      abort: () => {},
      objectStore: (name: (typeof NAMES)[number]) => {
        const records = stores[name];
        const ofBook = (bookId: string) => [...records.values()].filter((one) => (one as { bookId?: string }).bookId === bookId);
        return {
          put(record: Record<string, unknown>) {
            if (!how.refusing && !how.full) undo.push([records, keyOf(name, record), records.get(keyOf(name, record))]);
            if (!how.refusing && !how.full) records.set(keyOf(name, record), structuredClone(record));
            end();
          },
          get(id: string) {
            asked.push(id);
            end();
            return request(() => structuredClone(records.get(id)));
          },
          getAll() {
            end();
            return request(() => structuredClone([...records.values()]));
          },
          getAllKeys() {
            end();
            return request(() => [...records.keys()]);
          },
          delete(id: string) {
            undo.push([records, id, records.get(id)]);
            records.delete(id);
            end();
          },
          index: () => ({
            getAll: (bookId: string) => (end(), request(() => structuredClone(ofBook(bookId)))),
            getAllKeys: (bookId: string) => (end(), request(() => ofBook(bookId).map((one) => keyOf(name, one as Record<string, unknown>)))),
          }),
          openCursor() {
            const left = [...records.values()];
            const cursor = { result: null as null | Record<string, unknown>, onsuccess: () => {} };
            const next = () =>
              setTimeout(() => {
                const value = left.shift() as Record<string, unknown> | undefined;
                cursor.result = value
                  ? {
                      value: structuredClone(value),
                      continue: next,
                      delete: () => {
                        undo.push([records, keyOf(name, value), value]);
                        records.delete(keyOf(name, value));
                      },
                      update: (changed: Record<string, unknown>) => {
                        undo.push([records, keyOf(name, value), value]);
                        records.set(keyOf(name, value), structuredClone(changed));
                      },
                    }
                  : null;
                cursor.onsuccess();
                end();
              });
            next();
            return cursor;
          },
        };
      },
    };
    /** What to put back if the transaction fails: all of it or none. */
    const undo: [Store, string, unknown][] = [];
    // It completes once nothing has been asked of it for a while. A WebKit told to commit says
    // of a request that failed, and completes none the less.
    let ending: ReturnType<typeof setTimeout> | undefined;
    const end = () => {
      clearTimeout(ending);
      ending = setTimeout(() => {
        if (how.full) {
          its.error = new DOMException("no room", "QuotaExceededError");
          for (const [store, key, was] of undo.reverse()) if (was === undefined) store.delete(key);
          else store.set(key, was);
          return its.onabort();
        }
        if (how.refusing) its.onerror({ target: { error: new DOMException("no room for a Blob", "UnknownError") } });
        its.oncomplete();
      }, 5);
    };
    return its;
  };
  vi.stubGlobal("indexedDB", {
    open() {
      const opening = { result: { transaction }, onsuccess: () => {} };
      setTimeout(() => opening.onsuccess());
      return opening;
    },
  });
  return { stores, how };
}
