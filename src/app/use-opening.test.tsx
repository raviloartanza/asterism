// @vitest-environment jsdom
// Where the Opening stands once GSAP has arrived. GSAP and ScrollTrigger are the real ones.
import { cleanup, render, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useOpening } from "./use-opening";

vi.mock("@/scene", async () => ({ NOMINAL: 2000, durationOf: (await import("@/scene/ease")).durationOf }));

/** The window is scrolled this far before GSAP has arrived, down a track this tall. */
const [SCROLLED, TRACK] = [160, 3200];

beforeAll(() => {
  window.matchMedia ??= (query: string) =>
    ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) as unknown as MediaQueryList;
  window.scrollTo = () => {};
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => SCROLLED });
  Object.defineProperty(window, "pageYOffset", { configurable: true, get: () => SCROLLED });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.track === undefined ? window.innerHeight : TRACK;
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const tall = this.dataset.track === undefined ? 0 : TRACK;
    return { top: -SCROLLED, bottom: tall - SCROLLED, left: 0, right: 0, width: 0, height: tall, x: 0, y: -SCROLLED } as DOMRect;
  });
});
afterAll(() => void vi.restoreAllMocks());
afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("style");
  window.history.replaceState(null, "");
});

function Track({ told }: { told: (p: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  useOpening(track, { reduced: false, onProgress: told });
  return <div ref={track} data-track />;
}

async function arrive(lag: string) {
  document.documentElement.style.setProperty("--duration-scroll-lag", lag);
  const told: number[] = [];
  render(<Track told={(p) => told.push(p)} />);
  const { ScrollTrigger } = await import("gsap/ScrollTrigger");
  await waitFor(() => expect(ScrollTrigger.getAll()).toHaveLength(1));
  return { told, trigger: ScrollTrigger.getAll()[0] };
}

describe("the Opening once GSAP has arrived", () => {
  // The build writes a token of 600ms as .6s.
  it.each(["600ms", ".6s"])("lags the scroll by the whole of a duration written %s", async (written) => {
    const { trigger } = await arrive(written);
    expect(trigger.vars.scrub).toBe(0.6);
  });

  it("stays where the scroll has brought it", async () => {
    const { told } = await arrive(".6s");
    const at = SCROLLED / (TRACK - window.innerHeight);
    // Followed natively at once, and never taken back to the folded sheet.
    expect(told[0]).toBeCloseTo(at);
    expect(Math.min(...told)).toBeCloseTo(at);
  });
});
