// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FlatCover, type FlatCoverHandle } from "./flat-cover";

vi.mock("./labels", () => ({ paintLabels: () => new Promise(() => {}) }));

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
});
