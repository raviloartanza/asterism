// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { arrivalScript, arrivedFor, BOOKS_KEY, endArrival, rememberBooks } from "./arrival";

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "");
  endArrival();
  vi.restoreAllMocks();
});

/** What the inline script of the head does, run as the browser runs it: from its source alone. */
const firstPaint = () => new Function(arrivalScript())();

describe("arriving, decided before the first paint", () => {
  it("is at the folded sheet for a visitor with no book", () => {
    firstPaint();
    expect(arrivedFor()).toBeNull();
  });

  it("is at the shelf for one whose books are remembered, and not once they are gone", () => {
    rememberBooks(true);
    expect(localStorage.getItem(BOOKS_KEY)).toBe("1");
    firstPaint();
    expect(arrivedFor()).toBe("books");
    endArrival();
    rememberBooks(false);
    firstPaint();
    expect(arrivedFor()).toBeNull();
  });

  it.each(["shelf", "book"])("is at the shelf for a reload at the %s, whether or not there is a book", (view) => {
    window.history.replaceState({ foldlore: view }, "");
    firstPaint();
    expect(arrivedFor()).toBe("view");
  });

  it("is at the folded sheet for a reload during the opening", () => {
    window.history.replaceState({ foldlore: "opening" }, "");
    firstPaint();
    expect(arrivedFor()).toBeNull();
  });

  it("is at the folded sheet where the browser refuses its storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("refused");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("refused");
    });
    expect(() => rememberBooks(true)).not.toThrow();
    firstPaint();
    expect(arrivedFor()).toBeNull();
  });
});
