// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSky } from "./sky";

/** The frames asked for, run by hand. */
let frames: FrameRequestCallback[] = [];
let now = 0;

function run(times = 400) {
  let ran = 0;
  while (frames.length && ran < times) {
    const due = frames;
    frames = [];
    now += 16;
    for (const frame of due) frame(now);
    ran++;
  }
  return ran;
}

const media = (answers: Record<string, boolean>) =>
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: Object.entries(answers).some(([part, matches]) => query.includes(part) && matches),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

function host() {
  document.body.innerHTML = `<main><div class="sky">
    <div class="sky-depth" data-depth="4"></div>
    <div class="sky-depth" data-depth="10"></div>
    <div class="sky-depth" data-depth="22"></div>
    <div class="sky-depth sky-pages" data-depth="10"><svg></svg></div>
  </div></main>`;
  return document.querySelector<HTMLElement>(".sky")!;
}

const shifts = (sky: Element) =>
  [...sky.querySelectorAll<HTMLElement>("[data-depth]")].map((depth) => depth.style.transform);

const move = (x: number, y: number) =>
  window.dispatchEvent(new MouseEvent("pointermove", { clientX: x, clientY: y }));

beforeEach(() => {
  frames = [];
  now = 0;
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
  Object.assign(window, { innerWidth: 1000, innerHeight: 800 });
  media({ hover: true });
});

afterEach(() => vi.unstubAllGlobals());

describe("the sky's depths", () => {
  it("shift against the pointer, 4, 10, and 22 px over the whole window, and come to rest", () => {
    const sky = host();
    const made = createSky(sky);
    move(1000, 800);
    const ran = run();
    expect(shifts(sky)).toEqual([
      "translate3d(-2px, -2px, 0px)",
      "translate3d(-5px, -5px, 0px)",
      "translate3d(-11px, -11px, 0px)",
      "translate3d(-5px, -5px, 0px)",
    ]);
    expect(ran).toBeLessThan(200);
    expect(frames).toHaveLength(0);
    move(0, 0);
    run();
    expect(shifts(sky)[2]).toBe("translate3d(11px, 11px, 0px)");
    made.dispose();
  });

  it("follow softly", () => {
    const sky = host();
    const made = createSky(sky);
    move(1000, 400);
    run(2);
    const x = Number.parseFloat(shifts(sky)[2].replace("translate3d(", ""));
    expect(x).toBeLessThan(0);
    expect(x).toBeGreaterThan(-4);
    made.dispose();
  });

  it("stay where they are while held, and go on after", () => {
    const sky = host();
    const made = createSky(sky);
    made.hold(true);
    move(1000, 800);
    run();
    expect(shifts(sky).join("")).toBe("");
    made.hold(false);
    run();
    expect(shifts(sky)[2]).toBe("translate3d(-11px, -11px, 0px)");
    made.dispose();
  });

  it.each([
    ["a finger", { hover: false }],
    ["reduced motion", { hover: true, "reduced-motion": true }],
  ])("do not move for %s", (_, answers) => {
    media(answers);
    const sky = host();
    const made = createSky(sky);
    move(1000, 800);
    run();
    expect(shifts(sky).join("")).toBe("");
    made.dispose();
  });

  it("are let go of", () => {
    const sky = host();
    createSky(sky).dispose();
    move(1000, 800);
    expect(frames).toHaveLength(0);
  });
});
