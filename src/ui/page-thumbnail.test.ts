// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPainter } from "./page-thumbnail";

vi.mock("@/page/draw-page", () => ({ drawPage: () => {}, loadPage: async () => {} }));

type Idle = { run: () => void; within: number };

describe("the order thumbnails are drawn in", () => {
  let idle: Idle[] = [];
  let sight: (entries: { target: Element; isIntersecting: boolean }[]) => void = () => {};

  beforeEach(() => {
    idle = [];
    vi.stubGlobal("requestIdleCallback", (run: () => void, { timeout }: { timeout: number }) => {
      const made = { run, within: timeout };
      idle.push(made);
      return made;
    });
    vi.stubGlobal("cancelIdleCallback", (made: Idle) => void (idle = idle.filter((one) => one !== made)));
    window.requestIdleCallback = globalThis.requestIdleCallback;
    window.cancelIdleCallback = globalThis.cancelIdleCallback;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(told: typeof sight) {
          sight = told;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  /** The next idle moment, and what follows from it. */
  const moment = async () => {
    const [next] = idle.splice(0, 1);
    next.run();
    await new Promise((resolve) => setTimeout(resolve));
  };

  it("draws what is in sight first and soon, and the rest of the book when nothing is going on", async () => {
    const drawn: number[] = [];
    const painter = createPainter();
    const stop = painter.watch(document.createElement("div"));
    const pages = [1, 2, 3].map(() => document.createElement("span"));
    pages.forEach((element, index) => painter.ask(element, async () => void drawn.push(index + 1)));
    // Nothing is known to be in sight yet: whatever is drawn may wait.
    expect(idle.map((one) => one.within)).toEqual([3000]);
    sight([{ target: pages[2], isIntersecting: true }]);
    expect(idle.map((one) => one.within)).toEqual([120]);
    await moment();
    expect(drawn).toEqual([3]);
    // Then the others, each in a moment of its own that nothing hurries.
    expect(idle.map((one) => one.within)).toEqual([3000]);
    await moment();
    await moment();
    expect(drawn).toEqual([3, 1, 2]);
    expect(idle).toEqual([]);
    stop();
  });

  it("draws nothing more once the list is gone", () => {
    const painter = createPainter();
    const stop = painter.watch(document.createElement("div"));
    painter.ask(document.createElement("span"), async () => {});
    stop();
    expect(idle).toEqual([]);
  });
});
