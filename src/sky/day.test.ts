import { beforeEach, describe, expect, it, vi } from "vitest";
import { haloAt } from "./dawn-light";
import { makeDay, type Day, type Place } from "./day";
import { aFlock } from "./flock";
import { GUSTS } from "./gust";
import { aStirred } from "./hand";
import type { Frame } from "./sky";

/** What the day draws with, and what it is told, by the name of the uniform. */
const told: Record<string, number> = {};
let drawn: string[] = [];
let using = "";
/** The programs asked of the card. */
let asked: string[] = [];

vi.mock("./programs", () => ({
  programs: async (_gl: unknown, sources: Record<string, unknown>) =>
    Object.fromEntries(
      (asked = Object.keys(sources)).map((name) => [name, { program: name, at: new Proxy({}, { get: (_, uniform) => `${name}.${String(uniform)}` }) }]),
    ),
}));
vi.mock("./sprites", () => ({ drawBirds: () => null, drawSeeds: () => null }));

/** A graphics card that does nothing and remembers. */
const gl = new Proxy(
  {},
  {
    get(_, name: string) {
      if (name === "then") return undefined;
      if (/^[A-Z0-9_]+$/.test(name)) return 1;
      if (name === "useProgram") return (program: string) => void (using = program);
      if (name === "uniform1f") return (at: string, value: number) => void (told[at] = value);
      if (name.startsWith("drawArrays")) return () => void drawn.push(using);
      return () => ({});
    },
  },
) as unknown as WebGL2RenderingContext;

let now = 0;
const PLACE: Place = { view: { x: 720, y: 420, scale: 0.612, width: 1440, height: 900 }, ratio: 1, across: 1440, down: 900, level: 0 };
const LAST = 5;

const aFrame = (change: Partial<Frame> = {}) =>
  ({
    time: 0,
    mist: 0,
    surged: 0,
    woken: 1,
    day: 1,
    dim: 0,
    stretch: 0,
    wave: -1,
    calm: false,
    busy: false,
    keeps: [],
    hand: aStirred(),
    gusts: new Float32Array(GUSTS * 4).fill(-1),
    across: new Float32Array(GUSTS),
    ebb: new Float32Array(GUSTS).fill(1),
    flock: aFlock(),
    flight: { age: -1, seed: 0 },
    ...change,
  }) as unknown as Frame;

const shifts = new Float32Array(6);
function draw(day: Day, frame = aFrame()) {
  day.sky(frame, shifts);
  day.life(frame, shifts);
}
/** Draws until every job of the making is done; how many frames that took. */
function make(day: Day) {
  let frames = 0;
  while (!day.ready() && frames < 500) {
    draw(day);
    now += 16;
    frames++;
  }
  return frames;
}
async function aDay(place = PLACE) {
  const day = (await makeDay(gl, () => {}, true, place.level))!;
  day.layout(place);
  return day;
}
const peak = () => {
  let at = 0;
  while (haloAt(at) < 0.999) at += 0.1;
  return at;
};

beforeEach(() => {
  now = 1000;
  drawn = [];
  for (const uniform in told) delete told[uniform];
  vi.spyOn(performance, "now").mockImplementation(() => now);
});

describe("nothing of the day is there all at once", () => {
  it("brings the clouds up once they are made, also in a sky that stands", async () => {
    const day = await aDay();
    const calm = aFrame({ calm: true });
    make(day);
    draw(day, calm);
    expect(told["soft.u_form"]).toBeLessThan(0.1);
    expect(day.fading()).toBe(true);
    now += 350;
    draw(day, calm);
    expect(told["soft.u_form"]).toBeGreaterThan(0.3);
    expect(told["soft.u_form"]).toBeLessThan(0.7);
    now += 600;
    draw(day, calm);
    expect(told["soft.u_form"]).toBe(1);
    expect(day.fading()).toBe(false);
  });

  it("brings the birds and the seeds up as well", async () => {
    const day = await aDay({ ...PLACE, level: LAST });
    draw(day, aFrame({ calm: true }));
    expect(told["seeds.u_level"] ?? 0).toBeLessThan(0.1);
    expect(day.fading()).toBe(true);
    now += 1000;
    draw(day, aFrame({ calm: true }));
    expect(told["seeds.u_level"]).toBe(1);
    expect(day.fading()).toBe(false);
  });

  it("keeps the clouds it has while a turned window's are made, then thins them for those", async () => {
    const day = await aDay();
    make(day);
    now += 2000;
    draw(day);
    day.layout({ ...PLACE, view: { x: 450, y: 700, scale: 0.3, width: 900, height: 1440 }, across: 900, down: 1440 });
    const formed: number[] = [];
    // Frames are still asked for until the new ones are made and have come up.
    for (let at = 0; at < 800 && (!day.ready() || day.fading()); at++) {
      draw(day);
      formed.push(told["soft.u_form"]);
      now += 16;
    }
    expect(formed.slice(0, 8)).toEqual(Array(8).fill(1));
    expect(Math.min(...formed)).toBeLessThan(0.1);
    formed.forEach((form, at) => expect(Math.abs(form - (formed[at - 1] ?? 1))).toBeLessThan(0.1));
    draw(day);
    expect(told["soft.u_form"]).toBe(1);
  });

  it("lets the clouds thin out as the last step takes over", async () => {
    const day = await aDay();
    make(day);
    now += 2000;
    draw(day);
    day.layout({ ...PLACE, level: LAST });
    expect(day.fading()).toBe(true);
    const level = () => {
      drawn = [];
      draw(day);
      return drawn.includes("spread") ? told["spread.u_level"] : 0;
    };
    now += 100;
    const first = level();
    expect(first).toBeGreaterThan(0.8);
    now += 700;
    expect(level()).toBeLessThan(first);
    now += 1200;
    expect(level()).toBe(0);
    expect(day.fading()).toBe(false);
  });

  it("lets the halo go as the book opens, not at once", async () => {
    const day = await aDay();
    make(day);
    const halo = (dim: number) => {
      draw(day, aFrame({ time: peak(), dim }));
      return told["soft.u_halo"];
    };
    const whole = halo(0);
    expect(whole).toBeGreaterThan(0.9);
    expect(halo(0.05)).toBeGreaterThan(0.9 * whole);
    expect(halo(1)).toBe(0);
  });
});

describe("a sky that starts at the last step, as on a machine with no graphics chip", () => {
  it("compiles only what that step draws with", async () => {
    await aDay({ ...PLACE, level: LAST });
    expect(asked).toEqual(["birds", "seeds", "open"]);
  });

  it("flies its birds and blows its seeds with those alone", async () => {
    const day = await aDay({ ...PLACE, level: LAST });
    const flock = { ...aFlock(), count: 3, was: 3 };
    const gusts = new Float32Array(GUSTS * 4).fill(-1);
    gusts.set([200, 200, 0.5, 4.5]);
    for (let at = 0; at < 3; at++) {
      draw(day, aFrame({ time: peak(), flock, gusts, flight: { age: 2, seed: 1 } }));
      now += 500;
    }
    expect(drawn).toContain("birds");
    expect(drawn).toContain("seeds");
    expect(day.ready()).toBe(true);
  });

  it("compiles the whole of it where the sky stands higher", async () => {
    await aDay();
    expect(asked).toEqual(expect.arrayContaining(["noise", "puffs", "density", "light", "streaks", "soft", "spread"]));
    expect(asked).toHaveLength(10);
  });
});
