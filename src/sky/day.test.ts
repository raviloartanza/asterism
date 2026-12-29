import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeDay, type Day, type Place } from "./day";
import { BIRDS, MOTES, SPREAD, TORN, WHIRL } from "./day-shaders";
import { FIELDS } from "./fields-pass";
import { groupOf, RAYS_LAST, RAYS_WAIT } from "./moments";
import { MOST_RAYS } from "./rays";
import { aStirred } from "./hand";
import { DAY } from "./quality";
import { aFlow, GAPS, type Flow } from "./run";
import type { Frame, Group } from "./sky";
import { eyeOf, RINGS, turnAt } from "./whirl";

/** What the day draws with, and what it is told, by the name of the uniform. */
const told: Record<string, number[]> = {};
let drawn: string[] = [];
/** How many of each were drawn at once, by the program. */
const many: Record<string, number> = {};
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
      if (name.startsWith("drawArrays"))
        return (...args: number[]) => {
          drawn.push(using);
          many[using] = args[3] ?? 1;
        };
      return () => ({});
    },
  },
) as unknown as WebGL2RenderingContext;

let now = 0;
const PLACE: Place = { view: { x: 720, y: 450, scale: 0.612, width: 1440, height: 900 }, ratio: 1, across: 1440, down: 900, level: 0 };
const SOFTWARE = DAY.length - 1;

/** A group of birds `age` s after it set out; below 0, none. */
const flying = (age: number, k = 0, kind: Group["kind"] = "list"): Group => ({ k, age, strength: 1, lasts: groupOf(k, false).lasts, kind });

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
    trailing: 0,
    drift: 0,
    wave: -1,
    calm: false,
    busy: false,
    covered: false,
    keeps: [],
    clear: [],
    hush: new Float32Array(16),
    hand: aStirred(),
    flow: aFlow(),
    rays: [aBurstNone(), aBurstNone()],
    birds: [flying(-1), flying(-1)],
    ...change,
  }) as unknown as Frame;

/** A burst's place in the frame: none there, or one whose cloud the painter has yet to find. */
function rayed(age: number, strength = 1, k = 0) {
  return { k, age, strength, wait: 0 };
}
function aBurstNone() {
  return rayed(-1, 0);
}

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
  it("fetches the painted rings and the far clouds, at half size on a phone", async () => {
    await aDay();
    await aDay(PLACE, true);
    expect(wanted).toEqual([
      { names: ["near", "mid", "far", "banks", "detail"], small: false },
      { names: ["near", "mid", "far", "banks", "detail"], small: true },
    ]);
    expect(asked).toEqual(["whirl", "spread", "birds", "motes", "fields"]);
  });

  it("is not made where its pictures cannot be had, so that the still picture stands", async () => {
    lacking = true;
    expect(await makeDay(gl, () => {}, false, 0)).toBeNull();
  });

  it("tells its programs only what they declare", async () => {
    const hole = flowWith((flow) => flow.gaps.set([200, 200, 1, 240]));
    const shown = { flow: hole, rays: [rayed(3), rayed(3, 1, 1)] as const, birds: [flying(3), flying(-1)] as const };
    for (const level of [0, SOFTWARE]) draw(await aDay({ ...PLACE, level }), aFrame(shown));
    const sources = { whirl: WHIRL, spread: SPREAD, torn: TORN, birds: BIRDS, motes: MOTES, fields: FIELDS };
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
    expect(asked).toEqual(["torn", "birds", "fields"]);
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

describe("behind the closed book", () => {
  // What cannot be seen is not painted: the book is 370 by 500 chart units about the pole.
  it("paints only the plain blue where the book covers it", async () => {
    const day = await aStandingDay();
    for (let i = 0; i < 2; i++) draw(day, aFrame({ covered: true }));
    const [left, top, right, bottom] = told["whirl.u_behind"];
    const half = 370 * PLACE.view.scale;
    const tall = 500 * PLACE.view.scale;
    // Well inside its edges, so that a book that tilts toward the pointer shows none of it.
    for (const [from, edge] of [[left, 720 - half], [top, 450 - tall]]) expect(from - edge).toBeGreaterThan(16);
    for (const [to, edge] of [[right, 720 + half], [bottom, 450 + tall]]) expect(edge - to).toBeGreaterThan(16);
    expect(right - left).toBeGreaterThan(half);
    expect(bottom - top).toBeGreaterThan(tall);
  });

  it("paints it all again at once when the book gives way, though the book is moving", async () => {
    const day = await aStandingDay();
    for (let i = 0; i < 2; i++) draw(day, aFrame({ covered: true }));
    expect(draw(day, aFrame({ busy: true }))).toContain("whirl");
    expect(told["whirl.u_behind"]).toEqual([0, 0, 0, 0]);
  });
});

describe("the far clouds and the haze", () => {
  /** The two ranks of far cloud: how far round, how far drawn in, and how thick at its thickest,
      least and most. */
  const sails = () => [0, 1].map((at) => told["whirl.u_sail"].slice(at * 4, at * 4 + 4));
  const share = (v: number) => ((v % 1) + 1) % 1;

  it("stand in two ranks, 35% to 55% at their thickest, the farther the paler", async () => {
    draw(await aStandingDay(), aFrame());
    const [[, , least, most], [, , farLeast, farMost]] = sails();
    for (const value of [least, most, farLeast, farMost]) {
      expect(value).toBeGreaterThanOrEqual(0.35 - 1e-6);
      expect(value).toBeLessThanOrEqual(0.55 + 1e-6);
    }
    expect(most).toBeGreaterThan(farMost);
  });

  it("turn once in 6 to 8 minutes, the farther the slower, and are drawn inward", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ mist: 100, stretch: 0.1 }));
    const before = sails();
    now += 100;
    draw(day, aFrame({ mist: 130, stretch: 0.1 }));
    const after = sails();
    const [near, far] = before.map(([turn], at) => 30 / share(after[at][0] - turn));
    expect(near).toBeGreaterThanOrEqual(360 - 1e-6);
    expect(far).toBeGreaterThan(near);
    expect(far).toBeLessThanOrEqual(480 + 1e-6);
    before.forEach(([, drawn], at) => {
      expect(share(after[at][1] - drawn)).toBeGreaterThan(0);
      expect(share(after[at][1] - drawn)).toBeLessThan(0.1);
    });
  });

  it("are carried less far than any cloud before them as the sky surges", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ mist: 10, stretch: 0.1 }));
    const [rings, ranks] = [RINGS.map((_, at) => told["whirl.u_ring"][at * 4]), sails()];
    now += 100;
    draw(day, aFrame({ mist: 10, surged: 1, stretch: 0.1 }));
    const least = Math.min(...rings.map((turn, at) => share(told["whirl.u_ring"][at * 4] - turn)));
    sails().forEach(([turn], at) => {
      expect(share(turn - ranks[at][0])).toBeGreaterThan(0);
      expect(share(turn - ranks[at][0])).toBeLessThan(least);
    });
  });

  it("swell up and thin out over 20 s or more", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ mist: 100, stretch: 0.1 }));
    const [before] = told["whirl.u_swell"];
    now += 100;
    draw(day, aFrame({ mist: 110, stretch: 0.1 }));
    // A whole swelling and thinning, so that each way takes half of it.
    expect(10 / share(told["whirl.u_swell"][0] - before)).toBeGreaterThanOrEqual(40 - 1e-6);
  });

  it("have a thin haze between them, up to a quarter, that turns as the night's does: none at first", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ drift: 0, woken: 0.5 }));
    expect(told["fields.u_thin"][0]).toBe(0);
    draw(day, aFrame({ drift: 60, woken: 0.5 }));
    const [strength, turned] = told["fields.u_thin"];
    expect(strength).toBeGreaterThan(0.15);
    expect(strength).toBeLessThanOrEqual(0.25);
    // Once in four minutes, as the night's haze (shaders.ts).
    expect(Math.abs(turned)).toBeCloseTo((2 * Math.PI * 60) / 240, 5);
  });

  it("is told where the texts stand, near which it is never deeper than black words can be read on", async () => {
    const day = await aDay();
    const hush = new Float32Array(16);
    hush.set([10, 20, 110, 50]);
    draw(day, aFrame({ hush }));
    expect(told["whirl.u_hush"]).toEqual(Array.from(hush));
  });
});

describe("the ground and its fields of blue", () => {
  it("is laid before the whirl, by the fields' own clock, and fainter behind the open book", async () => {
    const day = await aStandingDay();
    const laid = draw(day, aFrame({ drift: 20, dim: 0.5 }));
    expect(laid.indexOf("fields")).toBeGreaterThanOrEqual(0);
    expect(laid.indexOf("fields")).toBeLessThan(laid.indexOf("whirl"));
    expect(told["fields.u_day"]).toEqual([1]);
    expect(told["fields.u_ink"][1]).toBe(20);
    const faint = Math.max(...told["fields.u_paint"].filter((_, i) => i % 4 === 3));
    draw(day, aFrame({ drift: 20, dim: 0 }));
    expect(Math.max(...told["fields.u_paint"].filter((_, i) => i % 4 === 3))).toBeGreaterThan(faint);
  });

  it("begins as the first paint lays it, nothing drawn about, and is drawn about only with time", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ drift: 0, woken: 0.5 }));
    expect(told["fields.u_ink"][0]).toBe(0);
    // Nor any of the ink that lies over them as in water.
    expect(told["fields.u_marble"][0]).toBe(0);
    draw(day, aFrame({ drift: 60, woken: 0.5 }));
    expect(told["fields.u_ink"][0]).toBeGreaterThan(20);
    expect(told["fields.u_marble"][0]).toBeGreaterThan(0.6);
  });

  it("is laid under a torn place where the processor draws", async () => {
    const day = await aDay({ ...PLACE, level: SOFTWARE });
    const flow = flowWith((flow) => flow.gaps.set([200, 200, 1, 240]));
    const laid = draw(day, aFrame({ flow }));
    expect(laid.indexOf("fields")).toBeGreaterThanOrEqual(0);
    expect(laid.indexOf("fields")).toBeLessThan(laid.indexOf("torn"));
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
    const frame = aFrame({ birds: [flying(3), flying(-1)] });
    draw(day, frame);
    expect(told["birds.u_level"]?.[0] ?? 0).toBeLessThan(0.1);
    now += 1000;
    draw(day, frame);
    expect(told["birds.u_level"][0]).toBe(1);
    expect(day.fading()).toBe(false);
  });

});

describe("the rays from behind a cloud", () => {
  const rays = (age: number, strength = 1, k = 0) => [rayed(age, strength, k), aBurstNone()] as const;
  /** The whirl is drawn every other frame: two frames, and it has been. */
  const shown = (day: Day, frame: Frame) => (draw(day, frame), draw(day, frame));
  const burst = () => told["whirl.u_burst"];
  /** How strong each ray the whirl is told of. */
  const strengths = () => told["whirl.u_rays"].filter((_, i) => i % 4 === 3).filter((strength) => strength > 0);

  it("break out behind a great cloud of the near or the middle ring", async () => {
    const day = await aStandingDay();
    shown(day, aFrame({ rays: rays(3) }));
    const [x, y, , level] = burst();
    expect(level).toBe(1);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(1440);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(900);
    const [wide, tall, ring] = told["whirl.u_heap"];
    expect([0, 1]).toContain(ring);
    expect(Math.min(wide, tall)).toBeGreaterThanOrEqual(40);
    expect(strengths().length).toBeGreaterThanOrEqual(7);
    expect(Math.max(...strengths())).toBeLessThanOrEqual(0.4);
  });

  it("come and go with their time, and as strongly as they are let", async () => {
    const day = await aStandingDay();
    const level = (frame: Frame) => (shown(day, frame), burst()[3]);
    expect(level(aFrame())).toBe(0);
    expect(level(aFrame({ rays: rays(1) }))).toBeCloseTo(0.5);
    expect(level(aFrame({ rays: rays(5) }))).toBe(1);
    expect(level(aFrame({ rays: rays(5, 0.4) }))).toBeCloseTo(0.4);
    expect(level(aFrame({ rays: rays(RAYS_LAST + 1) }))).toBe(0);
    expect(level(aFrame())).toBe(0);
  });

  it("turn on with their cloud", async () => {
    const day = await aStandingDay();
    const angle = (frame: Frame) => (shown(day, frame), Math.atan2(burst()[1] - 450, burst()[0] - 720));
    const before = angle(aFrame({ rays: rays(2) }));
    const after = angle(aFrame({ rays: rays(5), mist: 3 }));
    const turned = after - before;
    expect(Math.atan2(Math.sin(turned), Math.cos(turned))).toBeGreaterThan(0.05);
    // And not to another cloud: a few seconds are a few degrees.
    expect(Math.atan2(Math.sin(turned), Math.cos(turned))).toBeLessThan(0.5);
  });

  it("break out another place each time", async () => {
    const day = await aStandingDay();
    const place = (k: number) => (shown(day, aFrame({ rays: rays(3, 1, k) })), [burst()[0], burst()[1]]);
    const [a, b] = [place(0), place(1)];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(200);
  });

  it("break a second out on the other side of the book while the first stands", async () => {
    const day = await aStandingDay();
    let found = 0;
    for (let k = 0; k < 6; k++) {
      const frame = aFrame({ rays: [rayed(3, 1, 2 * k), rayed(2, 1, 1000 + k)] });
      shown(day, frame);
      if (frame.rays[0].wait < 0 || frame.rays[1].wait < 0) continue;
      found++;
      // Each in full from a while after its cloud was found.
      for (const ray of frame.rays) ray.age = ray.wait + 5;
      shown(day, frame);
      const [x, , , level, other, , , second] = burst();
      expect(level).toBe(1);
      expect(second).toBe(1);
      expect((x - 720) * (other - 720)).toBeLessThan(0);
      expect(told["whirl.u_rays"].slice(4 * MOST_RAYS).some((value) => value > 0)).toBe(true);
    }
    expect(found).toBeGreaterThanOrEqual(5);
  });

  it("break out nowhere under what stands before the sky", async () => {
    const day = await aStandingDay();
    for (let k = 0; k < 4; k++) {
      const frame = aFrame({ rays: rays(3, 1, k), clear: [[0, 0, 1440, 450]] });
      shown(day, frame);
      if (frame.rays[0].wait < 0) continue;
      frame.rays[0].age = frame.rays[0].wait + 5;
      shown(day, frame);
      expect(burst()[1]).toBeGreaterThan(450);
    }
  });

  it("say how late the cloud for each was found", async () => {
    const day = await aStandingDay();
    const frame = aFrame({ rays: rays(1) });
    frame.rays[0].wait = 99;
    shown(day, frame);
    expect(frame.rays[0].wait).toBeGreaterThanOrEqual(0);
    expect(frame.rays[0].wait).toBeLessThanOrEqual(RAYS_WAIT);
  });

  it("light motes in them, and none without", async () => {
    const day = await aStandingDay();
    expect(draw(day, aFrame())).not.toContain("motes");
    expect(shown(day, aFrame({ rays: rays(3) }))).toContain("motes");
  });

  it("are not there without a graphics chip", async () => {
    const day = await aDay({ ...PLACE, level: SOFTWARE });
    expect(asked).not.toContain("motes");
    expect(shown(day, aFrame({ rays: rays(3) }))).not.toContain("motes");
  });
});

describe("the birds", () => {
  it("draws each group on its way, two together at most", async () => {
    const day = await aStandingDay();
    expect(draw(day, aFrame())).not.toContain("birds");
    draw(day, aFrame({ birds: [flying(4, 1), flying(-1)] }));
    expect(many.birds).toBe(groupOf(1, false).count);
    draw(day, aFrame({ birds: [flying(4, 1), flying(2, 2)] }));
    expect(many.birds).toBe(groupOf(1, false).count + groupOf(2, false).count);
  });

  it("are few behind the open book, and at half light", async () => {
    const day = await aStandingDay();
    const frame = (dim: number) => aFrame({ birds: [flying(4, 3, "few"), flying(-1)], dim });
    draw(day, frame(0));
    const whole = told["birds.u_level"][0];
    expect(many.birds).toBeLessThanOrEqual(3);
    draw(day, frame(1));
    expect(told["birds.u_level"][0]).toBeCloseTo(whole / 2);
  });

  it("are a whole flock out of the great wave", async () => {
    const day = await aStandingDay();
    draw(day, aFrame({ birds: [flying(1, 10_001, "burst"), flying(-1)] }));
    expect(many.birds).toBeGreaterThanOrEqual(12);
  });

  it("are hidden by the clouds where the card draws them, and not where the picture stands", async () => {
    const hides = async (level: number) => {
      const day = await aStandingDay({ ...PLACE, level });
      draw(day, aFrame({ birds: [flying(4), flying(-1)] }));
      return told["birds.u_hides"][0];
    };
    expect(await hides(0)).toBe(1);
    expect(await hides(SOFTWARE)).toBe(0);
  });
});
