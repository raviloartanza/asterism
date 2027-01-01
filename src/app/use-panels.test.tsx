// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePanels } from "./use-panels";

afterEach(cleanup);

const panels = {};

describe("the panels' code", () => {
  it("is fetched once something wants it, and kept", async () => {
    const fetch = vi.fn(async () => panels as never);
    const { result, rerender } = renderHook(({ wanted }) => usePanels(wanted, fetch), { initialProps: { wanted: false } });
    expect(fetch).not.toHaveBeenCalled();
    await act(async () => rerender({ wanted: true }));
    expect(result.current.panels).toBe(panels);
    await act(async () => rerender({ wanted: false }));
    await act(async () => rerender({ wanted: true }));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("says where it could not be fetched, and fetches it again when asked", async () => {
    const fetch = vi.fn<() => Promise<never>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(panels as never);
    const { result } = renderHook(() => usePanels(true, fetch));
    await act(async () => {});
    expect([result.current.panels, result.current.failed]).toEqual([null, true]);
    await act(async () => result.current.retry());
    expect([result.current.panels, result.current.failed]).toEqual([panels, false]);
  });

  it("forgets that it failed once nothing wants it, so that asking again tries again", async () => {
    const fetch = vi.fn<() => Promise<never>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(panels as never);
    const { result, rerender } = renderHook(({ wanted }) => usePanels(wanted, fetch), { initialProps: { wanted: true } });
    await act(async () => {});
    await act(async () => rerender({ wanted: false }));
    await act(async () => rerender({ wanted: true }));
    expect([result.current.panels, result.current.failed]).toEqual([panels, false]);
  });
});
