// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HALO, momentAt, momentKind, STRANGERS } from "./moments";
import { createSky, type Frame, type MakeCanvas, type SkyCanvas, type Told } from "./sky";

/** The frames asked for, run by hand. */
let frames: FrameRequestCallback[] = [];
let now = 0;

/** So many refreshes of the screen, `step` ms apart; stops when nothing asks for more. */
function run(times = 1, step = 16) {
  let ran = 0;
  while (frames.length && ran < times) {
    const due = frames;
    frames = [];
    now += step;
    for (const frame of due) frame(now);
    ran++;
  }
  return ran;
}
const seconds = (s: number, step = 16) => run(Math.round((s * 1000) / step), step);

const queries = new Map<string, Set<() => void>>();
let matching: Record<string, boolean> = {};
function media(answers: Record<string, boolean>) {
  matching = answers;
  for (const listeners of queries.values()) listeners.forEach((told) => told());
}

/** A canvas that records what it is asked to draw. */
function fake() {
  const drawn: Frame[] = [];
  let told: Told;
  const canvas = {
    element: document.createElement("canvas"),
    size: () => ({ width: 1000, height: 800 }),
    layout: vi.fn(),
    race: vi.fn(),
    comet: vi.fn<SkyCanvas["comet"]>(() => 9),
    ready: vi.fn(() => true),
    fading: vi.fn(() => false),
    // The arrays are written over every frame: kept as they were.
    draw: vi.fn(
      (frame: Frame) =>
        void drawn.push({
          ...frame,
          flash: frame.flash.slice(),
          hush: frame.hush.slice(),
          flow: {
            runs: frame.flow.runs.slice(),
            done: frame.flow.done,
            gaps: frame.flow.gaps.slice(),
            rode: frame.flow.rode.slice(),
          },
          flock: { ...frame.flock },
          aura: { ...frame.aura },
          flight: { ...frame.flight },
          moment: { ...frame.moment },
          hand: {
            wake: frame.hand.wake.slice(),
            glow: frame.hand.glow.slice(),
            dust: frame.hand.dust.slice(),
            reach: frame.hand.reach,
          },
        }),
    ),
    lower: vi.fn(() => true),
    raise: vi.fn(),
    quality: vi.fn(() => ({ step: 0, software: false })),
    dispose: vi.fn(),
  };
  const make: MakeCanvas = async (_host, events) => {
    told = events;
    return canvas;
  };
  return { canvas, make, drawn, last: () => drawn[drawn.length - 1], told: () => told };
}

function page() {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = `<main><div class="sky">
    <div class="sky-depth" data-depth="4"><svg></svg></div>
    <div class="sky-quiet"></div>
  </div><div class="closed-book-cover"></div><button data-keep-clear>x</button></main>`;
  return document.querySelector<HTMLElement>(".sky")!;
}

async function live(tell?: (said: string | null) => void, ready?: (spy: ReturnType<typeof fake>) => void) {
  const sky = page();
  const spy = fake();
  ready?.(spy);
  const made = createSky(sky, spy.make, tell);
  await Promise.resolve();
  await Promise.resolve();
  return { sky, made, ...spy };
}

const move = (x: number, y: number) =>
  window.dispatchEvent(new MouseEvent("pointermove", { clientX: x, clientY: y }));
const touch = (type: string, x: number, y: number, target: Element = document.body) => {
  const event = new Event(type, { bubbles: true });
  const point = { clientX: x, clientY: y, identifier: 1 };
  Object.assign(event, { touches: type === "touchend" ? [] : [point], changedTouches: [point] });
  target.dispatchEvent(event);
};
let hidden = false;
const show = (value: boolean) => {
  hidden = !value;
  document.dispatchEvent(new Event("visibilitychange"));
};
const attribute = async (name: string, value: string | null) => {
  if (value === null) document.documentElement.removeAttribute(name);
  else document.documentElement.setAttribute(name, value);
  await Promise.resolve();
};

beforeEach(() => {
  frames = [];
  now = 0;
  hidden = false;
  queries.clear();
  matching = { "hover: hover": true };
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
  vi.stubGlobal("matchMedia", (query: string) => {
    const listeners = queries.get(query) ?? new Set();
    queries.set(query, listeners);
    return {
      get matches() {
        return Object.entries(matching).some(([part, matches]) => query.includes(part) && matches);
      },
      addEventListener: (_: string, told: () => void) => listeners.add(told),
      removeEventListener: (_: string, told: () => void) => listeners.delete(told),
    };
  });
  vi.spyOn(performance, "now").mockImplementation(() => now);
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  Object.assign(window, { innerWidth: 1000, innerHeight: 800 });
  document.documentElement.removeAttribute("data-sky");
  document.documentElement.removeAttribute("data-sky-still");
  document.documentElement.style.removeProperty("--aura");
});

const made: { dispose(): void }[] = [];
afterEach(() => {
  made.splice(0).forEach((sky) => sky.dispose());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const kept = async () => {
  const all = await live();
  made.push(all.made);
  return all;
};

describe("the canvas takes the chart's place", () => {
  it("only once it has drawn the sky as the drawing shows it", async () => {
    const sky = page();
    const spy = fake();
    made.push(createSky(sky, spy.make));
    expect(sky.hasAttribute("data-live")).toBe(false);
    spy.canvas.draw.mockImplementationOnce((frame: Frame) => {
      expect(sky.hasAttribute("data-live")).toBe(false);
      spy.drawn.push({ ...frame });
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(spy.drawn[0]).toMatchObject({ time: 0, mist: 0, x: 0, y: 0, dim: 0, woken: 0, surged: 0 });
    expect(sky.hasAttribute("data-live")).toBe(true);
    // It lies under the wash round the book, as the drawing did.
    expect(spy.canvas.element.nextElementSibling?.className).toBe("sky-quiet");
  });

  it.each([
    ["no WebGL 2", async () => null],
    [
      "code that does not arrive",
      async () => {
        throw new Error("offline");
      },
    ],
  ])("never with %s: the drawing stands, and nothing runs", async (_, make) => {
    const sky = page();
    made.push(createSky(sky, make as MakeCanvas));
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(sky.hasAttribute("data-live")).toBe(false);
    expect(document.documentElement.dataset.sky).toBe("none");
    move(1000, 800);
    expect(frames).toHaveLength(0);
  });

  it("gives the drawing its trails where there is no WebGL 2, so that the standing sky is whole", async () => {
    const sky = page();
    made.push(createSky(sky, async () => null));
    await vi.waitFor(() => expect(sky.querySelectorAll(".sky-depth > svg path").length).toBeGreaterThan(20));
  });

  it("stands a bird there for each filled page, for the day, as the count changes", async () => {
    const sky = page();
    sky.innerHTML += '<div class="sky-depth" data-depth="10"><svg></svg></div>';
    const living = createSky(sky, async () => null);
    made.push(living);
    living.show(2);
    await vi.waitFor(() => expect(sky.querySelectorAll(".sky-flock > path")).toHaveLength(2));
    living.light(2, 5);
    expect(sky.querySelectorAll(".sky-flock > path")).toHaveLength(5);
    living.show(0);
    expect(sky.querySelector(".sky-flock")).toBeNull();
  });

  it("is gone again when the sky is let go of, also before its code arrived", async () => {
    const sky = page();
    const spy = fake();
    createSky(sky, spy.make).dispose();
    await Promise.resolve();
    await Promise.resolve();
    expect(spy.canvas.element.isConnected).toBe(false);
    expect(spy.canvas.dispose).toHaveBeenCalled();
    expect(frames).toHaveLength(0);
  });
});

describe("the living sky", () => {
  it("writes to the page only when what is on it changes", async () => {
    const { sky } = await kept();
    seconds(1);
    const written = vi.spyOn(sky.style, "setProperty");
    seconds(2);
    expect(written).not.toHaveBeenCalled();
  });

  it("moves by itself", async () => {
    const { last } = await kept();
    seconds(3);
    expect(last().time).toBeGreaterThan(2.4);
    expect(last().time).toBeLessThan(3.01);
    expect(last().mist).toBeCloseTo(last().time, 1);
  });

  it("wakes over about two seconds: the trails grow behind its stars", async () => {
    const { last } = await kept();
    seconds(1);
    expect(last().woken).toBeGreaterThan(0.4);
    expect(last().woken).toBeLessThan(0.6);
    seconds(1.2);
    expect(last().woken).toBe(1);
  });

  it("is awake already where it comes up behind the open book", async () => {
    const sky = page();
    const spy = fake();
    const living = createSky(sky, spy.make);
    made.push(living);
    living.dim(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(spy.drawn[0].woken).toBe(1);
  });

  it("follows the pointer softly", async () => {
    const { last } = await kept();
    move(1000, 400);
    run(2);
    expect(last().x).toBeGreaterThan(0);
    expect(last().x).toBeLessThan(0.3);
    seconds(2);
    expect(last().x).toBeCloseTo(0.5, 2);
  });

  it("does not follow while held, and goes on moving", async () => {
    const { made: sky, last } = await kept();
    seconds(1);
    sky.hold(true);
    move(1000, 800);
    const before = last().time;
    seconds(1);
    expect(last().x).toBe(0);
    expect(last().time).toBeGreaterThan(before + 0.9);
    sky.hold(false);
    seconds(2);
    expect(last().x).toBeCloseTo(0.5, 2);
  });

  it("follows a finger drawn over it, and eases back when it lifts", async () => {
    matching = {};
    const { last } = await kept();
    touch("touchstart", 500, 400);
    touch("touchmove", 800, 400);
    seconds(1);
    // The depths go with the finger: `x` is where a pointer would stand to put them there.
    expect(last().x).toBeCloseTo(-0.3, 1);
    touch("touchend", 800, 400);
    seconds(2);
    expect(last().x).toBeCloseTo(0, 2);
  });

  it("leaves a finger on a control, or on the book, alone", async () => {
    matching = {};
    const { last } = await kept();
    for (const target of ["button", ".closed-book-cover"]) {
      const element = document.querySelector(target)!;
      touch("touchstart", 500, 400, element);
      touch("touchmove", 800, 400, element);
      seconds(0.5);
      expect(last().x).toBe(0);
      touch("touchend", 800, 400, element);
    }
  });

  it("comes to rest within about half a second when held still, and wakes again", async () => {
    const { last } = await kept();
    seconds(2);
    await attribute("data-sky-still", "");
    const pressed = last().time;
    seconds(0.7);
    expect(frames).toHaveLength(0);
    // It eased: it went on a little, and no further.
    expect(last().time).toBeGreaterThan(pressed + 0.1);
    expect(last().time).toBeLessThan(pressed + 0.5);
    const rested = last().time;
    move(1000, 800);
    expect(frames).toHaveLength(0);
    await attribute("data-sky-still", null);
    seconds(1);
    expect(last().time).toBeGreaterThan(rested + 0.5);
  });

  it("stands as it is for reduced motion: it only comes in, and stops", async () => {
    matching = { "reduced-motion": true, "hover: hover": true };
    const { last } = await kept();
    seconds(5);
    expect(frames).toHaveLength(0);
    expect(last().time).toBe(0);
    // A standing sky with its trails in full.
    expect(last().woken).toBe(1);
    move(1000, 800);
    expect(frames).toHaveLength(0);
    // Asked for while the page is open, and taken back.
    media({ "reduced-motion": false, "hover: hover": true });
    seconds(2);
    expect(last().time).toBeGreaterThan(1);
  });

  it("stops in a hidden tab and goes on from where it was", async () => {
    const { last } = await kept();
    seconds(2);
    show(false);
    expect(frames).toHaveLength(0);
    const left = last().time;
    now += 60_000;
    show(true);
    run(2);
    expect(last().time).toBeGreaterThan(left);
    expect(last().time).toBeLessThan(left + 0.2);
  });

  it("draws again when the plate changes from night to day, also at rest", async () => {
    const { canvas } = await kept();
    await attribute("data-sky-still", "");
    seconds(3);
    expect(frames).toHaveLength(0);
    const draws = canvas.draw.mock.calls.length;
    await attribute("data-theme", "light");
    expect(canvas.layout).toHaveBeenCalled();
    expect(canvas.draw.mock.calls.length).toBeGreaterThan(draws);
  });

  it("lets the drawing stand while the graphics are lost, and comes back with them", async () => {
    const { sky, told, last } = await kept();
    seconds(1);
    told().lost();
    expect(sky.hasAttribute("data-live")).toBe(false);
    expect(frames).toHaveLength(0);
    told().restored();
    expect(sky.hasAttribute("data-live")).toBe(true);
    const back = last().time;
    seconds(1);
    expect(last().time).toBeGreaterThan(back + 0.5);
  });
});

describe("behind the open book", () => {
  it("dims as it is told, on the clock it is told on", async () => {
    const { made: sky, last, sky: host } = await kept();
    seconds(1);
    for (let i = 1; i <= 100; i++) {
      sky.dim(i / 100);
      run(1);
      expect(last().dim).toBeCloseTo(i / 100, 5);
    }
    expect(host.style.getPropertyValue("--sky-dim")).toBe("1");
    // And back, as a hurried closing has it: fast, and still in step.
    for (let i = 9; i >= 0; i--) {
      sky.dim(i / 10);
      run(3);
      expect(last().dim).toBeCloseTo(i / 10, 5);
    }
  });

  it("eases there when there is no movement to say how", async () => {
    const { made: sky, last } = await kept();
    seconds(1);
    sky.dim(1);
    run(3);
    expect(last().dim).toBeGreaterThan(0);
    expect(last().dim).toBeLessThan(0.5);
    seconds(1);
    expect(last().dim).toBe(1);
  });

  it("goes on at half the speed, drawn half as often, and follows nothing", async () => {
    const { made: sky, last, canvas } = await kept();
    seconds(1);
    sky.dim(1);
    seconds(1);
    const from = last().time;
    const draws = canvas.draw.mock.calls.length;
    move(1000, 800);
    seconds(4);
    expect(last().time - from).toBeCloseTo(2, 1);
    expect(last().x).toBe(0);
    expect(canvas.draw.mock.calls.length - draws).toBeGreaterThan(100);
    expect(canvas.draw.mock.calls.length - draws).toBeLessThan(140);
  });

  it("draws every frame of the great wave over the night, though the book moves", async () => {
    const { made: sky, canvas } = await kept();
    const drawn = () => {
      const from = canvas.draw.mock.calls.length;
      seconds(1);
      return canvas.draw.mock.calls.length - from;
    };
    seconds(3);
    sky.busy(true);
    sky.wave();
    expect(drawn()).toBeGreaterThan(55);
    // The wave over, the sky gives way again.
    seconds(2);
    expect(drawn()).toBeLessThan(35);
    // By day the whirl is dear: it gives way all the same.
    sky.busy(false);
    await attribute("data-theme", "light");
    seconds(3);
    sky.busy(true);
    sky.wave();
    expect(drawn()).toBeLessThan(35);
  });

  it("gives way even to the great wave where the processor draws", async () => {
    const all = await live(undefined, (spy) => spy.canvas.quality.mockReturnValue({ step: 0, software: true }));
    made.push(all.made);
    seconds(3);
    all.made.busy(true);
    all.made.wave();
    const from = all.canvas.draw.mock.calls.length;
    seconds(1);
    expect(all.canvas.draw.mock.calls.length - from).toBeLessThan(35);
  });

  it("holds the mist's frame while the book moves, and draws less often", async () => {
    const { made: sky, last, canvas } = await kept();
    seconds(3);
    sky.busy(true);
    run(2);
    const held = last();
    const draws = canvas.draw.mock.calls.length;
    seconds(2);
    expect(last().busy).toBe(true);
    expect(last().mist).toBe(held.mist);
    expect(last().time).toBeGreaterThan(held.time + 1.5);
    expect(canvas.draw.mock.calls.length - draws).toBeLessThan(70);
    sky.busy(false);
    seconds(1);
    expect(last().mist).toBeGreaterThan(held.mist);
  });
});

describe("comets", () => {
  it("are asked for every so often, clear of the book and of what is written and pressed", async () => {
    const { canvas, last } = await kept();
    const box = vi.spyOn(document.querySelector(".closed-book-cover")!, "getBoundingClientRect");
    box.mockReturnValue({ left: 250, top: 100, right: 750, bottom: 700 } as DOMRect);
    seconds(2);
    expect(canvas.comet).not.toHaveBeenCalled();
    seconds(3);
    expect(canvas.comet).toHaveBeenCalledTimes(1);
    const [laps, k, , , open, keeps] = canvas.comet.mock.calls[0];
    expect(laps).toBe(last().laps);
    expect(k).toBe(0);
    expect(open).toBe(false);
    expect(keeps).toContainEqual([250, 100, 750, 700]);
    // The canvas said nine seconds to the next.
    seconds(6);
    expect(canvas.comet).toHaveBeenCalledTimes(1);
    seconds(2);
    expect(canvas.comet).toHaveBeenCalledTimes(2);
    expect(canvas.comet.mock.calls[1][1]).toBe(1);
  });

  it("do not come while stars are being joined", async () => {
    const { made: sky, canvas } = await kept();
    sky.hold(true);
    seconds(40);
    expect(canvas.comet).not.toHaveBeenCalled();
    sky.hold(false);
    seconds(5);
    expect(canvas.comet).toHaveBeenCalledTimes(1);
  });

  it("that are on their way go out where they are once stars are taken up, not behind the open book", async () => {
    const { made: sky, last } = await kept();
    seconds(1);
    const { laps } = last();
    const comet = () => ({ kind: 1 as const, star: 0, start: last().time + 1, length: 7, tail: 1, race: 0, until: last().time + 8 });
    laps.list.push(comet(), { kind: 0, star: 1, start: 0, length: 90, tail: 0, race: 1, until: 90 });
    const version = laps.version;
    sky.hold(true);
    expect(laps.list[0].until).toBeCloseTo(last().time, 0);
    expect(laps.list[1].until).toBe(90);
    expect(laps.version).toBeGreaterThan(version);
    // Behind the open book, which holds the sky too, they run on.
    sky.hold(false);
    sky.dim(1);
    laps.list.splice(0, 2, comet());
    sky.hold(true);
    expect(laps.list[0].until).toBeGreaterThan(last().time + 5);
  });

  it("go on behind the open book, and are asked for as behind it", async () => {
    const { made: sky, canvas } = await kept();
    sky.hold(true);
    sky.dim(1);
    seconds(20);
    expect(canvas.comet).toHaveBeenCalled();
    expect(canvas.comet.mock.calls.at(-1)![4]).toBe(true);
  });

  it.each(["reduced motion", "held still"])("do not come with %s", async (how) => {
    if (how === "reduced motion") matching = { "reduced-motion": true, "hover: hover": true };
    const { canvas } = await kept();
    if (how === "held still") await attribute("data-sky-still", "");
    seconds(40);
    expect(canvas.comet).not.toHaveBeenCalled();
  });
});

describe("the sky surges", () => {
  /** The movement's clock: so many steps of dim from one end to the other, a frame each. */
  function movement(sky: { dim(share: number): void }, from: number, to: number, drawn: Frame[], steps = 100) {
    const first = drawn.length;
    for (let i = 1; i <= steps; i++) {
      sky.dim(from + ((to - from) * i) / steps);
      run(1);
    }
    seconds(0.6);
    return drawn.slice(first);
  }
  const forward = (frames: Frame[]) => {
    for (let i = 1; i < frames.length; i++) expect(frames[i].surged).toBeGreaterThanOrEqual(frames[i - 1].surged);
  };

  it("as the book opens: ahead once, its trails drawn out most a third of the way, and at rest at the end", async () => {
    const { made: sky, drawn, last } = await kept();
    seconds(3);
    const seen = movement(sky, 0, 1, drawn);
    forward(seen);
    expect(last().surged).toBeCloseTo(1, 2);
    const most = seen.reduce((best, frame) => (frame.stretch > best.stretch ? frame : best));
    expect(most.stretch).toBeGreaterThan(0.8);
    expect(most.dim).toBeGreaterThan(0.2);
    expect(most.dim).toBeLessThan(0.5);
    expect(last().stretch).toBe(0);
  });

  it("gentler as it closes, and never goes back", async () => {
    const { made: sky, drawn, last } = await kept();
    seconds(3);
    movement(sky, 0, 1, drawn);
    const seen = movement(sky, 1, 0, drawn);
    forward(seen);
    expect(last().surged).toBeCloseTo(1.6, 1);
    expect(Math.max(...seen.map((frame) => frame.stretch))).toBeLessThan(0.7);
  });

  it("follows a movement turned back in the middle without a jump", async () => {
    const { made: sky, drawn } = await kept();
    seconds(3);
    const first = drawn.length;
    movement(sky, 0, 0.5, drawn, 40);
    movement(sky, 0.5, 0, drawn, 40);
    const seen = drawn.slice(first);
    forward(seen);
    for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i].stretch - seen[i - 1].stretch)).toBeLessThan(0.2);
  });

  it("does not where the books give way by a cross-fade, nor in a sky that stands", async () => {
    const { made: sky, last } = await kept();
    seconds(1);
    sky.dim(1);
    seconds(1);
    expect(last().surged).toBe(0);
    await attribute("data-sky-still", "");
    seconds(1);
    for (let i = 99; i >= 0; i--) {
      sky.dim(i / 100);
      run(1);
    }
    expect(last().surged).toBe(0);
  });
});

describe("the light over all the stars", () => {
  it("is told for 2.6 seconds by night, while its front crosses and the stars settle", async () => {
    const { made: sky, last } = await kept();
    seconds(1);
    expect(last().wave).toBe(-1);
    sky.wave();
    seconds(0.6);
    expect(last().wave).toBeGreaterThan(0.5);
    expect(last().wave).toBeLessThan(0.7);
    expect(last().small).toBe(false);
    seconds(1.7);
    expect(last().wave).toBeGreaterThan(2);
    seconds(0.6);
    expect(last().wave).toBe(-1);
  });

  it("leaves every star a little ahead for good, once, as it ends", async () => {
    const { made: sky, last } = await kept();
    seconds(1);
    sky.wave();
    seconds(2.4);
    expect(last().surged).toBe(0);
    seconds(0.6);
    expect(last().surged).toBeCloseTo(0.14, 9);
    seconds(2);
    expect(last().surged).toBeCloseTo(0.14, 9);
  });

  it("is a quick ring of half a second at a later opening, and moves no star on", async () => {
    const { made: sky, last } = await kept();
    seconds(1);
    sky.wave(true);
    seconds(0.3);
    expect(last().small).toBe(true);
    expect(last().wave).toBeGreaterThan(0.2);
    seconds(0.4);
    expect(last().wave).toBe(-1);
    expect(last().surged).toBe(0);
    // The great one after it is great again.
    sky.wave();
    seconds(0.3);
    expect(last().small).toBe(false);
  });

  it("can say whether it would go out: not where the sky stands", async () => {
    const { made: sky } = await kept();
    expect(sky.waves()).toBe(true);
    await attribute("data-sky-still", "");
    expect(sky.waves()).toBe(false);
  });

  it("does not go out by day where the processor draws, which would show nothing of it", async () => {
    const all = await live(undefined, (spy) => spy.canvas.quality.mockReturnValue({ step: 0, software: true }));
    made.push(all.made);
    expect(all.made.waves()).toBe(true);
    await attribute("data-theme", "light");
    expect(all.made.waves()).toBe(false);
  });

  it("is told for longer by day, while the halo and the birds settle", async () => {
    const { made: sky, last } = await kept();
    await attribute("data-theme", "light");
    seconds(2.5);
    sky.wave();
    seconds(2.5);
    expect(last().wave).toBeGreaterThan(2);
    seconds(1);
    expect(last().wave).toBe(-1);
  });

  it("does not where the sky stands", async () => {
    matching = { "reduced-motion": true, "hover: hover": true };
    const { made: sky, last } = await kept();
    sky.wave();
    expect(sky.waves()).toBe(false);
    seconds(1);
    expect(last().wave).toBe(-1);
    expect(frames).toHaveLength(0);
  });
});

/** A sky over a canvas that has steps to go down and back up. */
async function stepped(tell?: (said: string | null) => void) {
  let step = 0;
  const all = await live(tell, (spy) => {
    spy.canvas.quality.mockImplementation(() => ({ step, software: false }));
    spy.canvas.lower.mockImplementation(() => !!++step);
    spy.canvas.raise.mockImplementation(() => void step--);
  });
  made.push(all.made);
  // Awake, and not long judged: the frames before the sky has woken do not count.
  seconds(2.1);
  return all;
}

/** Slow frames until a step is asked for. */
const untilLowered = (canvas: ReturnType<typeof fake>["canvas"]) => {
  for (let i = 0; i < 1000 && !canvas.lower.mock.calls.length; i++) run(1, 40);
  expect(canvas.lower).toHaveBeenCalledTimes(1);
};

describe("the sky's own frames", () => {
  it("tries a step where it is slow, and takes it back where that brings nothing", async () => {
    const tell = vi.fn();
    const { canvas } = await stepped(tell);
    seconds(30, 40);
    expect(canvas.lower).toHaveBeenCalledTimes(1);
    expect(canvas.raise).toHaveBeenCalledTimes(1);
    expect(tell).toHaveBeenLastCalledWith("25 fps · step 0 · step taken back");
  });

  it("keeps a step that helps", async () => {
    const tell = vi.fn();
    const { canvas } = await stepped(tell);
    untilLowered(canvas);
    seconds(10);
    expect(canvas.raise).not.toHaveBeenCalled();
    expect(tell).toHaveBeenLastCalledWith("63 fps · step 1");
  });

  it("draws a canvas made anew in the same frame, so that it is never shown empty", async () => {
    const { canvas } = await stepped();
    const last = (mock: { mock: { invocationCallOrder: number[] } }) => mock.mock.invocationCallOrder.at(-1)!;
    untilLowered(canvas);
    expect(last(canvas.draw)).toBeGreaterThan(last(canvas.lower));
    for (let i = 0; i < 200 && !canvas.raise.mock.calls.length; i++) run(1, 40);
    expect(last(canvas.draw)).toBeGreaterThan(last(canvas.raise));
  });

  it("tries nothing on a screen the device holds at about thirty, and says so", async () => {
    const tell = vi.fn();
    const { canvas } = await stepped(tell);
    for (let i = 0; i < 600; i++) run(1, [30.5, 36.6, 33.3][i % 3]);
    expect(canvas.lower).not.toHaveBeenCalled();
    expect(tell).toHaveBeenLastCalledWith("30 fps · step 0 · held screen");
  });

  it("does not wait for a full stretch of frames on a machine that hardly draws", async () => {
    const { canvas } = await stepped();
    // Four frames a second: two stretches of two seconds say enough.
    for (let i = 0; i < 18; i++) run(1, 250);
    expect(canvas.lower).toHaveBeenCalledTimes(1);
  });

  it("does not judge itself while the book moves", async () => {
    const { made: sky, canvas } = await stepped();
    seconds(1);
    sky.busy(true);
    for (let i = 0; i < 400; i++) run(1, 40);
    expect(canvas.lower).not.toHaveBeenCalled();
  });

  it("does not judge the frames in which a step fades in", async () => {
    const { canvas } = await stepped();
    canvas.fading.mockReturnValue(true);
    seconds(30, 40);
    expect(canvas.lower).not.toHaveBeenCalled();
  });

  it("takes back the step it is trying when the other sky is asked for", async () => {
    const tell = vi.fn();
    const { canvas } = await stepped(tell);
    untilLowered(canvas);
    await attribute("data-theme", "light");
    expect(canvas.raise).toHaveBeenCalledTimes(1);
    expect(tell).toHaveBeenLastCalledWith(expect.not.stringContaining("taken back"));
  });
});

/** A pointer's event on what it is over. */
function pointer(type: string, x: number, y: number, on: Element | string = "main", kind = "mouse") {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperties(event, { pointerType: { value: kind }, isPrimary: { value: true }, pointerId: { value: 1 } });
  (typeof on === "string" ? document.querySelector(on)! : on).dispatchEvent(event);
}
/** A pointer drawn across from x to x + 300 along y, a move to each frame. */
function sweep(on: Element | string = "main", y = 300) {
  for (let i = 0; i <= 10; i++) {
    pointer("pointermove", 100 + i * 30, y, on);
    run(1);
  }
}
const click = (x: number, y: number, on: Element | string = "main", kind = "mouse") => {
  pointer("pointerdown", x, y, on, kind);
  pointer("pointerup", x, y, on, kind);
  run(2);
};
const lit = (frame: Frame) => Math.max(...frame.hand.glow);
const bent = (frame: Frame) => Math.max(...[...Array(frame.hand.glow.length).keys()].map((i) => Math.abs(frame.hand.wake[i * 4 + 2])));

describe("the hand on the sky", () => {
  it("tells the canvas where the texts stand, so that no bright star burns through one", async () => {
    const box = [10, 20, 110, 60];
    const sky = page();
    vi.spyOn(document.querySelector("[data-keep-clear]")!, "getBoundingClientRect").mockReturnValue({ left: 10, top: 20, right: 110, bottom: 60, width: 100, height: 40 } as DOMRect);
    const spy = fake();
    made.push(createSky(sky, spy.make));
    await Promise.resolve();
    await Promise.resolve();
    seconds(1);
    expect(Array.from(spy.last().hush.subarray(0, 4))).toEqual(box);
    expect(Array.from(spy.last().hush.subarray(4, 8))).toEqual([0, 0, 0, 0]);
  });

  it("keeps no hush for a plate, which lets no star through", async () => {
    const sky = page();
    const plate = document.querySelector<HTMLElement>("[data-keep-clear]")!;
    plate.setAttribute("data-solid", "");
    vi.spyOn(plate, "getBoundingClientRect").mockReturnValue({ left: 10, top: 20, right: 110, bottom: 60, width: 100, height: 40 } as DOMRect);
    const spy = fake();
    made.push(createSky(sky, spy.make));
    await Promise.resolve();
    await Promise.resolve();
    seconds(1);
    expect(Array.from(spy.last().hush.subarray(0, 4))).toEqual([0, 0, 0, 0]);
  });

  it("stirs it where the pointer passes, and eases back when it leaves", async () => {
    const { last } = await kept();
    seconds(1);
    expect(lit(last())).toBe(0);
    sweep();
    expect(lit(last())).toBeGreaterThan(0.6);
    expect(bent(last())).toBeGreaterThan(8);
    expect(last().hand.reach).toBe(180);
    pointer("pointerout", 400, 300);
    seconds(1.2);
    expect(lit(last())).toBe(0);
  });

  it("is not stirred by a pen or a mouse hovering over a screen that has no hover", async () => {
    matching = {};
    const { last, canvas } = await kept();
    seconds(1);
    sweep("main", 300);
    expect(lit(last())).toBe(0);
    click(200, 150);
    expect(canvas.race).toHaveBeenCalledTimes(1);
  });

  it("sets a race off at a click, with a flash where it was, and does nothing else", async () => {
    const { last, canvas } = await kept();
    seconds(3);
    const page = document.body.innerHTML;
    const before = last();
    const events: Event[] = [];
    document.addEventListener("pointerup", (event) => events.push(event), { once: true });
    click(200, 150);
    expect(canvas.race).toHaveBeenCalledTimes(1);
    const [laps, x, y, time, surged] = canvas.race.mock.calls[0];
    expect([x, y]).toEqual([200, 150]);
    expect(laps).toBe(before.laps);
    expect(time).toBeCloseTo(before.time, 1);
    expect(surged).toBe(0);
    expect(Array.from(last().flash.subarray(0, 2))).toEqual([200, 150]);
    expect(last().flash[2]).toBeGreaterThan(0.5);
    seconds(1);
    expect(last().flash[2]).toBe(0);
    expect(events[0].defaultPrevented).toBe(false);
    expect(document.body.innerHTML).toBe(page);
    expect(last().dim).toBe(0);
  });

  it("is neither stirred nor raced through a control or the book", async () => {
    const { last, canvas } = await kept();
    seconds(1);
    for (const on of ["button", ".closed-book-cover"]) {
      sweep(on);
      click(200, 150, on);
      expect(lit(last()), on).toBe(0);
      expect(canvas.race, on).not.toHaveBeenCalled();
    }
  });

  it("is left alone under the open book, which has no element of its own to be over", async () => {
    const { last, canvas } = await kept();
    const book = document.querySelector("main")!.appendChild(document.createElement("div"));
    book.setAttribute("data-book", "");
    vi.spyOn(book, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 600, bottom: 600 } as DOMRect);
    seconds(1);
    sweep("main", 300);
    click(300, 300);
    expect(lit(last())).toBe(0);
    expect(canvas.race).not.toHaveBeenCalled();
    sweep("main", 700);
    expect(lit(last())).toBeGreaterThan(0.6);
  });

  it("is not stirred by a pointer that holds what it took up elsewhere", async () => {
    const { last, canvas } = await kept();
    seconds(1);
    pointer("pointerdown", 100, 100, "button");
    sweep();
    expect(lit(last())).toBe(0);
    pointer("pointerup", 400, 300);
    run(2);
    expect(canvas.race).not.toHaveBeenCalled();
    sweep();
    expect(lit(last())).toBeGreaterThan(0.6);
  });

  it("races nothing for a drag across it", async () => {
    const { canvas } = await kept();
    seconds(1);
    pointer("pointerdown", 100, 100);
    pointer("pointermove", 300, 100);
    pointer("pointerup", 300, 100);
    run(2);
    expect(canvas.race).not.toHaveBeenCalled();
  });

  it("is left alone while the visitor writes", async () => {
    const { last, canvas } = await kept();
    seconds(1);
    const field = document.body.appendChild(document.createElement("input"));
    field.focus();
    sweep();
    click(200, 150);
    expect(lit(last())).toBe(0);
    expect(canvas.race).not.toHaveBeenCalled();
  });

  it("is left alone while stars are being joined", async () => {
    const { made: sky, last, canvas } = await kept();
    seconds(1);
    sky.hold(true);
    sweep();
    click(200, 150);
    expect(lit(last())).toBe(0);
    expect(canvas.race).not.toHaveBeenCalled();
  });

  it("does not race at the click that closes something", async () => {
    const { canvas } = await kept();
    seconds(1);
    const dialog = document.body.appendChild(document.createElement("dialog"));
    dialog.setAttribute("open", "");
    click(200, 150);
    expect(canvas.race).not.toHaveBeenCalled();
  });

  it("answers more softly behind the open book", async () => {
    const { made: sky, last, canvas } = await kept();
    seconds(1);
    sky.hold(true);
    sky.dim(1);
    seconds(1);
    sweep();
    expect(lit(last())).toBeGreaterThan(0.3);
    expect(lit(last())).toBeLessThanOrEqual(0.5);
    expect(bent(last())).toBeLessThanOrEqual(8);
    click(200, 150);
    expect(canvas.race).toHaveBeenCalledTimes(1);
  });

  it.each(["reduced motion", "held still"])("only brightens with %s, and then stands again", async (how) => {
    if (how === "reduced motion") matching = { "reduced-motion": true, "hover: hover": true };
    const { last, canvas } = await kept();
    if (how === "held still") await attribute("data-sky-still", "");
    seconds(5);
    expect(frames).toHaveLength(0);
    const time = last().time;
    const draws = canvas.draw.mock.calls.length;
    sweep();
    click(200, 150);
    seconds(1.5);
    expect(canvas.draw.mock.calls.length).toBeGreaterThan(draws);
    expect(lit(last())).toBeGreaterThan(0.6);
    expect(bent(last())).toBe(0);
    expect(canvas.race).not.toHaveBeenCalled();
    expect(last().time).toBe(time);
    expect(frames).toHaveLength(0);
  });

  it("follows a finger drawn over it, closer, and races at a tap", async () => {
    matching = {};
    const { last, canvas } = await kept();
    seconds(1);
    touch("touchstart", 100, 300);
    for (let i = 1; i <= 10; i++) {
      touch("touchmove", 100 + i * 30, 300);
      run(1);
    }
    expect(lit(last())).toBeGreaterThan(0.6);
    expect(last().hand.reach).toBe(120);
    touch("touchend", 400, 300);
    seconds(1.2);
    expect(lit(last())).toBe(0);
    click(200, 150, "main", "touch");
    expect(canvas.race).toHaveBeenCalledTimes(1);
  });
});

describe("what the sky tells of its frames, for the staging readout", () => {
  it("is there as soon as the canvas runs, and has a rate once its frames are judged", async () => {
    const tell = vi.fn();
    await live(tell);
    expect(tell).toHaveBeenLastCalledWith("– fps · step 0");
    seconds(6, 20);
    expect(tell).toHaveBeenLastCalledWith("50 fps · step 0");
  });

  it("says that the processor draws, where there is no graphics chip", async () => {
    const tell = vi.fn();
    await live(tell, (spy) => spy.canvas.quality.mockReturnValue({ step: 0, software: true }));
    expect(tell).toHaveBeenLastCalledWith("– fps · software");
  });

  it("says that it stands still, and takes its line back once it is gone", async () => {
    const tell = vi.fn();
    const { made } = await live(tell);
    await attribute("data-sky-still", "");
    expect(tell).toHaveBeenLastCalledWith("still · step 0");
    await attribute("data-sky-still", null);
    expect(tell).toHaveBeenLastCalledWith("– fps · step 0");
    made.dispose();
    expect(tell).toHaveBeenLastCalledWith(null);
  });
});

describe("the sky by day", () => {
  /** A sky that has come to the day, at rest there. */
  const byDay = async () => {
    const all = await kept();
    await attribute("data-theme", "light");
    seconds(2.5, 100);
    return all;
  };
  const click = (x: number, y: number, type = "mouse") => {
    for (const kind of ["pointerdown", "pointerup"]) {
      const event = new MouseEvent(kind, { bubbles: true, clientX: x, clientY: y, button: 0 });
      Object.assign(event, { isPrimary: true, pointerType: type });
      document.body.dispatchEvent(event);
    }
  };

  it("rises over 2 s when the mode changes, and turns round from where it stands", async () => {
    const { last } = await kept();
    seconds(1);
    expect(last().day).toBe(0);
    await attribute("data-theme", "light");
    seconds(1);
    expect(last().day).toBeGreaterThan(0.45);
    expect(last().day).toBeLessThan(0.55);
    await attribute("data-theme", "dark");
    const turned = last().day;
    run(1);
    expect(last().day).toBeLessThanOrEqual(turned);
    expect(last().day).toBeGreaterThan(turned - 0.02);
    seconds(1.2);
    expect(last().day).toBe(0);
  });

  it("marks the plate while the sun moves, so that the styles can stand by it", async () => {
    const { sky } = await kept();
    await attribute("data-theme", "light");
    expect(sky.hasAttribute("data-sun")).toBe(true);
    seconds(1);
    // How far the sun is up stands on the stage, where the cover's light can read it too.
    const up = Number(sky.parentElement!.style.getPropertyValue("--sky-sun"));
    expect(up).toBeGreaterThan(0.45);
    expect(up).toBeLessThan(0.55);
    seconds(1.2);
    expect(sky.hasAttribute("data-sun")).toBe(false);
    await attribute("data-theme", "dark");
    expect(sky.hasAttribute("data-sun")).toBe(true);
    seconds(2.2);
    expect(sky.hasAttribute("data-sun")).toBe(false);
  });

  it("is up at once where the page opens by day", async () => {
    const sky = page();
    document.documentElement.setAttribute("data-theme", "light");
    const spy = fake();
    made.push(createSky(sky, spy.make));
    await Promise.resolve();
    await Promise.resolve();
    expect(spy.last().day).toBe(1);
    expect(sky.hasAttribute("data-sun")).toBe(false);
  });

  it("changes at once where the sky is to stand, and leaves the cross-fade to the styles", async () => {
    media({ "hover: hover": true, "reduced-motion": true });
    const { sky, last } = await kept();
    await attribute("data-theme", "light");
    expect(last().day).toBe(1);
    expect(sky.hasAttribute("data-sun")).toBe(false);
  });

  it("holds its waking until its clouds are made", async () => {
    const sky = page();
    document.documentElement.setAttribute("data-theme", "light");
    const spy = fake();
    spy.canvas.ready.mockReturnValue(false);
    made.push(createSky(sky, spy.make));
    await Promise.resolve();
    await Promise.resolve();
    seconds(1);
    expect(spy.last().woken).toBe(0);
    spy.canvas.ready.mockReturnValue(true);
    seconds(1);
    expect(spy.last().woken).toBeGreaterThan(0.3);
  });

  it("answers a click by setting the whirl running from there and tearing the cloud, and no race", async () => {
    const { canvas, last } = await byDay();
    click(300, 200);
    run(2);
    expect(canvas.race).not.toHaveBeenCalled();
    const { runs, gaps } = last().flow;
    expect([runs[0], runs[1], runs[3]]).toEqual([300, 200, 1]);
    expect(runs[2]).toBeGreaterThanOrEqual(0);
    expect([gaps[0], gaps[1], gaps[3]]).toEqual([300, 200, 240]);
    expect(gaps[2]).toBeGreaterThan(0);
    // A tap tears a shorter gap, and a second click only adds to the run.
    click(500, 300, "touch");
    run(2);
    expect(last().flow.gaps[7]).toBe(180);
    expect([last().flow.runs[4], last().flow.runs[5]]).toEqual([500, 300]);
    expect(last().flow.runs[2]).toBeGreaterThan(last().flow.runs[6]);
    expect(last().calm).toBe(false);
  });

  it("goes on drawing while the whirl runs and its gap closes, and then rests in a sky that stands", async () => {
    const { last } = await byDay();
    await attribute("data-sky-still", "");
    seconds(1);
    click(300, 200);
    seconds(1);
    // A sky that is to be calm only thins: the cloud is torn where the click was, and nothing runs.
    expect(last().calm).toBe(true);
    expect(last().flow.gaps[2]).toBeGreaterThan(0.5);
    expect(last().flow.runs[3]).toBe(0);
    seconds(6);
    expect(frames).toHaveLength(0);
    expect(last().flow.gaps[2]).toBe(0);
  });

  it("runs a third as far behind the open book", async () => {
    const { last, made: living } = await byDay();
    living.dim(1);
    seconds(3);
    click(300, 200);
    run(2);
    expect(last().flow.runs[3]).toBeCloseTo(1 / 3);
  });

  it("sends strangers through now and then, none by night", async () => {
    const { last } = await kept();
    seconds(60, 100);
    expect(last().flight.age).toBeLessThan(0);
    await attribute("data-theme", "light");
    let flights = 0;
    let before = -1;
    for (let at = 0; at < 3000; at++) {
      run(1, 100);
      const { age, seed } = last().flight;
      if (age >= 0 && seed !== before) {
        flights++;
        before = seed;
      }
    }
    // Five minutes: they are one of four moments that come one every 15 to 25 s.
    expect(flights).toBeGreaterThanOrEqual(3);
    expect(flights).toBeLessThanOrEqual(5);
  });

  it("keeps a bird for each filled page; new ones set out from the book as it closes", async () => {
    const { last, made: living } = await byDay();
    living.show(3);
    run(2);
    expect(last().flock.count).toBe(3);
    living.light(3, 5);
    run(2);
    expect(last().flock).toMatchObject({ count: 5, from: 3, gone: 0 });
    expect(last().flock.since).toBeGreaterThan(0);
    expect(last().time - last().flock.since).toBeLessThan(0.1);
  });

  it("lets them fly off as a new book is started", async () => {
    const { last, made: living } = await byDay();
    living.show(3);
    living.depart(0.5);
    run(2);
    expect(last().flock.gone).toBe(0.5);
    living.depart(0);
    living.show(0);
    run(2);
    expect(last().flock).toMatchObject({ count: 0, gone: 0 });
  });

  it("keeps a flight under way when the sky is held, and lets it go down with the sun", async () => {
    const { last } = await byDay();
    for (let at = 0; at < 900 && !(last().flight.age > 1); at++) run(1, 100);
    const { age, seed } = last().flight;
    await attribute("data-sky-still", "");
    seconds(2);
    expect(last().flight).toEqual({ age, seed });
    await attribute("data-sky-still", null);
    seconds(0.5);
    await attribute("data-theme", "dark");
    seconds(0.5);
    expect(last().day).toBeGreaterThan(0);
    expect(last().flight.seed).toBe(seed);
    expect(last().flight.age).toBeGreaterThan(age);
  });

  it("says how many birds there were as the count changes, so that none comes or goes at once", async () => {
    const { last, made: living } = await byDay();
    living.show(3);
    run(2);
    living.show(5);
    run(2);
    expect(last().flock).toMatchObject({ count: 5, was: 3 });
    expect(last().time - last().flock.changed).toBeLessThan(0.1);
    // Those that fly out of the book are not also faded.
    living.light(5, 7);
    run(2);
    expect(last().flock).toMatchObject({ count: 7, was: 7 });
    // Flown off with the old book, they are not brought back to be faded out.
    living.depart(1);
    living.show(0);
    run(2);
    expect(last().flock).toMatchObject({ count: 0, was: 0 });
    // In a sky that stands they are simply there.
    await attribute("data-sky-still", "");
    living.show(4);
    expect(last().flock).toMatchObject({ count: 4, was: 4 });
  });

  it("goes on drawing while something of the day comes up in a sky that stands", async () => {
    const { last, canvas } = await byDay();
    await attribute("data-sky-still", "");
    seconds(1);
    expect(frames).toHaveLength(0);
    canvas.fading.mockReturnValue(true);
    const before = canvas.draw.mock.calls.length;
    window.dispatchEvent(new Event("resize"));
    seconds(0.5);
    expect(canvas.draw.mock.calls.length).toBeGreaterThan(before + 5);
    expect(frames.length).toBeGreaterThan(0);
    canvas.fading.mockReturnValue(false);
    run(3);
    expect(frames).toHaveLength(0);
    expect(last().calm).toBe(true);
  });

  it("draws the birds that fly off with its own frames, none besides them", async () => {
    const { canvas, last, made: living } = await byDay();
    living.show(3);
    seconds(1);
    const before = canvas.draw.mock.calls.length;
    for (const share of [0.1, 0.2, 0.3]) living.depart(share);
    expect(canvas.draw.mock.calls.length).toBe(before);
    run(1);
    expect(last().flock.gone).toBe(0.3);
  });

  it("keeps the birds from what is written", async () => {
    const { last } = await byDay();
    const button = document.querySelector("[data-keep-clear]")!;
    button.getBoundingClientRect = () => ({ left: 10, top: 20, right: 110, bottom: 50 }) as DOMRect;
    seconds(1, 100);
    expect(last().keeps).toEqual([[10, 20, 110, 50]]);
  });
});

describe("the aura of the closed book", () => {
  const told = () => document.documentElement.style.getPropertyValue("--aura");

  it("is known before the canvas comes, which wells it out as the sky wakes", async () => {
    const sky = page();
    const spy = fake();
    const living = createSky(sky, spy.make);
    made.push(living);
    living.show(12);
    await Promise.resolve();
    await Promise.resolve();
    expect(spy.drawn[0].aura).toEqual({ strength: 0.8, breath: -1, lift: 0 });
    expect(spy.drawn[0].woken).toBe(0);
  });

  it("wells to another strength, never all at once", async () => {
    const { last, made: living } = await kept();
    seconds(3);
    living.show(4);
    run(20);
    expect(last().aura.strength).toBeGreaterThan(0);
    expect(last().aura.strength).toBeLessThan(0.2);
    seconds(2);
    expect(last().aura.strength).toBeCloseTo(0.45);
  });

  it("is at its strength at once in a sky that stands", async () => {
    const { last, made: living } = await kept();
    await attribute("data-sky-still", "");
    seconds(1);
    living.show(12);
    expect(last().aura).toEqual({ strength: 0.8, breath: -1, lift: 0 });
    living.light(12, 60);
    expect(last().aura).toEqual({ strength: 1, breath: -1, lift: 0 });
  });

  it("draws one deep breath when the book is closed on new pages", async () => {
    const { last, made: living } = await kept();
    living.show(4);
    seconds(3);
    living.light(4, 12);
    run(2);
    expect(last().aura.breath).toBeGreaterThanOrEqual(0);
    seconds(0.7);
    expect(last().aura.breath).toBeGreaterThan(0.6);
    expect(last().aura.strength).toBeLessThan(0.8);
    seconds(0.8);
    expect(last().aura).toEqual({ strength: 0.8, breath: -1, lift: 0 });
  });

  it("lifts off with the gold of a book that is left, and is gone", async () => {
    const { last, made: living } = await kept();
    living.show(12);
    seconds(3);
    living.depart(0, 0.5);
    run(2);
    expect(last().aura.lift).toBe(0.5);
    living.depart(0.4, 1.06);
    run(2);
    expect(last().aura.lift).toBe(1);
    living.show(0);
    run(2);
    expect(last().aura).toEqual({ strength: 0, breath: -1, lift: 0 });
  });

  it("is told to the styles, which stand in where no canvas draws it", async () => {
    const { sky, made: living } = await kept();
    living.show(12);
    expect(Number(told())).toBeCloseTo(0.8, 3);
    living.depart(0, 0.5);
    expect(sky.style.getPropertyValue("--aura-lift")).toBe("0.5");
    living.show(0);
    expect(told()).toBe("");
    expect(sky.style.getPropertyValue("--aura-lift")).toBe("");
    expect(sky.hasAttribute("data-aura-still")).toBe(false);
  });

  it("is left to the styles where the processor draws", async () => {
    const all = await live(undefined, (spy) => spy.canvas.quality.mockReturnValue({ step: 0, software: true }));
    made.push(all.made);
    expect(all.sky.hasAttribute("data-aura-still")).toBe(true);
    all.made.dispose();
    expect(all.sky.hasAttribute("data-aura-still")).toBe(false);
  });

  it.each([
    ["no canvas can be had", async () => null],
    [
      "the processor draws",
      async (host: HTMLElement, told: Parameters<MakeCanvas>[1]) => {
        const spy = fake();
        spy.canvas.quality.mockReturnValue({ step: 0, software: true });
        return spy.make(host, told);
      },
    ],
  ])("has its still streamers where %s, as strong as the book is full", async (_, make) => {
    const sky = page();
    sky.innerHTML += '<div class="sky-aura"></div>';
    const living = createSky(sky, make as MakeCanvas);
    made.push(living);
    living.show(4);
    const drawn = () => sky.querySelectorAll(".sky-aura ellipse").length;
    await vi.waitFor(() => expect(drawn()).toBeGreaterThan(0));
    const few = drawn();
    living.light(4, 60);
    expect(drawn()).toBeGreaterThan(few);
    living.show(0);
    expect(drawn()).toBe(0);
  });

  it("has no still streamers under the living one", async () => {
    const { sky, made: living } = await kept();
    sky.innerHTML += '<div class="sky-aura"></div>';
    living.show(60);
    await new Promise((done) => setTimeout(done, 20));
    expect(sky.querySelectorAll(".sky-aura ellipse")).toHaveLength(0);
  });
});

describe("a chart that changes size with no word from the window", () => {
  let wide = 1000;
  let changed: () => void = () => {};
  const unwatched = vi.fn();

  beforeEach(() => {
    wide = 1000;
    unwatched.mockClear();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(told: () => void) {
          changed = told;
        }
        observe() {}
        disconnect = unwatched;
      },
    );
    vi.spyOn(SVGElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ left: 0, top: 0, width: wide, height: wide * 0.6 }) as DOMRect,
    );
  });

  async function charted() {
    const sky = await live();
    run(2);
    sky.canvas.layout.mockClear();
    return sky;
  }

  it("lays the canvas again", async () => {
    const { canvas } = await charted();
    wide = 1100;
    changed();
    run(2);
    expect(canvas.layout).toHaveBeenCalledTimes(1);
  });

  it("leaves it be where the size is as it was, as after the window has told of it", async () => {
    const { canvas } = await charted();
    changed();
    run(2);
    expect(canvas.layout).not.toHaveBeenCalled();
    wide = 900;
    window.dispatchEvent(new Event("resize"));
    changed();
    run(2);
    expect(canvas.layout).toHaveBeenCalledTimes(1);
  });

  it("stops watching with the sky", async () => {
    const { made: sky } = await charted();
    sky.dispose();
    expect(unwatched).toHaveBeenCalled();
  });
});

describe("the moments of the day", () => {
  const byDay = async (ready?: (spy: ReturnType<typeof fake>) => void) => {
    const all = await live(undefined, (spy) => {
      document.documentElement.setAttribute("data-theme", "light");
      ready?.(spy);
    });
    made.push(all.made);
    return all;
  };
  /** Frames are far apart here: only the sky's time matters. */
  const sky = (to: number) => seconds(to, 50);
  const first = momentAt(0, false);
  const second = momentAt(1, false);
  const standing = (drawn: Frame[]) => drawn.filter((frame) => frame.moment.kind >= 0);

  it("come by themselves, one after another, at their own times", async () => {
    const { drawn, last } = await byDay();
    sky(first - 0.5);
    expect(standing(drawn)).toEqual([]);
    sky(1.5);
    expect(last().moment).toMatchObject({ kind: momentKind(0), k: 0, strength: 1 });
    expect(last().moment.age).toBeGreaterThan(0.5);
    expect(last().moment.age).toBeLessThan(1.5);
    sky(second - first);
    expect(last().moment).toMatchObject({ kind: momentKind(1), k: 1 });
  });

  it("send the strangers through when it is their turn, and at no other time", async () => {
    const turn = [...Array(8).keys()].find((k) => momentKind(k) === STRANGERS)!;
    const { drawn } = await byDay();
    sky(momentAt(turn, false) + 2);
    const flying = drawn.filter((frame) => frame.flight.age >= 0);
    expect(flying.length).toBeGreaterThan(0);
    expect(new Set(flying.map((frame) => frame.moment.k))).toEqual(new Set([turn]));
  });

  it("do not come by night", async () => {
    const all = await live();
    made.push(all.made);
    sky(second + 2);
    expect(standing(all.drawn)).toEqual([]);
    expect(all.drawn.filter((frame) => frame.flight.age >= 0)).toEqual([]);
  });

  it("do not come while stars are being joined, and one whose time passed is let go", async () => {
    const { made: held, drawn, last } = await byDay();
    held.hold(true);
    sky(first + 1);
    held.hold(false);
    sky(4);
    expect(standing(drawn)).toEqual([]);
    sky(second - first - 3);
    expect(last().moment.k).toBe(1);
  });

  it.each([
    ["the book opens", (s: { dim(share: number): void }, share: number) => s.dim(share)],
    ["stars are taken up", (s: { hold(held: boolean): void }) => s.hold(true)],
  ])("give way softly when %s, and none follows", async (_, turn) => {
    const { made: kind, drawn, last } = await byDay();
    sky(first + 4);
    expect(last().moment.strength).toBe(1);
    const from = drawn.length;
    for (let i = 1; i <= 30; i++) {
      turn(kind, i / 30);
      run(1);
    }
    seconds(second - first);
    const after = drawn.slice(from).map((frame) => (frame.moment.kind < 0 ? 0 : frame.moment.strength));
    const steps = after.map((strength, i) => (i ? after[i - 1] - strength : 1 - strength));
    expect(Math.max(...steps)).toBeLessThan(0.1);
    expect(last().moment.kind).toBe(-1);
  });

  it("give way softly as the sky is held still", async () => {
    const { drawn, last } = await byDay();
    sky(first + 4);
    const from = drawn.length;
    await attribute("data-sky-still", "");
    seconds(3);
    const after = drawn.slice(from).map((frame) => (frame.moment.kind < 0 ? 0 : frame.moment.strength));
    const steps = after.map((strength, i) => (i ? after[i - 1] - strength : 1 - strength));
    expect(Math.max(...steps)).toBeLessThan(0.1);
    expect(last().moment.kind).toBe(-1);
    // It rests, and nothing asks for more frames.
    expect(frames).toEqual([]);
  });

  it.each([
    ["with reduced motion", () => media({ "prefers-reduced-motion": true }), undefined],
    ["where the processor draws", () => {}, (spy: ReturnType<typeof fake>) => spy.canvas.quality.mockReturnValue({ step: 3, software: true })],
  ])("do not come %s", async (_, set, ready) => {
    set();
    const { drawn } = await byDay(ready);
    sky(momentAt(3, false) + 2);
    expect(standing(drawn)).toEqual([]);
    expect(drawn.filter((frame) => frame.flight.age >= 0)).toEqual([]);
  });

  it("are farther apart on a touch screen", async () => {
    media({});
    const { drawn, last } = await byDay();
    sky(momentAt(0, true) - 0.5);
    expect(standing(drawn)).toEqual([]);
    sky(1.5);
    expect(last().moment.k).toBe(0);
  });

  it("leave only the strangers behind the open book, about every half minute", async () => {
    const { made: open, drawn } = await byDay();
    sky(3);
    open.dim(1);
    // The sky goes at half its pace there.
    seconds(90, 50);
    expect(standing(drawn).filter((frame) => frame.moment.kind === HALO)).toEqual([]);
    expect(standing(drawn)).toEqual([]);
    const set = drawn.filter((frame, i) => i > 0 && frame.flight.seed !== drawn[i - 1].flight.seed);
    expect(set.length).toBeGreaterThanOrEqual(2);
    expect(set.length).toBeLessThanOrEqual(3);
  });
});
