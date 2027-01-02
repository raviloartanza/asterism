// The cut-outs and what they need, in both storages (docs/ARCHITECTURE.md, Data Model): kept
// with the page that shows them, outliving the book where "My stickers" lists them.
import { afterEach, describe, expect, it, vi } from "vitest";
import { newBook } from "@/book/new";
import { recordOf } from "@/book/record";
import type { Book, Cutout, Sticker } from "@/book/types";
import { fakeDatabase } from "./database.fake";
import { createIndexedStorage } from "./indexed-db";
import { createMemoryStorage } from "./memory";
import type { Storage, StoredPhoto } from "./storage";

function book(id = "b"): Book {
  let next = 0;
  return newBook({ title: "Diary", now: 5, makeId: () => `${id}-${next++}` });
}

const photo = (id: string, bookId: string): StoredPhoto => ({
  id,
  bookId,
  blob: new Blob(["whole"], { type: "image/png" }),
  small: new Blob(["small"], { type: "image/jpeg" }),
  width: 40,
  height: 30,
  added: 1,
});

const cutout = (id: string, bookId: string, photoId: string, kept: boolean): Cutout => ({
  id,
  bookId,
  photo: photoId,
  line: [
    [0, 0],
    [20, 0],
    [10, 25],
  ],
  name: id,
  kept,
  added: 2,
});

const sticker = (id: string, of: string): Sticker => ({ id, kind: "sticker", x: 540, y: 400, width: 100, height: 120, tilt: 0, cutout: of });

type Made = { storage: Storage; full(): void; photos(): Promise<string[]>; cutouts(): Promise<string[]> };

const memory = (): Made => {
  const storage = createMemoryStorage();
  return {
    storage,
    full: () => storage.fail("full"),
    photos: async () => [...storage.stores.photos.keys()].sort(),
    cutouts: async () => [...storage.stores.cutouts.keys()].sort(),
  };
};

const browsers = (): Made => {
  const { stores, how } = fakeDatabase();
  return {
    storage: createIndexedStorage(),
    full: () => (how.full = true),
    photos: async () => [...stores.photos.keys()].sort(),
    cutouts: async () => [...stores.cutouts.keys()].sort(),
  };
};

afterEach(() => vi.unstubAllGlobals());

const loaded = async (storage: Storage) => {
  const result = await storage.loadBook();
  return result.ok ? result.value! : null;
};

describe.each([
  ["memory", memory],
  ["the browser's database", browsers],
])("cut-outs in %s", (_, make) => {
  /** A book with a sticker on its first page, cut from its photo, and saved. */
  async function withSticker(made: Made, kept: boolean) {
    const diary = book();
    await made.storage.saveBook(recordOf(diary), diary.pages);
    await made.storage.putPhoto(photo("f", diary.id));
    const page = { ...diary.pages[0], items: [sticker("s", "c")] };
    const saved = await made.storage.saveBook(recordOf(diary), [page], { put: [cutout("c", diary.id, "f", kept)], gone: [] });
    expect(saved.ok).toBe(true);
    return { diary, page };
  }

  it("are given with their book, and a record that does not fit is left out", async () => {
    const made = make();
    const { diary } = await withSticker(made, true);
    await made.storage.saveBook(recordOf(diary), [], { put: [{ ...cutout("bad", diary.id, "f", true), name: "x".repeat(99) }], gone: [] });
    expect((await loaded(made.storage))!.cutouts).toEqual([cutout("c", diary.id, "f", true)]);
  });

  it("are deleted with the change that says they are gone", async () => {
    const made = make();
    const { diary } = await withSticker(made, true);
    await made.storage.saveBook(recordOf(diary), [diary.pages[0]], { put: [], gone: ["c"] });
    expect(await made.cutouts()).toEqual([]);
    expect((await loaded(made.storage))!.pages[0].items).toEqual([]);
  });

  it("are written with the page that shows them, all or none", async () => {
    const made = make();
    const diary = book();
    await made.storage.saveBook(recordOf(diary), diary.pages);
    made.full();
    const page = { ...diary.pages[0], items: [sticker("s", "c")] };
    const saved = await made.storage.saveBook(recordOf(diary), [page], { put: [cutout("c", diary.id, "f", true)], gone: [] });
    expect(saved).toEqual({ ok: false, failure: "full" });
    expect(await made.cutouts()).toEqual([]);
  });

  it("are tidied at closing: one neither a page nor My stickers uses goes, with its photo", async () => {
    const made = make();
    const diary = book();
    await made.storage.saveBook(recordOf(diary), diary.pages);
    for (const id of ["kept-photo", "page-photo", "lost-photo", "used-photo"]) await made.storage.putPhoto(photo(id, diary.id));
    await made.storage.putPhoto(photo("unread", "a damaged book"));
    await made.storage.saveBook(recordOf(diary), [], {
      put: [
        cutout("kept", diary.id, "kept-photo", true),
        cutout("lost", diary.id, "lost-photo", false),
        cutout("used", diary.id, "used-photo", false),
        cutout("theirs", "a damaged book", "unread", false),
      ],
      gone: [],
    });
    expect((await made.storage.deleteUnused(diary.id, new Set(["page-photo"]), new Set(["used"]))).ok).toBe(true);
    expect(await made.cutouts()).toEqual(["kept", "theirs", "used"]);
    expect(await made.photos()).toEqual(["kept-photo", "page-photo", "unread", "used-photo"]);
  });

  it("of My stickers outlive the book, with the photos they need and no other", async () => {
    const made = make();
    const { diary } = await withSticker(made, true);
    await made.storage.putPhoto(photo("only-on-a-page", diary.id));
    await made.storage.putPhoto(photo("of-a-dropped-one", diary.id));
    await made.storage.saveBook(recordOf(diary), [], { put: [cutout("dropped", diary.id, "of-a-dropped-one", false)], gone: [] });
    const next = book("n");
    expect((await made.storage.replaceBook(next)).ok).toBe(true);
    expect(await made.cutouts()).toEqual(["c"]);
    expect(await made.photos()).toEqual(["f"]);
    // It belongs to the book that is there now, and its photo to none: the catalogue of the
    // new book does not offer it.
    expect((await loaded(made.storage))!.cutouts).toEqual([cutout("c", next.id, "f", true)]);
    const listed = await made.storage.listPhotos(next.id);
    expect(listed.ok && listed.value).toEqual([]);

    // Taken out of My stickers, both go as the book is closed.
    await made.storage.saveBook(recordOf(next), [], { put: [cutout("c", next.id, "f", false)], gone: [] });
    await made.storage.deleteUnused(next.id, new Set(), new Set());
    expect(await made.cutouts()).toEqual([]);
    expect(await made.photos()).toEqual([]);
  });

  it("stay, with the whole old book, where it cannot be replaced for want of room", async () => {
    const made = make();
    const { diary } = await withSticker(made, true);
    made.full();
    expect(await made.storage.replaceBook(book("n"))).toEqual({ ok: false, failure: "full" });
    expect(await made.cutouts()).toEqual(["c"]);
    expect(await made.photos()).toEqual(["f"]);
    expect(diary.id).toBe("b-0");
  });
});
