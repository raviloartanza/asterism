// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newBook } from "@/book/new";
import type { Drawing, Stroke } from "@/book/types";
import { createBookStore } from "@/store/book-store";
import { useDraw } from "./use-draw";

afterEach(cleanup);

const pen = (y: number): Stroke => ({ tool: "pen", width: 8, colour: "paper-ink", finish: "ink", points: [1000, y, 50, 3000, y, 50] });

function open(kept?: unknown) {
  let next = 0;
  const store = createBookStore();
  store.open(newBook({ title: "", now: 1, makeId: () => `id${next++}` }));
  const keep = vi.fn();
  const [first, second] = store.book()!.pages.map((page) => page.id);
  const { result } = renderHook(() => useDraw({ store, kept, keep }));
  const on = (pageId: string) => store.book()!.pages.find((page) => page.id === pageId)!.items as Drawing[];
  return { store, keep, first, second, on, draw: () => result.current };
}

describe("drawing on the pages", () => {
  it("joins one drawing of a page to the next stroke, each a step to take back", () => {
    const { draw, first, second, on, store } = open();
    // What a line is painted as while it is drawn is what it is when it is kept.
    const id = draw().idFor(first);
    act(() => void draw().commit(first, [pen(1000)]));
    expect(on(first)[0].id).toBe(id);
    expect(draw().idFor(first)).toBe(id);
    expect(draw().target(first)!.id).toBe(id);
    act(() => void draw().commit(first, [pen(2000)]));
    act(() => void draw().commit(second, [pen(1000)]));
    expect(on(first)).toHaveLength(1);
    expect(on(first)[0].strokes).toHaveLength(2);
    expect(on(second)).toHaveLength(1);
    expect(on(second)[0].id).not.toBe(id);
    act(() => void store.undo());
    act(() => void store.undo());
    expect(on(first)[0].strokes).toHaveLength(1);
  });

  it("begins another drawing once it was ended, or taken back", () => {
    const { draw, first, on, store } = open();
    act(() => void draw().commit(first, [pen(1000)]));
    act(() => draw().end());
    expect(draw().target(first)).toBeNull();
    act(() => void draw().commit(first, [pen(2000)]));
    expect(on(first)).toHaveLength(2);
    act(() => void store.undo());
    expect(draw().target(first)).toBeNull();
    act(() => void draw().commit(first, [pen(3000)]));
    expect(on(first)).toHaveLength(2);
  });

  it("says which drawing is selected when it is done: the last one drawn that is still there", () => {
    const { draw, first, second, on, store } = open();
    expect(draw().made()).toBeNull();
    act(() => void draw().commit(first, [pen(1000)]));
    act(() => void draw().commit(second, [pen(1000)]));
    expect(draw().made()).toEqual({ pageId: second, itemId: on(second)[0].id });
    act(() => void store.undo());
    expect(draw().made()).toBeNull();
    // Taken up again in a drawing: strokes go into it.
    act(() => draw().resume(first, on(first)[0].id));
    expect(draw().target(first)!.id).toBe(on(first)[0].id);
    expect(draw().made()).toEqual({ pageId: first, itemId: on(first)[0].id });
  });

  it("rubs out over every drawing of the page, and nothing where there is no ink", () => {
    const { draw, first, on } = open();
    const rub = (y: number): Stroke => ({ tool: "eraser", width: 48, points: [2000, y - 100, 2000, y + 100] });
    act(() => void draw().commit(first, [rub(1000)]));
    expect(on(first)).toHaveLength(0);
    act(() => void draw().commit(first, [pen(1000)]));
    act(() => void draw().commit(first, [rub(5000)]));
    expect(on(first)[0].strokes).toHaveLength(1);
    act(() => void draw().commit(first, [rub(1000)]));
    expect(on(first)[0].strokes).toHaveLength(2);
  });

  it("sets its tools, each with its own width and colour, and keeps them", () => {
    const { draw, keep } = open({ tool: "marker", widths: { marker: 60 } });
    expect(draw().settings).toMatchObject({ tool: "marker", widths: { marker: 60, pen: 8 } });
    act(() => draw().pick("pen"));
    act(() => draw().setWidth(12));
    act(() => draw().setColour("black"));
    expect(draw().settings).toMatchObject({ tool: "pen", pen: "black", marker: "ochre-light", widths: { pen: 12, marker: 60 } });
    expect(keep).toHaveBeenLastCalledWith(draw().settings);
    expect(draw().start()).toEqual({ tool: "pen", width: 12, colour: "black", finish: "ink" });
  });

  it("says so where a page can hold no more", () => {
    const { draw, first, on } = open();
    const long: Stroke = { tool: "marker", width: 40, colour: "ochre", points: Array.from({ length: 8000 }, (_, at) => 1000 + (at % 100)) };
    let refused = 0;
    for (let stroke = 0; stroke < 60 && !refused; stroke++) act(() => void (draw().commit(first, [long]) || refused++));
    expect(refused).toBe(1);
    expect(draw().full).toBe(true);
    expect(on(first).length).toBeGreaterThan(1);
    act(() => draw().end());
    expect(draw().full).toBe(false);
  });
});
