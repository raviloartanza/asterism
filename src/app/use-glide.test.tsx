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
      { initialProps: { aside: false } },
    );
    await act(async () => rerender({ aside: true }));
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
      { initialProps: { aside: false } },
    );
    expect(stage.current.hasAttribute("data-gliding")).toBe(false);
    await act(async () => rerender({ aside: true }));
    expect(stage.current.hasAttribute("data-gliding")).toBe(true);
    await act(async () => arrive());
    expect(stage.current.hasAttribute("data-gliding")).toBe(false);
  });
});
