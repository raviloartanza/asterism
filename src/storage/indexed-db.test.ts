import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeDatabase } from "./database.fake";
import { createIndexedStorage } from "./indexed-db";
import type { StoredPhoto } from "./storage";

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
    const { stores } = fakeDatabase();
    expect(await createIndexedStorage().putPhoto(photo)).toEqual({ ok: true, value: undefined });
    const record = stores.photos.get("p") as { blob: { bytes: ArrayBuffer; type: string } };
    expect(record.blob.type).toBe("image/png");
    expect(new TextDecoder().decode(record.blob.bytes)).toBe("whole");
    expect(Object.values(record).some((value) => value instanceof Blob)).toBe(false);
  });

  it("come back as the pictures they were", async () => {
    fakeDatabase();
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
    fakeDatabase();
    const storage = createIndexedStorage();
    await storage.putPhoto(photo);
    await storage.putPhoto({ ...photo, id: "q", bookId: "other" });
    const listed = await storage.listPhotos("b");
    expect(listed.ok && listed.value.map((one) => [one.id, "blob" in one])).toEqual([["p", false]]);
  });

  it("are tidied without reading one that a page holds", async () => {
    const asked: string[] = [];
    const { stores } = fakeDatabase({ asked });
    const storage = createIndexedStorage();
    for (const [id, bookId] of [["used", "b"], ["unused", "b"], ["elsewhere", "other"]]) await storage.putPhoto({ ...photo, id, bookId });
    expect(await storage.deleteUnused("b", new Set(["used"]), new Set())).toEqual({ ok: true, value: undefined });
    expect([...stores.photos.keys()]).toEqual(["used", "elsewhere"]);
    expect(asked).not.toContain("used");
  });

  it("are not said to be kept where a request failed and the transaction completed", async () => {
    fakeDatabase({ refusing: true });
    expect(await createIndexedStorage().putPhoto(photo)).toEqual({ ok: false, failure: "refused" });
  });
});
