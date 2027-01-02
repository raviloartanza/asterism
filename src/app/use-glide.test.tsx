// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Panels } from "@/book/open-book";
import { useGlide, useGlidingLayout } from "./use-glide";

const NONE: Panels = { left: false, right: false };
const LEFT: Panels = { left: true, right: false };

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("style");
});

describe("the book moving aside for a panel", () => {
  // The tokens say "280ms"; the built stylesheet writes the same as ".28s".
  it.each(["240ms", ".24s"])("takes the panel's 240 ms where the page has it as %s", async (written) => {
    document.documentElement.style.setProperty("--duration-panel-open", written);
    const animate = vi.fn();
    const layers = [{ current: { animate } as unknown as HTMLElement }];
    const viewport = { width: 1440, height: 900, dpr: 1 };
    const prepare = async () => {};
    const { rerender } = renderHook(
      ({ panels }) => {
        const [layout, setLayout] = useGlidingLayout(viewport, panels);
        useGlide({ layout, setLayout, panels, prepare, layers });
      },
      { initialProps: { panels: NONE } },
    );
    await act(async () => rerender({ panels: LEFT }));
    expect(animate.mock.calls[0][1]).toMatchObject({ duration: 240 });
  });

  it("says it is on its way until it has arrived, so that what stands by an item can wait", async () => {
    let arrive!: () => void;
    const finished = new Promise<void>((resolve) => (arrive = resolve));
    const layers = [{ current: { animate: () => ({ finished }) } as unknown as HTMLElement }];
    const stage = { current: document.createElement("div") };
    const viewport = { width: 1440, height: 900, dpr: 1 };
    const prepare = async () => {};
    const { rerender } = renderHook(
      ({ panels }) => {
        const [layout, setLayout] = useGlidingLayout(viewport, panels);
        useGlide({ layout, setLayout, panels, prepare, layers, stage });
      },
      { initialProps: { panels: NONE } },
    );
    expect(stage.current.hasAttribute("data-gliding")).toBe(false);
    await act(async () => rerender({ panels: LEFT }));
    expect(stage.current.hasAttribute("data-gliding")).toBe(true);
    await act(async () => arrive());
    expect(stage.current.hasAttribute("data-gliding")).toBe(false);
  });

  /** The hook on a stage of its own, with a book that is as slow to paint as `prepare` says. */
  function beside(prepare: () => Promise<void>, animate?: () => unknown) {
    const layers = [{ current: { animate } as unknown as HTMLElement }];
    const stage = { current: document.createElement("div") };
    const viewport = { width: 1440, height: 900, dpr: 1 };
    const { rerender } = renderHook(
      ({ panels }) => {
        const [layout, setLayout] = useGlidingLayout(viewport, panels);
        useGlide({ layout, setLayout, panels, prepare, layers, stage });
      },
      { initialProps: { panels: NONE } },
    );
    return {
      ask: (open: boolean) => act(async () => rerender({ panels: open ? LEFT : NONE })),
      marked: () => stage.current.hasAttribute("data-gliding"),
    };
  }

  // The room beside the item changes as soon as the panel is asked for, the book only once it
  // is painted at its new place.
  it("says so from the moment the panel is asked for, not only once the book sets out", async () => {
    const { ask, marked } = beside(() => new Promise(() => {}));
    await ask(true);
    expect(marked()).toBe(true);
    // Asked back before it set out: it is where it was, and nothing is waited for.
    await ask(false);
    expect(marked()).toBe(false);
  });

  it("is not left saying so where nothing travels", async () => {
    const { ask, marked } = beside(async () => {});
    await ask(true);
    expect(marked()).toBe(false);
  });

  it("sets off from where it is seen, when the next panel comes before the last has arrived", async () => {
    const played: Keyframe[][] = [];
    const cancel = vi.fn();
    const layer = document.createElement("div");
    layer.animate = ((frames: Keyframe[]) => {
      played.push(frames);
      return { cancel, finished: new Promise(() => {}) };
    }) as never;
    const viewport = { width: 1440, height: 900, dpr: 1 };
    const { rerender } = renderHook(
      ({ panels }) => {
        const [layout, setLayout] = useGlidingLayout(viewport, panels);
        useGlide({ layout, setLayout, panels, prepare: async () => {}, layers: [{ current: layer }] });
      },
      { initialProps: { panels: NONE } },
    );
    await act(async () => rerender({ panels: LEFT }));
    // Half-way: 20 px right of where it is going, and a tenth larger.
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ transform: "matrix(1.1, 0, 0, 1.1, 20, 4)", getPropertyValue: () => "240ms" } as never);
    await act(async () => rerender({ panels: NONE }));
    vi.restoreAllMocks();
    expect(cancel).toHaveBeenCalledOnce();
    const [x, y, scale] = /translate\((.+)px, (.+)px\) scale\((.+)\)/.exec(String(played[1][0].transform))!.slice(1).map(Number);
    const still = /translate\((.+)px, (.+)px\) scale\((.+)\)/.exec(String(played[0][0].transform))!.slice(1).map(Number);
    // The way back from where it was going, and then as far off it as it was still.
    expect(scale).toBeCloseTo(1.1 / still[2], 5);
    expect(x).toBeCloseTo(20 - (1.1 * still[0]) / still[2], 3);
    expect(y).toBeCloseTo(4 - (1.1 * still[1]) / still[2], 3);
  });
});
