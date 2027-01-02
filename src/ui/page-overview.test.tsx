// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newBook } from "@/book/new";
import { PageOverview } from "./page-overview";

// next/font is a step of the build; here a family name is enough.
vi.mock("@/page/typefaces", () => ({ fontOf: () => "16px serif", loadTypeface: async () => true }));

const nothing = () => {};
/** The element each watch of the thumbnails judges "near" by. */
let roots: Element[] = [];

beforeEach(() => {
  roots = [];
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.stubGlobal("requestIdleCallback", () => 1);
  vi.stubGlobal("cancelIdleCallback", nothing);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(_: unknown, { root }: { root: Element }) {
        roots.push(root);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.head.querySelector("style")?.remove();
});

const shown = () => {
  let next = 0;
  const book = newBook({ title: "", now: 1, makeId: () => `id${next++}` });
  render(
    <div className="side-panel-body">
      <PageOverview
        book={book}
        pages={book.pages}
        current={0}
        inView={[0, 1]}
        removed={null}
        onUndoRemoval={nothing}
        onDismissRemoval={nothing}
        onGo={nothing}
        onAdd={() => null}
        onMove={nothing}
        onRemove={nothing}
      />
    </div>,
  );
};

describe("what scrolls the pages (DESIGN.md, Layout: In a low window)", () => {
  it("is their own list, which the foot stands under", () => {
    document.head.insertAdjacentHTML("beforeend", "<style>.pages-list { overflow-y: auto }</style>");
    shown();
    expect(roots.at(-1)!.className).toBe("pages-list");
  });

  // The styles give a low window one scroll for the whole panel, so that its head goes by.
  it("is the panel's body where the list does not scroll by itself", () => {
    document.head.insertAdjacentHTML("beforeend", "<style>.pages-list { overflow-y: visible }</style>");
    shown();
    expect(roots.at(-1)!.className).toBe("side-panel-body");
  });
});
