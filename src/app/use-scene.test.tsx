// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScene } from "./use-scene";

const scene = vi.hoisted(() => ({ backend: "webgl2", theme: () => {}, dispose: () => {} }));
const createScene = vi.hoisted(() => vi.fn(() => Promise.resolve(scene)));
vi.mock("@/scene", () => ({ createScene }));

/** What the device can draw with. */
let webgl2 = true;

beforeEach(() => {
  webgl2 = true;
  createScene.mockClear();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    ((type: string) => (type === "webgl2" && webgl2 ? { getExtension: () => null } : null)) as never,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the scene beside React", () => {
  it("is made at once where a star is touched, and says how it draws", async () => {
    const hook = renderHook(() => useScene(true));
    await act(async () => {});
    await act(async () => {});
    expect(createScene).toHaveBeenCalledTimes(1);
    expect(hook.result.current).toEqual({ scene, graphics: "webgl2" });
  });

  it("is not so much as fetched where nothing can draw it", async () => {
    webgl2 = false;
    const hook = renderHook(() => useScene(true));
    await act(async () => {});
    await act(async () => {});
    expect(createScene).not.toHaveBeenCalled();
    expect(hook.result.current).toEqual({ scene: null, graphics: "none" });
  });
});
