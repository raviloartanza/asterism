// @vitest-environment jsdom
import { cleanup, render, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FASTENING } from "@/book/models";
import type { Model } from "@/book/types";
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

// A strap or a loop is undone before the cover swings, inside the same movement
// (DESIGN.md, Effects: Cover open).
describe("what holds a flat book shut", () => {
  type Played = { on: string; frames: Keyframe[]; duration: number };

  /** Opens and closes the flat book of `model`, and tells what was played on what. */
  async function moved(model: Model, still = false) {
    const style = document.documentElement.style;
    for (const [name, value] of [["--duration-cover", "1100ms"], ["--duration-handover", "90ms"], ["--duration-reduced", "200ms"]]) {
      style.setProperty(name, value);
    }
    window.matchMedia = ((query: string) => ({ matches: still && query.includes("reduced") })) as unknown as typeof window.matchMedia;
    const played: Played[] = [];
    HTMLElement.prototype.animate = vi.fn(function (this: HTMLElement, frames, options) {
      played.push({ on: this.className, frames: frames as Keyframe[], duration: (options as KeyframeAnimationOptions).duration as number });
      return { finished: Promise.resolve() } as unknown as Animation;
    });
    const book = createRef<FlatCoverHandle>();
    const { container } = render(<FlatCover ref={book} model={model} title="" across={0.2} thickness={0.26} />);
    const page = { x: 0, y: 0, width: 300, height: 400 };
    await book.current!.open(page);
    const opening = played.splice(0);
    await book.current!.close(page);
    return { container, opening, closing: played };
  }
  const on = (played: Played[], name: string) => played.filter((one) => one.on === name);

  it.each(["leather", "flannel"] as const)("is taken off %s before the cover swings, and put back after it", async (model) => {
    const { opening, closing } = await moved(model);
    const [tie] = on(opening, "flat-tie");
    const [swing] = on(opening, "flat-closed-front");
    expect(tie.duration).toBe(swing.duration);
    // Undone at the offset the lit book is undone at, the cover still shut until then.
    expect(tie.frames.find((frame) => frame.offset === FASTENING.undone)?.opacity).toBe(0);
    expect(swing.frames.find((frame) => frame.offset === FASTENING.free)?.transform).toBe(swing.frames[0].transform);
    const [back] = on(closing, "flat-tie");
    const [shut] = on(closing, "flat-closed-front");
    expect(back.frames.find((frame) => frame.offset === 1 - FASTENING.undone)?.opacity).toBe(0);
    expect(back.frames.at(-1)?.opacity).toBe(1);
    expect(shut.frames.find((frame) => frame.offset === 1 - FASTENING.free)?.transform).toBe(shut.frames.at(-1)?.transform);
  });

  it.each(["leather", "flannel"] as const)("flies nowhere under reduced motion: %s", async (model) => {
    const { opening } = await moved(model, true);
    const [tie] = on(opening, "flat-tie");
    expect(tie.frames.every((frame) => frame.transform === undefined)).toBe(true);
  });

  it("is on no other model", async () => {
    const { container, opening } = await moved("linen");
    expect(container.querySelector(".flat-tie")).toBeNull();
    expect(on(opening, "flat-closed-front")[0].frames).toHaveLength(2);
  });
});
