// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FlatCover, type FlatCoverHandle } from "./flat-cover";

const painted = vi.hoisted(() => vi.fn<() => Promise<unknown>>(() => new Promise(() => {})));
vi.mock("./labels", () => ({ paintLabels: painted }));

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("style");
});

describe("the book in hand without graphics", () => {
  // The build writes a token of 1400ms as 1.4s.
  it.each(["1400ms", "1.4s"])("is pulled for the whole of a duration written %s", async (written) => {
    const style = document.documentElement.style;
    style.setProperty("--duration-book-pull", written);
    style.setProperty("--ease-book-pull", "linear");
    const lasted: unknown[] = [];
    HTMLElement.prototype.animate = vi.fn((_frames, options) => {
      lasted.push((options as KeyframeAnimationOptions).duration);
      return { finished: Promise.resolve() } as unknown as Animation;
    });
    const book = createRef<FlatCoverHandle>();
    render(<FlatCover ref={book} model="linen" title="" across={0.2} thickness={0.26} />);
    await book.current!.pull({ x: 10, y: 10, width: 48, height: 200 });
    expect(lasted).toEqual([1400]);
  });

  // By night the strip is dimmed as the boards are and the slip on it as a label is, so that a
  // spine never outshines its own cover (DESIGN.md, Book Models).
  it.each([
    ["marbled", 1],
    ["linen", 0],
  ] as const)("lays the slip on a spine's strip of paper again on its own: %s", async (model, slips) => {
    const picture = { toDataURL: () => "data:image/png;base64," };
    painted.mockResolvedValue({ spine: picture, cover: picture });
    const { container } = render(<FlatCover ref={createRef<FlatCoverHandle>()} model={model} title="" across={0.2} thickness={0.26} />);
    await waitFor(() => expect(container.querySelector(".flat-closed-spine img")).not.toBeNull());
    expect(container.querySelectorAll(".flat-closed-spine img.flat-slip")).toHaveLength(slips);
  });
});
