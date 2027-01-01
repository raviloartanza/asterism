// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useGlide, useGlidingLayout } from "./use-glide";

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("style");
});

describe("the book moving aside for a panel", () => {
  // The tokens say "280ms"; the built stylesheet writes the same as ".28s".
  it.each(["280ms", ".28s"])("takes the panel's 280 ms where the page has it as %s", async (written) => {
    document.documentElement.style.setProperty("--duration-panel-open", written);
    const animate = vi.fn();
    const layers = [{ current: { animate } as unknown as HTMLElement }];
    const viewport = { width: 1440, height: 900, dpr: 1 };
    const prepare = async () => {};
    const { rerender } = renderHook(
      ({ aside }) => {
        const [layout, setLayout] = useGlidingLayout(viewport, aside);
        useGlide({ layout, setLayout, aside, prepare, layers });
      },
      { initialProps: { aside: null as "properties" | "catalogue" | null } },
    );
    await act(async () => rerender({ aside: "properties" }));
    expect(animate.mock.calls[0][1]).toMatchObject({ duration: 280 });
  });

  it("says it is on its way until it has arrived, so that what stands by an item can wait", async () => {
    let arrive!: () => void;
    const finished = new Promise<void>((resolve) => (arrive = resolve));
    const layers = [{ current: { animate: () => ({ finished }) } as unknown as HTMLElement }];
    const stage = { current: document.createElement("div") };
    const viewport = { width: 1440, height: 900, dpr: 1 };
    const prepare = async () => {};
    const { rerender } = renderHook(
      ({ aside }) => {
        const [layout, setLayout] = useGlidingLayout(viewport, aside);
        useGlide({ layout, setLayout, aside, prepare, layers, stage });
      },
      { initialProps: { aside: null as "properties" | "catalogue" | null } },
    );
    expect(stage.current.hasAttribute("data-gliding")).toBe(false);
    await act(async () => rerender({ aside: "properties" }));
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
      ({ aside }) => {
        const [layout, setLayout] = useGlidingLayout(viewport, aside);
        useGlide({ layout, setLayout, aside, prepare, layers, stage });
      },
      { initialProps: { aside: null as "properties" | "catalogue" | null } },
    );
    return {
      ask: (aside: boolean) => act(async () => rerender({ aside: aside ? "properties" : null })),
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
});
