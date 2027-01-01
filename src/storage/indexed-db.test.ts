import { afterEach, describe, expect, it, vi } from "vitest";
import { createIndexedStorage } from "./indexed-db";
import type { StoredPhoto } from "./storage";

/** As much of a database as a photo needs, with one store in a Map. */
function database({ refusing = false, asked = [] as string[] } = {}) {
  const records = new Map<string, unknown>();
  /** What a request gives, told to its listener once the asking is over. */
  const request = <T>(result: () => T) => {
    const one = { result: undefined as T | undefined, onsuccess: () => {} };
    setTimeout(() => {
      one.result = result();
      one.onsuccess();
    });
    return one;
  };
  const transaction = () => {
    const its = {
      oncomplete: () => {},
      onerror: (() => {}) as (event: unknown) => void,
      onabort: () => {},
      commit: () => {},
      objectStore: () => ({
        put(record: { id: string }) {
          if (!refusing) records.set(record.id, structuredClone(record));
          end();
        },
        get(id: string) {
          asked.push(id);
          end();
          return request(() => records.get(id));
        },
        getAllKeys() {
          end();
          return request(() => [...records.keys()]);
        },
        delete(id: string) {
          records.delete(id);
        },
        openCursor() {
          const left = [...records.values()];
          const cursor = { result: null as null | { value: unknown; continue(): void; delete(): void }, onsuccess: () => {} };
          const next = () =>
            setTimeout(() => {
              const value = left.shift() as { id: string } | undefined;
              cursor.result = value ? { value, continue: next, delete: () => void records.delete(value.id) } : null;
              cursor.onsuccess();
              if (!value) end();
            });
          next();
          return cursor;
        },
      }),
    };
    // It completes once nothing has been asked of it for a while. A WebKit told to commit says
    // of a request that failed, and completes none the less.
    let ending: ReturnType<typeof setTimeout> | undefined;
    const end = () => {
      clearTimeout(ending);
      ending = setTimeout(() => {
        if (refusing) its.onerror({ target: { error: new DOMException("no room for a Blob", "UnknownError") } });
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
  return records;
}

const photo: StoredPhoto = {
  id: "p",
  bookId: "b",
  blob: new Blob(["whole"], { type: "image/png" }),
  small: new Blob(["small"], { type: "image/jpeg" }),
  width: 40,
  height: 30,
  added: 1,
};

afterEach(() => vi.unstubAllGlobals());

describe("photos in the browser's database (docs/ARCHITECTURE.md, Data Model)", () => {
  // A WebKit that keeps nothing past the tab, as in private browsing, cannot put a Blob away.
  it("are put away as bytes and their type, never as a Blob", async () => {
    const records = database();
    expect(await createIndexedStorage().putPhoto(photo)).toEqual({ ok: true, value: undefined });
    const record = records.get("p") as { blob: { bytes: ArrayBuffer; type: string } };
    expect(record.blob.type).toBe("image/png");
    expect(new TextDecoder().decode(record.blob.bytes)).toBe("whole");
    expect(Object.values(record).some((value) => value instanceof Blob)).toBe(false);
  });

  it("come back as the pictures they were", async () => {
    database();
    const storage = createIndexedStorage();
    await storage.putPhoto(photo);
    const found = await storage.getPhoto("p");
    const kept = found.ok ? found.value! : null;
    expect([kept!.blob.type, await kept!.blob.text(), await kept!.small.text()]).toEqual(["image/png", "whole", "small"]);
    const listed = await storage.listPhotos("b");
    expect(listed.ok && (await listed.value[0].small.text())).toBe("small");
  });

  // Their bytes are read whole, and there may be a hundred of them.
  it("are listed without their whole pictures, one book's at a time", async () => {
    database();
    const storage = createIndexedStorage();
    await storage.putPhoto(photo);
    await storage.putPhoto({ ...photo, id: "q", bookId: "other" });
    const listed = await storage.listPhotos("b");
    expect(listed.ok && listed.value.map((one) => [one.id, "blob" in one])).toEqual([["p", false]]);
  });

  it("are tidied without reading one that a page holds", async () => {
    const asked: string[] = [];
    const records = database({ asked });
    const storage = createIndexedStorage();
    for (const [id, bookId] of [["used", "b"], ["unused", "b"], ["elsewhere", "other"]]) await storage.putPhoto({ ...photo, id, bookId });
    expect(await storage.deleteUnusedPhotos("b", new Set(["used"]))).toEqual({ ok: true, value: undefined });
    expect([...records.keys()]).toEqual(["used", "elsewhere"]);
    expect(asked).not.toContain("used");
  });

  it("are not said to be kept where a request failed and the transaction completed", async () => {
    database({ refusing: true });
    expect(await createIndexedStorage().putPhoto(photo)).toEqual({ ok: false, failure: "refused" });
  });
});
