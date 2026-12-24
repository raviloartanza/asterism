// @vitest-environment jsdom
// Where the Opening stands once GSAP has arrived. GSAP and ScrollTrigger are the real ones.
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useOpening } from "./use-opening";

vi.mock("@/scene", async () => ({ NOMINAL: 2000, durationOf: (await import("@/scene/ease")).durationOf }));

/** The window is scrolled this far before GSAP has arrived, down a track this tall. */
const [SCROLLED, TRACK] = [160, 3200];
/** Where the window stands now. */
let scrolled = SCROLLED;

beforeAll(() => {
  window.matchMedia ??= (query: string) =>
    ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) as unknown as MediaQueryList;
  // As in a browser, the scroll is there at once and its event comes later.
  window.scrollTo = ((to: ScrollToOptions) => {
    scrolled = to.top ?? scrolled;
    setTimeout(() => document.dispatchEvent(new Event("scroll", { bubbles: true })));
  }) as typeof window.scrollTo;
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrolled });
  Object.defineProperty(window, "pageYOffset", { configurable: true, get: () => scrolled });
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
  scrolled = SCROLLED;
  document.documentElement.removeAttribute("style");
  window.history.replaceState(null, "");
});

type Opening = ReturnType<typeof useOpening>;

function Track({ told, made }: { told: (p: number) => void; made: (opening: Opening) => void }) {
  const track = useRef<HTMLDivElement>(null);
  made(useOpening(track, { reduced: false, onProgress: told }));
  return <div ref={track} data-track />;
}

async function arrive(lag: string) {
  document.documentElement.style.setProperty("--duration-scroll-lag", lag);
  const told: number[] = [];
  let opening!: Opening;
  render(<Track told={(p) => told.push(p)} made={(now) => void (opening = now)} />);
  const { ScrollTrigger } = await import("gsap/ScrollTrigger");
  await waitFor(() => expect(ScrollTrigger.getAll()).toHaveLength(1));
  return { told, trigger: ScrollTrigger.getAll()[0], skip: () => act(() => opening.skip()) };
}

/** Longer than the lag, and than a few of GSAP's ticks. */
const wait = () => new Promise((done) => setTimeout(done, 900));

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

  it("arrives at once when skipped part way, and never falls back", async () => {
    const { told, skip } = await arrive(".6s");
    window.scrollTo({ top: 1200, behavior: "instant" });
    await wait();
    expect(told.at(-1)).toBeCloseTo(1200 / (TRACK - window.innerHeight));
    told.length = 0;
    skip();
    await wait();
    expect(told.length).toBeGreaterThan(0);
    expect(Math.min(...told)).toBe(1);
  });
});
