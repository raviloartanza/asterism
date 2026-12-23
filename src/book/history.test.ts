import { describe, expect, it } from "vitest";
import { newHistory, perform, redo, undo } from "./history";
import { newBook, newTextBox } from "./new";

const start = () => {
  let next = 0;
  const book = newBook({ model: "linen", title: "", now: 1, makeId: () => `id${next++}` });
  return { book, history: newHistory() };
};

const add = (state: ReturnType<typeof start>, id: string) =>
  perform(state, {
    type: "add-item",
    pageId: state.book.pages[0].id,
    item: newTextBox({ id, x: 500, y: 100, width: 400, text: id, lines: [id] }),
  });

const ids = (state: ReturnType<typeof start>) => state.book.pages[0].items.map((item) => item.id);

describe("undo and redo (FR-20)", () => {
  it("steps back and forward through the changes", () => {
    let state = add(add(start(), "a"), "b");
    state = undo(state);
    expect(ids(state)).toEqual(["a"]);
    state = undo(state);
    expect(ids(state)).toEqual([]);
    state = redo(redo(state));
    expect(ids(state)).toEqual(["a", "b"]);
    state = undo(undo(state));
    expect(ids(state)).toEqual([]);
  });

  it("forgets what was undone once something new is done", () => {
    let state = undo(add(add(start(), "a"), "b"));
    state = add(state, "c");
    expect(ids(redo(state))).toEqual(["a", "c"]);
  });

  it("does nothing with an empty history, or for a command that does not fit", () => {
    const fresh = start();
    expect(undo(fresh)).toBe(fresh);
    expect(redo(fresh)).toBe(fresh);
    expect(perform(fresh, { type: "remove-page", pageId: "nope" })).toBe(fresh);
  });
});
