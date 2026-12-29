import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeDay, type Day, type Place } from "./day";
import { BIRDS, DROPS, SPREAD, TORN, WHIRL } from "./day-shaders";
import { HALO, SHAFTS, SHOWER } from "./moments";
import { aStirred } from "./hand";
import { DAY } from "./quality";
import { aFlow, GAPS, type Flow } from "./run";
import type { Frame } from "./sky";
import { eyeOf, RINGS, turnAt } from "./whirl";

/** What the day draws with, and what it is told, by the name of the uniform. */
const told: Record<string, number[]> = {};
let drawn: string[] = [];
let using = "";
let asked: string[] = [];
let wanted: { names: readonly string[]; small: boolean }[] = [];
let lacking = false;

vi.mock("./programs", () => ({
  programs: async (_gl: unknown, sources: Record<string, unknown>) =>
    Object.fromEntries(
      (asked = Object.keys(sources)).map((name) => [name, { program: name, at: new Proxy({}, { get: (_, uniform) => `${name}.${String(uniform)}` }) }]),
    ),
}));
vi.mock("./pictures", () => ({
  loadPictures: async (names: readonly string[], small: boolean) => {
    wanted.push({ names, small });
    return lacking ? null : names.map(() => ({}));
  },
}));
vi.mock("./sprites", () => ({ drawBirds: () => null }));

/** A graphics card that does nothing and remembers. */
const gl = new Proxy(
  {},
  {
    get(_, name: string) {
      if (name === "then") return undefined;
      if (/^[A-Z0-9_]+$/.test(name)) return 1;
      if (name === "useProgram") return (program: string) => void (using = program);
      if (/^uniform\d[fi]v$/.test(name)) return (at: string, value: ArrayLike<number>) => void (told[at] = Array.from(value));
      if (/^uniform\d[fi]$/.test(name)) return (at: string, ...value: number[]) => void (told[at] = value);
      if (name.startsWith("drawArrays")) return () => void drawn.push(using);
      return () => ({});
    },
  },
) as unknown as WebGL2RenderingContext;

let now = 0;
const PLACE: Place = { view: { x: 720, y: 450, scale: 0.612, width: 1440, height: 900 }, ratio: 1, across: 1440, down: 900, level: 0 };
const SOFTWARE = DAY.length - 1;

const aFrame = (change: Partial<Frame> = {}) =>
  ({
    time: 0,
    mist: 0,
    x: 0,
    y: 0,
    surged: 0,
    woken: 1,
    day: 1,
    dim: 0,
    stretch: 0,
    wave: -1,
    calm: false,
    busy: false,
    keeps: [],
    hush: new Float32Array(16),
    hand: aStirred(),
    flow: aFlow(),
    flight: { age: -1, seed: 0 },
    moment: { kind: -1, k: 0, age: 0, strength: 0 },
    ...change,
  }) as unknown as Frame;

function draw(day: Day, frame = aFrame()) {
  drawn = [];
  day.sky(frame);
  day.life(frame);
  now += 16;
  return drawn;
}
async function aDay(place = PLACE, small = false) {
  const day = (await makeDay(gl, () => {}, small, place.level))!;
  day.layout(place);
  return day;
}
/** Drawn long enough that all has come up. */
async function aStandingDay(place = PLACE) {
  const day = await aDay(place);
  draw(day);
  now += 2000;
  draw(day);
  return day;
}
const flowWith = (change: (flow: Flow) => void) => {
  const flow = aFlow();
  change(flow);
  return flow;
};

beforeEach(() => {
  now = 1000;
  wanted = [];
  lacking = false;
  for (const uniform in told) delete told[uniform];
  vi.spyOn(performance, "now").mockImplementation(() => now);
});

describe("what the day is made of", () => {
  it("fetches the painted rings and the cirrus, at half size on a phone", async () => {
    await aDay();
    await aDay(PLACE, true);
    expect(wanted).toEqual([
      { names: ["near", "mid", "far", "cirrus", "detail"], small: false },
      { names: ["near", "mid", "far", "cirrus", "detail"], small: true },
    ]);
    expect(asked).toEqual(["whirl", "spread", "birds", "drops"]);
  });

  it("is not made where its pictures cannot be had, so that the still picture stands", async () => {
    lacking = true;
    expect(await makeDay(gl, () => {}, false, 0)).toBeNull();
  });

  it("tells its programs only what they declare", async () => {
    const hole = flowWith((flow) => flow.gaps.set([200, 200, 1, 240]));
    const moment = { kind: SHOWER, k: 1, age: 3, strength: 1 };
    for (const level of [0, SOFTWARE]) draw(await aDay({ ...PLACE, level }), aFrame({ flow: hole, moment }));
    const sources = { whirl: WHIRL, spread: SPREAD, torn: TORN, birds: BIRDS, drops: DROPS };
    const declared = ({ vertex, fragment }: { vertex: string; fragment: string }) =>
      new Set((vertex + fragment).match(/uniform [^;]*;/g)?.flatMap((line) => line.match(/u_\w+/g) ?? []));
    const unknown = Object.keys(told).filter((key) => {
      const [program, uniform] = key.split(".") as [keyof typeof sources, string];
      return !declared(sources[program]).has(uniform);
    });
    expect(unknown).toEqual([]);
  });

  it("draws only birds and torn places where there is no graphics chip", async () => {
    const day = await aDay({ ...PLACE, level: SOFTWARE });
    expect(asked).toEqual(["torn", "birds"]);
    expect(wanted).toEqual([{ names: ["detail"], small: false }]);
    expect(draw(day)).not.toContain("torn");
    const flow = flowWith((flow) => flow.gaps.set([200, 200, 1, 240]));
    expect(draw(day, aFrame({ flow }))).toContain("torn");
  });
});

describe("the whirl turns", () => {
  const turns = () => RINGS.map((_, at) => told["whirl.u_ring"][at * 4]);
  const forward = (from: number[], to: number[]) => to.map((v, at) => (((v - from[at]) % 1) + 1) % 1);

  it("clockwise, each ring at its own pace, the nearest the book quickest", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ mist: 10, stretch: 0.1 }));
    const before = turns();
    now += 100;
    draw(day, aFrame({ mist: 19, stretch: 0.1 }));
    forward(before, turns()).forEach((turned, at) => expect(turned).toBeCloseTo(9 / RINGS[at].turn, 5));
  });

  it("leaps ahead with a surge of the sky", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ mist: 10, stretch: 0.1 }));
    const before = turns();
    draw(day, aFrame({ mist: 10, surged: 1, stretch: 0.5 }));
    forward(before, turns()).forEach((turned, at) => expect(turned).toBeCloseTo(RINGS[at].leap / (2 * Math.PI), 5));
  });

  it("is seen aside by depth as the pointer crosses, the nearest farthest, and not behind the open book", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ x: 0.5, stretch: 0.1 }));
    expect(RINGS.map((_, at) => told["whirl.u_ring"][at * 4 + 2])).toEqual([-14, -8.5, -4.5, -2]);
    draw(day, aFrame({ x: 0.5, dim: 1 }));
    expect(RINGS.map((_, at) => Math.abs(told["whirl.u_ring"][at * 4 + 2]))).toEqual([0, 0, 0, 0]);
  });

  it("is drawn anew every other frame while nothing but the turning happens", async () => {
    const day = await aStandingDay();
    const painted = Array.from({ length: 8 }, () => draw(day).includes("whirl"));
    expect(painted.filter(Boolean)).toHaveLength(4);
    // And laid over the canvas in every one.
    expect(draw(day)).toContain("spread");
  });

  it.each([
    ["a run", { flow: flowWith((flow) => flow.runs.set([10, 10, 1, 1])) }],
    ["an open gap", { flow: flowWith((flow) => flow.gaps.set([10, 10, 0.5, 240])) }],
    ["the hand", { hand: { ...aStirred(), glow: new Float32Array(12).fill(1) } }],
    ["the wave of gold", { wave: 0.5 }],
    ["the sun on its way", { day: 0.5 }],
    ["the sky waking", { woken: 0.5 }],
    ["the sky surging", { stretch: 0.5 }],
  ] as [string, Partial<Frame>][])("is drawn in every frame with %s", async (_, change) => {
    const day = await aStandingDay();
    const painted = Array.from({ length: 6 }, () => draw(day, aFrame(change)).includes("whirl"));
    expect(painted.filter(Boolean)).toHaveLength(6);
  });

  it("goes on being drawn while the wave of gold is out, though the book is moving", async () => {
    const day = await aStandingDay();
    const busy = (change: Partial<Frame>) => Array.from({ length: 6 }, () => draw(day, aFrame({ busy: true, ...change })).includes("whirl"));
    draw(day, aFrame({ busy: true }));
    expect(busy({ wave: 0.5 }).filter(Boolean)).toHaveLength(6);
    expect(busy({ wave: -1 }).filter(Boolean)).toHaveLength(0);
  });
});

describe("the blue behind the clouds", () => {
  /** The bands of the blue: where each lies, how wide, how far round it is, and how light. */
  const bands = () =>
    Array.from({ length: told["whirl.u_bands"].length / 4 }, (_, at) => told["whirl.u_bands"].slice(at * 4, at * 4 + 4)).filter(
      ([, width]) => width > 0,
    );
  const painted = async (mist: number, place = PLACE, small = false) => {
    const day = await aDay(place, small);
    draw(day, aFrame({ mist }));
    return bands();
  };

  it("has five to seven bands from the eye to the edge, no two of one width, lighter and darker by turns", async () => {
    const laid = await painted(0);
    expect(laid).toHaveLength(7);
    const far = Math.log(Math.hypot(720, 450) / eyeOf(PLACE.view.scale, 1440, 900));
    expect(Math.min(...laid.map(([v, width]) => v - width))).toBeLessThan(0.1);
    expect(Math.max(...laid.map(([v, width]) => v + width))).toBeGreaterThan(far - 0.05);
    expect(new Set(laid.map(([, width]) => width.toFixed(3))).size).toBe(7);
    laid.slice(1).forEach(([, , , light], at) => expect(Math.sign(light)).toBe(-Math.sign(laid[at][3])));
  });

  it("has five on a phone", async () => {
    expect(await painted(0, PLACE, true)).toHaveLength(5);
  });

  it("turns each band once in 3 to 6 minutes, each at a pace of its own", async () => {
    const [before, after] = [await painted(100), await painted(130)];
    const turns = before.map(([, , turn], at) => 30 / ((((after[at][2] - turn) % 1) + 1) % 1));
    for (const seconds of turns) {
      expect(seconds).toBeGreaterThanOrEqual(180 - 1e-6);
      expect(seconds).toBeLessThanOrEqual(360 + 1e-6);
    }
    expect(new Set(turns.map((seconds) => Math.round(seconds))).size).toBe(turns.length);
  });

  it("turns the cirrus about once in five minutes, drawn inward as the clouds are", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ mist: 100, stretch: 0.1 }));
    const [turn, drawn] = told["whirl.u_feather"];
    draw(day, aFrame({ mist: 130, stretch: 0.1 }));
    const [later, deeper] = told["whirl.u_feather"];
    expect(30 / ((((later - turn) % 1) + 1) % 1)).toBeCloseTo(300, 0);
    expect((((deeper - drawn) % 1) + 1) % 1).toBeGreaterThan(0);
  });

  it("is told where the texts stand, near which it is never deeper than black words can be read on", async () => {
    const day = await aDay();
    const hush = new Float32Array(16);
    hush.set([10, 20, 110, 50]);
    draw(day, aFrame({ hush }));
    expect(told["whirl.u_hush"]).toEqual(Array.from(hush));
  });
});

describe("a gap", () => {
  const where = () => told["whirl.u_gap"].slice(0, 4);
  const torn = (age: number) =>
    flowWith((flow) => {
      flow.gaps.set([1120, 450, 1, 240]);
      flow.rode.set([age, 0]);
    });

  it("rides on with the stream, clockwise, at the pace of the whirl where it is", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ flow: torn(2) }));
    const [x, y, open] = where();
    const angle = Math.atan2(y - 450, x - 720);
    const v = Math.log(400 / eyeOf(PLACE.view.scale, 1440, 900));
    expect(angle).toBeCloseTo((2 * Math.PI * 2) / turnAt(v), 3);
    expect(open).toBe(1);
    expect(told["whirl.u_gap"]).toHaveLength(GAPS * 4);
  });

  it("only thins and brightens the cloud in a sky that is to be calm", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ flow: flowWith((flow) => flow.gaps.set([200, 200, 1, 240])) }));
    expect(told["whirl.u_calm"]).toEqual([0]);
    draw(day, aFrame({ calm: true, flow: flowWith((flow) => flow.gaps.set([200, 200, 1, 240])) }));
    expect(told["whirl.u_calm"]).toEqual([1]);
  });

  it("stands where it was torn in a sky that is to be calm", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ flow: torn(2), calm: true }));
    expect(where().slice(0, 2)).toEqual([1120, 450]);
  });

  it("is half as strong behind the open book", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ flow: torn(0), dim: 1 }));
    expect(where()[2]).toBeCloseTo(0.5);
  });
});

describe("nothing of the day is there all at once", () => {
  it("brings the clouds up over a moment in a sky that is awake already", async () => {
    const day = await aDay();
    draw(day);
    expect(told["spread.u_level"][0]).toBeLessThan(0.1);
    expect(day.fading()).toBe(true);
    now += 350;
    draw(day);
    expect(told["spread.u_level"][0]).toBeGreaterThan(0.3);
    expect(told["spread.u_level"][0]).toBeLessThan(0.7);
    now += 600;
    draw(day);
    expect(told["spread.u_level"][0]).toBe(1);
    expect(day.fading()).toBe(false);
  });

  it("leaves a waking sky's clouds to rise from the eye, without a fade over them", async () => {
    const day = await aDay();
    draw(day, aFrame({ woken: 0.1 }));
    expect(told["spread.u_level"][0]).toBe(1);
  });

  it("brings the birds up as well", async () => {
    const day = await aDay({ ...PLACE, level: SOFTWARE });
    const frame = aFrame({ flight: { age: 3, seed: 1 } });
    draw(day, frame);
    expect(told["birds.u_level"]?.[0] ?? 0).toBeLessThan(0.1);
    now += 1000;
    draw(day, frame);
    expect(told["birds.u_level"][0]).toBe(1);
    expect(day.fading()).toBe(false);
  });

  it("lets the halo go as the book opens, not at once", async () => {
    const day = await aStandingDay();
    const halo = (dim: number) => {
      draw(day, aFrame({ dim, stretch: 0.1, moment: { kind: HALO, k: 0, age: 5, strength: 1 } }));
      return told["whirl.u_halo"][0];
    };
    const whole = halo(0);
    expect(whole).toBeGreaterThan(0.9);
    expect(halo(0.05)).toBeGreaterThan(0.9 * whole);
    expect(halo(1)).toBe(0);
  });
});

describe("a moment of the day", () => {
  const moment = (kind: number, age: number, strength = 1) => aFrame({ moment: { kind, k: 2, age, strength } });
  /** The whirl is drawn every other frame: two frames, and it has been. */
  const shown = (day: Day, frame: Frame) => (draw(day, frame), draw(day, frame));
  /** How strong each shaft the whirl is told of. */
  const shafts = () => told["whirl.u_shaft"].filter((_, i) => i % 4 === 2).filter((strength) => strength > 0);

  it("raises the halo as it comes and goes, as strongly as it is let", async () => {
    const day = await aStandingDay();
    const halo = (frame: Frame) => (shown(day, frame), told["whirl.u_halo"][0]);
    expect(halo(aFrame())).toBe(0);
    expect(halo(moment(HALO, 1.5))).toBeCloseTo(0.5);
    expect(halo(moment(HALO, 5))).toBeCloseTo(1);
    expect(halo(moment(HALO, 5, 0.4))).toBeCloseTo(0.4);
    expect(halo(moment(SHOWER, 3))).toBe(0);
  });

  it("opens the wall for the shafts, which sweep on, and closes it again", async () => {
    const day = await aStandingDay();
    shown(day, moment(SHAFTS, 0));
    expect(shafts()).toEqual([]);
    shown(day, moment(SHAFTS, 5));
    expect(shafts().length).toBeGreaterThanOrEqual(3);
    const [angle] = told["whirl.u_shaft"];
    shown(day, moment(SHAFTS, 6));
    expect(told["whirl.u_shaft"][0]).toBeGreaterThan(angle);
    shown(day, moment(SHAFTS, 10));
    expect(shafts()).toEqual([]);
    shown(day, aFrame());
    expect(shafts()).toEqual([]);
  });

  it("draws drops for a shower and motes for the shafts, and nothing of either otherwise", async () => {
    const day = await aStandingDay();
    expect(draw(day, aFrame())).not.toContain("drops");
    expect(draw(day, moment(HALO, 5))).not.toContain("drops");
    expect(draw(day, moment(SHOWER, 3))).toContain("drops");
    expect(shown(day, moment(SHAFTS, 5))).toContain("drops");
  });

  it("has no weather where there is no graphics chip", async () => {
    const day = await aDay({ ...PLACE, level: SOFTWARE });
    expect(asked).not.toContain("drops");
    expect(draw(day, moment(SHOWER, 3))).not.toContain("drops");
  });
});
