import { afterEach, describe, expect, it, vi } from "vitest";
import { createIndexedStorage } from "./indexed-db";
import type { StoredPhoto } from "./storage";

/** As much of a database as a photo needs, with one store in a Map. */
function database({ refusing = false } = {}) {
  const records = new Map<string, unknown>();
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
          end();
          return { result: records.get(id) };
        },
        getAll() {
          end();
          return { result: [...records.values()] };
        },
      }),
    };
    // A WebKit told to commit says of a request that failed, and completes none the less.
    const end = () =>
      setTimeout(() => {
        if (refusing) its.onerror({ target: { error: new DOMException("no room for a Blob", "UnknownError") } });
        its.oncomplete();
      });
    return its;
  };
  vi.stubGlobal("indexedDB", {
    open() {
      const request = { result: { transaction }, onsuccess: () => {} };
      setTimeout(() => request.onsuccess());
      return request;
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

  it("are not said to be kept where a request failed and the transaction completed", async () => {
    database({ refusing: true });
    expect(await createIndexedStorage().putPhoto(photo)).toEqual({ ok: false, failure: "refused" });
  });
});
