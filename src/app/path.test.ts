import { describe, expect, it } from "vitest";
import { atShelf, neighbourOf, step, type Move, type Step } from "./path";

const go = (...moves: Move[]) => moves.reduce(step, atShelf);
const press = (key: string, touch = false): Move => ({ type: "press", key, touch });
const arrived: Move = { type: "arrived" };
const open: Move = { type: "open" };
const back: Move = { type: "back" };

describe("the path of a book", () => {
  it("leans one book at a time under the pointer", () => {
    expect(go({ type: "lean", key: "linen" })).toEqual({ at: "shelf", leaning: "linen" });
    expect(go({ type: "lean", key: "linen" }, { type: "lean", key: "a" })).toEqual({ at: "shelf", leaning: "a" });
    expect(go({ type: "lean", key: "a" }, { type: "lean", key: null })).toEqual(atShelf);
  });

  it("takes a book with one press of a pointer or a key", () => {
    expect(go(press("linen"))).toEqual({ at: "pulling", book: "linen" });
  });

  it("leans a book out at the first tap, and takes it at the second", () => {
    expect(go(press("linen", true))).toEqual({ at: "shelf", leaning: "linen" });
    expect(go(press("linen", true), press("linen", true))).toEqual({ at: "pulling", book: "linen" });
    expect(go(press("linen", true), press("a", true))).toEqual({ at: "shelf", leaning: "a" });
  });

  it("goes from the shelf to the open book and back again", () => {
    const moves = [press("linen"), arrived, open, arrived, back, arrived, arrived];
    const seen: Step["at"][] = [];
    moves.reduce((was, move) => {
      const next = step(was, move);
      seen.push(next.at);
      return next;
    }, atShelf);
    expect(seen).toEqual(["pulling", "held", "opening", "open", "closing", "returning", "shelf"]);
  });

  it("puts a book that was not opened straight back", () => {
    expect(go(press("linen"), arrived, back)).toEqual({ at: "returning", book: "linen" });
    expect(go(press("linen"), back)).toEqual({ at: "returning", book: "linen" });
  });

  it("closes a cover that is still opening", () => {
    expect(go(press("linen"), arrived, open, back)).toEqual({ at: "closing", book: "linen" });
  });

  it("keeps the book in hand where its cover may not swing", () => {
    const opening = go(press("a"), arrived, open);
    expect(step(opening, { type: "kept" })).toEqual({ at: "held", book: "a" });
    expect(step(atShelf, { type: "kept" })).toBe(atShelf);
  });

  it.each([
    ["in the hand", go(press("a"), arrived)],
    ["opening", go(press("a"), arrived, open)],
    ["on its way back", go(press("a"), arrived, back)],
  ])("is at the shelf at once when a book is gone %s", (_, was) => {
    expect(step(was, { type: "removed" })).toBe(atShelf);
  });

  it("ignores what does not fit where the book is, and says so with the very same step", () => {
    const held = go(press("linen"), arrived);
    for (const move of [press("a"), arrived, { type: "lean", key: "a" } as const]) {
      expect(step(held, move)).toBe(held);
    }
    expect(step(atShelf, open)).toBe(atShelf);
    expect(step(atShelf, back)).toBe(atShelf);
    const returning = step(held, back);
    expect(step(returning, back)).toBe(returning);
  });
});

describe("the focus after a book is gone from its row", () => {
  it.each([
    ["b", "c"],
    ["a", "b"],
    ["c", "b"],
  ])("goes from %s to %s, the book that takes its place or the one before", (gone, next) => {
    expect(neighbourOf(["a", "b", "c"], gone)).toBe(next);
  });

  it("has nowhere to go in a row that is empty then", () => {
    expect(neighbourOf(["a"], "a")).toBeNull();
    expect(neighbourOf(["a"], "x")).toBeNull();
  });
});
