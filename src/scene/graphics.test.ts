import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lettingGo, QUIET, smoothFor } from "./graphics";

/** A renderer as far as its buffers go: what it draws into is made as it draws. */
function renderer() {
  const target = { dispose: vi.fn() };
  const render = vi.fn();
  const fake = { render, _frameBufferTargets: new Map([[{}, target]]) };
  return { fake, target, render };
}

describe("a renderer that has nothing to draw", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("lets go of what it draws into a while after its last frame, whoever drew it", () => {
    const { fake, target, render } = renderer();
    lettingGo(fake);
    fake.render("scene", "camera");
    expect(render).toHaveBeenCalledWith("scene", "camera");
    vi.advanceTimersByTime(QUIET - 1);
    expect(target.dispose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(target.dispose).toHaveBeenCalledOnce();
  });

  it("keeps it while frames come, with one timer waiting and no more", () => {
    const { fake, target } = renderer();
    lettingGo(fake);
    for (let frame = 0; frame < 200; frame++) {
      fake.render("scene", "camera");
      vi.advanceTimersByTime(16);
      expect(vi.getTimerCount()).toBe(1);
    }
    expect(target.dispose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(QUIET);
    expect(target.dispose).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("leaves nothing waiting once it is told to stop", () => {
    const { fake, target } = renderer();
    const held = lettingGo(fake);
    fake.render("scene", "camera");
    held.stop();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(QUIET);
    expect(target.dispose).not.toHaveBeenCalled();
  });
});

describe("the smoothing of edges", () => {
  it("is left out only where the frame's pixels are too fine to show a step", () => {
    const target = { samples: 4, dispose: vi.fn() };
    const fake = { _samples: 4, _frameBufferTargets: new Map([[{}, target]]) };
    smoothFor(fake, 2);
    expect([fake._samples, target.dispose.mock.calls.length]).toEqual([4, 0]);
    // A phone's own pixels, at rest: what is kept is let go of, to be made again without.
    smoothFor(fake, 3);
    expect([fake._samples, target.samples, target.dispose.mock.calls.length]).toEqual([0, 0, 1]);
    smoothFor(fake, 3);
    expect(target.dispose).toHaveBeenCalledOnce();
    smoothFor(fake, 1.5);
    expect([fake._samples, target.samples, target.dispose.mock.calls.length]).toEqual([4, 4, 2]);
  });
});
