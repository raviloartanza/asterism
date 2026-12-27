// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { newBook } from "@/book/new";
import { invited, loadInvitation } from "./invitation";

describe("the invitation", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("style");
    Reflect.deleteProperty(document, "fonts");
  });

  const fonts = (load: (font: string) => Promise<unknown>) =>
    Object.defineProperty(document, "fonts", { configurable: true, value: { load } });

  // next/font's stand-in is built on a font of the device; where the device has none, the
  // browser refuses the whole list, and the book must open all the same.
  it("asks for its typeface alone, without the stand-in", async () => {
    document.documentElement.style.setProperty("--font-fell-title", '"IM Fell", "IM Fell Fallback"');
    const load = vi.fn((font: string) => (font.includes(",") ? Promise.reject(new Error("network")) : Promise.resolve([])));
    fonts(load);
    await loadInvitation();
    expect(load.mock.calls[0][0]).toBe('400 52px "IM Fell"');
  });

  it("is printed in the stand-in where its typeface cannot be fetched", async () => {
    fonts(() => Promise.reject(new Error("network")));
    await expect(loadInvitation()).resolves.toBeUndefined();
  });

  it("is on the first page of a book without any item, and nowhere else", () => {
    let made = 0;
    const book = newBook({ title: "Mine", now: 0, makeId: () => `id${made++}` });
    expect(invited(book, 0)).toBe(true);
    expect(invited(book, 1)).toBe(false);
  });
});
