import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newPhoto } from "@/book/photo";
import { decodedPhoto, holdPhotos, servePhotos, type PhotoSource } from "./photos";

const closed: string[] = [];
const source = (width: number, height: number): PhotoSource => ({
  blob: new Blob(["whole"]),
  small: new Blob(["small"]),
  width,
  height,
});
const item = (id: string, units = 560) => {
  const made = newPhoto({ id, photo: id, natural: { width: 2048, height: 1536 }, x: 0, y: 0, mount: "none", seed: 1 });
  return { ...made, width: units, height: units * 0.75 };
};
let asked: string[];

beforeEach(() => {
  asked = [];
  vi.stubGlobal("createImageBitmap", async (blob: Blob, options?: ImageBitmapOptions) => {
    const which = await blob.text();
    const [width, height] = which === "small" ? [480, 360] : [options?.resizeWidth ?? 2048, options?.resizeHeight ?? 1536];
    return { width, height, close: () => closed.push(which) };
  });
  servePhotos(async (id) => {
    asked.push(id);
    return id === "gone" ? null : source(2048, 1536);
  }, 30 * 1024 * 1024);
  // What the test before left decoded has been closed by now.
  closed.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

describe("the decoded photos", () => {
  it("are the small copy where that is enough, else the whole picture", async () => {
    // 560 units at a quarter of a pixel to a unit are 140 pixels: the small copy has them.
    const small = await holdPhotos([item("a")], 0.25);
    expect(decodedPhoto("a", "small")).toMatchObject({ scale: 480 / 2048 });
    expect(decodedPhoto("a", "whole")).toBeNull();
    small.release();
    const whole = await holdPhotos([item("a")], 2);
    expect(whole.of(item("a"), 2)).toMatchObject({ scale: 1 });
    whole.release();
  });

  it("are decoded no larger than a page needs of them", async () => {
    // 560 pixels of the picture are more than the small copy has, and far from all of it.
    const held = await holdPhotos([item("a")], 1);
    expect(held.of(item("a"), 1)).toMatchObject({ scale: 1280 / 2048 });
    expect(held.of(item("a"), 1)!.image).toMatchObject({ width: 1280, height: 960 });
    held.release();
  });

  it("are decoded once, and say where one is missing", async () => {
    const first = await holdPhotos([item("a"), item("a")], 1);
    const again = await holdPhotos([item("a"), item("gone")], 1);
    expect(asked.filter((id) => id === "a")).toHaveLength(1);
    expect([first.missing, again.missing]).toEqual([false, true]);
    expect(again.of(item("gone"), 1)).toBeNull();
    first.release();
    again.release();
  });

  it("let go of the least lately used beyond their budget, but never of one that is held", async () => {
    // A whole picture is 12 MB: the third goes past 30 MB.
    const held = await holdPhotos([item("a"), item("b"), item("c")], 4);
    expect(closed).toEqual([]);
    held.release();
    expect(closed).toEqual(["whole"]);
    expect(decodedPhoto("a", "whole")).toBeNull();
    expect(decodedPhoto("c", "whole")).not.toBeNull();
  });
});
