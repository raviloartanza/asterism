// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PaperPiece } from "./paper-piece";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("a piece of paper", () => {
  it("may be painted after it has left the page, where the moment comes too late to be called off", () => {
    // The browser takes the moment up all the same: it was already on its way.
    const moments: (() => void)[] = [];
    vi.stubGlobal("requestIdleCallback", (run: () => void) => moments.push(run));
    vi.stubGlobal("cancelIdleCallback", () => {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    render(<PaperPiece paper={{ kind: "lined", tone: "white" }} />).unmount();

    expect(moments).toHaveLength(1);
    expect(moments[0]).not.toThrow();
  });
});
