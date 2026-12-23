// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newBook } from "@/book/new";
import type { TextBox } from "@/book/types";
import { createBookStore } from "@/store/book-store";
import { useEditing } from "./use-editing";

// A typeface that is slow to arrive: until it does, the words measure narrower.
const font = vi.hoisted(() => {
  const state = { there: false, arrive: () => {} };
  const waiting = new Promise<boolean>((resolve) => (state.arrive = () => resolve((state.there = true))));
  return { state, waiting };
});
vi.mock("./typefaces", () => ({ loadTypeface: () => font.waiting }));
vi.mock("./measure-lines", () => ({
  measureLines: (text: string) => (font.state.there ? text.split(" ") : [text]),
}));

afterEach(cleanup);

describe("text written before its typeface is there", () => {
  it("is broken into lines again once the typeface arrives", async () => {
    let next = 0;
    const store = createBookStore();
    store.open(newBook({ model: "linen", title: "", now: 1, makeId: () => `id${next++}` }));
    const pageId = store.book()!.pages[0].id;
    const { result } = renderHook(() => useEditing(store));

    act(() => result.current.write(pageId, { x: 100, y: 100 }));
    act(() => result.current.type("two words"));
    act(() => result.current.finish());
    const stored = () => store.book()!.pages[0].items[0] as TextBox;
    expect(stored().lines).toEqual(["two words"]);
    const short = stored().height;

    await act(async () => font.state.arrive());
    expect(stored().lines).toEqual(["two", "words"]);
    expect(stored().height).toBeGreaterThan(short);
  });
});
