// @vitest-environment jsdom
/**
 * The day's sky through the movement of the book (DESIGN.md, Effects: The sky surges): the
 * controller and the day's canvas together, so that what is painted is told frame by frame.
 * Every frame of an opening and a closing is painted, from where the sky stood to where it
 * comes to rest; nothing is held and then jumps.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeDay, type Place } from "./day";
import { createSky, type SkyCanvas } from "./sky";
import { RINGS } from "./whirl";

/** What the day draws with, and what it is told, by the name of the uniform. */
const told: Record<string, number[]> = {};
let painted = 0;
let using = "";

vi.mock("./programs", () => ({
  programs: async (_gl: unknown, sources: Record<string, unknown>) =>
    Object.fromEntries(
      Object.keys(sources).map((name) => [name, { program: name, at: new Proxy({}, { get: (_, uniform) => `${name}.${String(uniform)}` }) }]),
    ),
}));
vi.mock("./pictures", () => ({ loadPictures: async (names: readonly string[]) => names.map(() => ({})) }));
vi.mock("./sprites", () => ({ drawBirds: () => null }));

const gl = new Proxy(
  {},
  {
    get(_, name: string) {
      if (name === "then") return undefined;
      if (/^[A-Z0-9_]+$/.test(name)) return 1;
      if (name === "useProgram") return (program: string) => void (using = program);
      if (/^uniform\d[fi]v$/.test(name)) return (at: string, value: ArrayLike<number>) => void (told[at] = Array.from(value));
      if (/^uniform\d[fi]$/.test(name)) return (at: string, ...value: number[]) => void (told[at] = value);
      if (name.startsWith("drawArrays")) return () => void (using === "whirl" && painted++);
      return () => ({});
    },
  },
) as unknown as WebGL2RenderingContext;

const PLACE: Place = { view: { x: 720, y: 450, scale: 0.612, width: 1440, height: 900 }, ratio: 1, across: 1440, down: 900, level: 0 };
const FRAME = 1000 / 60;
/** The book's movement, ms. */
const MOVES = 1400;

let frames: FrameRequestCallback[] = [];
let now = 0;
function step() {
  const due = frames;
  frames = [];
  now += FRAME;
  for (const frame of due) frame(now);
}

beforeEach(() => {
  frames = [];
  now = 1000;
  painted = 0;
  for (const uniform in told) delete told[uniform];
  document.documentElement.setAttribute("data-theme", "light");
  document.body.innerHTML = '<div class="sky"><div class="sky-depth"><svg></svg></div><div class="sky-quiet"></div></div>';
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("hover: hover"),
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(performance, "now").mockImplementation(() => now);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function theSky() {
  const day = (await makeDay(gl, () => {}, false, 0))!;
  day.layout(PLACE);
  const canvas: SkyCanvas = {
    element: document.createElement("canvas"),
    size: () => ({ width: 1440, height: 900 }),
    layout() {},
    draw: (frame) => {
      day.sky(frame);
      day.life(frame);
    },
    race() {},
    comet: () => 9,
    ready: () => true,
    fading: () => false,
    lower: () => false,
    raise() {},
    quality: () => ({ step: 0, software: false }),
    dispose() {},
  };
  const sky = createSky(document.querySelector<HTMLElement>(".sky")!, async () => canvas);
  await Promise.resolve();
  await Promise.resolve();
  for (let at = 0; at < 200; at++) step();
  return sky;
}

/** What of the drawn state says where the book's movement has brought the sky. */
const state = () => [told["whirl.u_dim"][0], told["whirl.u_stretch"][0], ...RINGS.map((_, at) => told["whirl.u_ring"][at * 4])];
const differ = (a: number[], b: number[]) => a.some((value, at) => Math.abs(value - b[at]) > 1e-6);

/** The movement from `from` to `to` behind the book, told as the books' movement does it: the
    state painted at each frame, and the frames of it that painted nothing new. */
function moved(sky: ReturnType<typeof createSky>, from: number, to: number) {
  sky.busy(true);
  const states: number[][] = [];
  let held = 0;
  const count = Math.round(MOVES / FRAME);
  for (let at = 1; at <= count; at++) {
    sky.dim(from + ((to - from) * at) / count);
    const before = painted;
    step();
    if (painted === before) held++;
    states.push(state());
  }
  sky.busy(false);
  return { states, held };
}

describe("the day's sky through an opening and a closing without a wave", () => {
  it.each([
    ["opening", 0, 1],
    ["closing", 1, 0],
  ])("is painted in every frame of the %s, each a step on from the last, to where it rests", async (_, from, to) => {
    const sky = await theSky();
    if (from) {
      sky.dim(from);
      for (let at = 0; at < 100; at++) step();
    }
    const before = state();
    const { states, held } = moved(sky, from, to);
    expect(held).toBe(0);
    // It starts where it stood: no jump as the movement begins.
    expect(Math.abs(states[0][0] - before[0])).toBeLessThan(0.05);
    states.slice(1).forEach((one, at) => expect(differ(one, states[at])).toBe(true));
    const last = states[states.length - 1];
    expect(last[0]).toBeCloseTo(to, 3);
    // And it comes to rest there: what is painted after is where the movement left it.
    for (let at = 0; at < 30; at++) step();
    const rest = state();
    expect(rest[0]).toBeCloseTo(to, 5);
    expect(rest[1]).toBe(0);
    last.slice(2).forEach((turn, at) => expect(Math.abs(rest[2 + at] - turn)).toBeLessThan(0.01));
    sky.dispose();
  });

  it.each([
    ["opening", 0, 1],
    ["closing", 1, 0],
  ])("comes to rest from where it stood when the %s is cut short, without a jump", async (_, from, to) => {
    const sky = await theSky();
    if (from) {
      sky.dim(from);
      for (let at = 0; at < 100; at++) step();
    }
    // Cut short a third of the way: the books' movement says at once where it ends.
    sky.busy(true);
    for (let at = 1; at <= 18; at++) {
      sky.dim(from + ((to - from) * at) / 54);
      step();
    }
    let last = state();
    sky.dim(to);
    sky.busy(false);
    let held = 0;
    for (let at = 0; at < 100 && Math.abs(last[0] - to) > 1e-4; at++) {
      const before = painted;
      step();
      if (painted === before) held++;
      expect(Math.abs(state()[0] - last[0])).toBeLessThan(0.1);
      last = state();
    }
    expect(held).toBe(0);
    expect(last[0]).toBeCloseTo(to, 3);
    sky.dispose();
  });
});
