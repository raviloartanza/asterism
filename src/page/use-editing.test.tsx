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

describe("what writing would change if it ended now", () => {
  const open = () => {
    let next = 0;
    const store = createBookStore();
    store.open(newBook({ model: "linen", title: "", now: 1, makeId: () => `id${next++}` }));
    const pageId = store.book()!.pages[0].id;
    const { result } = renderHook(() => useEditing(store));
    return { store, pageId, editing: () => result.current };
  };

  it("is nothing while nothing is written, or nothing differs", () => {
    const { editing, pageId } = open();
    expect(editing().pending()).toBeNull();
    act(() => editing().write(pageId, { x: 100, y: 100 }));
    expect(editing().pending()).toBeNull();
    act(() => editing().type("words"));
    act(() => editing().finish());
    const itemId = editing().current()?.itemId;
    expect(itemId).toBeUndefined();
  });

  it("is the command that ends it, while the book stays as it was", () => {
    const { store, editing, pageId } = open();
    act(() => editing().write(pageId, { x: 100, y: 100 }));
    act(() => editing().type("half a line "));
    expect(editing().pending()).toMatchObject({ type: "add-item", pageId, item: { text: "half a line" } });
    expect(store.book()!.pages[0].items).toEqual([]);

    act(() => editing().finish());
    const [box] = store.book()!.pages[0].items;
    act(() => editing().edit(pageId, box.id));
    expect(editing().pending()).toBeNull();
    act(() => editing().type("half a line more"));
    expect(editing().pending()).toMatchObject({ type: "change-item", item: { id: box.id, text: "half a line more" } });
    act(() => editing().type("  "));
    expect(editing().pending()).toEqual({ type: "remove-item", pageId, itemId: box.id });
  });
});
