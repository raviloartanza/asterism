import { describe, expect, it } from "vitest";
import type { View } from "./flock";
import type { Box } from "./time";
import { DROP, MOST_DROPS, MOST_SHAFTS, layShafts, placeMotes, placeShower, SHAFT_TURNS, sweepShafts } from "./weather";

const LAPTOP: View = { x: 720, y: 450, width: 1440, height: 900, scale: 0.63 };
const PHONE: View = { x: 195, y: 390, width: 390, height: 844, scale: 0.46 };
const EYE = 403;
const eyeOn = (view: View) => (view === PHONE ? 245 : EYE);
/** "Join the stars to open it.", and the name. */
const TEXTS: Box[] = [
  [570, 780, 870, 815],
  [20, 24, 128, 48],
];

const shafts = (k: number, age: number, level = 1, view = LAPTOP, keeps: readonly Box[] = [], small = false) => {
  const laid = new Float32Array(MOST_SHAFTS * 4);
  const count = layShafts(laid, k, view, keeps, small);
  const into = new Float32Array(MOST_SHAFTS * 4);
  sweepShafts(into, laid, count, age, level);
  return [...Array(count).keys()].map((i) => ({
    angle: into[i * 4],
    half: into[i * 4 + 1],
    strength: into[i * 4 + 2],
  }));
};

type Bit = { x: number; y: number; tx: number; ty: number; width: number; alpha: number; tint: number; glint: number; length: number };
const read = (data: Float32Array, count: number): Bit[] =>
  [...Array(count).keys()].map((i) => {
    const [x, y, tx, ty, width, alpha, tint, glint] = data.subarray(i * DROP, i * DROP + DROP);
    return { x, y, tx, ty, width, alpha, tint, glint, length: Math.hypot(tx, ty) };
  });
const shower = (age: number, k = 1, view = LAPTOP, keeps: readonly Box[] = [], small = false) => {
  const data = new Float32Array(MOST_DROPS * DROP);
  return read(data, placeShower(data, k, age, 1, view, eyeOn(view), keeps, small));
};
const seen = (bits: Bit[]) => bits.filter((bit) => bit.alpha > 0.02);
const falling = (bits: Bit[]) => seen(bits).filter((bit) => bit.length > 0);

const turns = (from: number, to: number) => ((to - from + 1.5) % 1) - 0.5;

describe("the shafts of sun", () => {
  const MANY = [...Array(60).keys()];

  it("are 3 to 5, no two of one width, 2 or 3 on a phone", () => {
    for (const k of MANY) {
      const all = shafts(k, 5);
      expect(all.length).toBeGreaterThanOrEqual(3);
      expect(all.length).toBeLessThanOrEqual(5);
      const widths = all.map((shaft) => shaft.half).sort((a, b) => a - b);
      widths.forEach((width, i) => i && expect(width - widths[i - 1]).toBeGreaterThan(0.002));
      // Broad: several degrees each, and never a quarter of the sky.
      expect(widths[0]).toBeGreaterThan(2 / 360);
      expect(widths[widths.length - 1]).toBeLessThan(14 / 360);
      expect(shafts(k, 5, 1, PHONE, [], true).length).toBeGreaterThanOrEqual(2);
      expect(shafts(k, 5, 1, PHONE, [], true).length).toBeLessThanOrEqual(3);
    }
    expect(new Set(MANY.map((k) => shafts(k, 5).length)).size).toBe(3);
  });

  it("fall at another place each time, all round the eye", () => {
    const places = MANY.map((k) => shafts(k, 0, 1, LAPTOP, TEXTS)[0].angle);
    for (let k = 1; k < places.length; k++) expect(Math.abs(turns(places[k - 1], places[k]))).toBeGreaterThan(0.01);
    // With nothing in their way, every quarter of the sky has its turn.
    const open = MANY.map((k) => shafts(k, 0)[0].angle);
    for (let quarter = 0; quarter < 4; quarter++)
      expect(open.filter((at) => Math.floor((((at % 1) + 1) % 1) * 4) === quarter).length).toBeGreaterThan(5);
  });

  it("fall where they are seen past the closed book, narrow as a phone is", () => {
    for (const k of MANY) {
      for (const shaft of shafts(k, 0, 1, PHONE, [], true)) {
        const [c, s] = [Math.cos(shaft.angle * 2 * Math.PI), Math.sin(shaft.angle * 2 * Math.PI)];
        const out = Math.min((c > 0 ? PHONE.width - PHONE.x : PHONE.x) / Math.abs(c), (s > 0 ? PHONE.height - PHONE.y : PHONE.y) / Math.abs(s));
        const book = Math.min((370 * PHONE.scale) / Math.abs(c), (500 * PHONE.scale) / Math.abs(s));
        expect(out - book).toBeGreaterThan(50);
      }
    }
  });

  it("sweep slowly on with the turning", () => {
    const [from] = shafts(3, 0);
    const [to] = shafts(3, 10);
    expect(turns(from.angle, to.angle)).toBeCloseTo(10 / SHAFT_TURNS, 5);
  });

  it("never fall over a text", () => {
    for (const k of MANY) {
      for (const age of [0, 5, 10]) {
        for (const shaft of shafts(k, age, 1, LAPTOP, TEXTS)) {
          for (const [left, top, right, bottom] of TEXTS) {
            for (const [x, y] of [[left, top], [right, top], [left, bottom], [right, bottom], [(left + right) / 2, (top + bottom) / 2]]) {
              const angle = Math.atan2(y - LAPTOP.y, x - LAPTOP.x) / (2 * Math.PI);
              expect(Math.abs(turns(shaft.angle, angle))).toBeGreaterThan(shaft.half * 1.2);
            }
          }
        }
      }
    }
  });

  it("stand as strongly as they are let", () => {
    expect(Math.max(...shafts(2, 5, 0).map((shaft) => shaft.strength))).toBe(0);
    const half = shafts(2, 5, 0.5);
    shafts(2, 5, 1).forEach((shaft, i) => {
      expect(shaft.strength).toBeGreaterThan(0.5);
      expect(shaft.strength).toBeLessThanOrEqual(1);
      expect(half[i].strength).toBeCloseTo(shaft.strength / 2);
    });
  });
});

describe("the sunshower", () => {
  it("is about 120 drops at once, about 50 on a phone, thin at both ends", () => {
    expect(falling(shower(2.5)).length).toBeGreaterThan(90);
    expect(falling(shower(2.5)).length).toBeLessThanOrEqual(120);
    expect(falling(shower(2.5, 1, PHONE, [], true)).length).toBeGreaterThan(30);
    expect(falling(shower(2.5, 1, PHONE, [], true)).length).toBeLessThanOrEqual(50);
    const count = (age: number, level: number) => {
      const data = new Float32Array(MOST_DROPS * DROP);
      return falling(read(data, placeShower(data, 1, age, level, LAPTOP, EYE, [], false))).length;
    };
    expect(count(2.5, 0.2)).toBeLessThan(count(2.5, 1) / 2);
    expect(count(2.5, 0)).toBe(0);
  });

  it("is bright lines, 1 to 3 px wide, the far 6 to 40 long and the near to 52, 75% at most, a few with colour", () => {
    let coloured = 0;
    let all = 0;
    for (const age of [1.5, 2, 2.5, 3, 3.5, 4]) {
      for (const drop of falling(shower(age))) {
        expect(drop.length).toBeGreaterThanOrEqual(6 - 1e-3);
        expect(drop.length).toBeLessThanOrEqual((drop.width > 2 ? 52 : 40) + 1e-3);
        expect(drop.width).toBeGreaterThanOrEqual(1);
        expect(drop.width).toBeLessThanOrEqual(3 + 1e-6);
        expect(drop.alpha).toBeLessThanOrEqual(0.75 + 1e-6);
        all++;
        if (drop.tint > 0) coloured++;
      }
    }
    expect(coloured / all).toBeGreaterThan(0.03);
    expect(coloured / all).toBeLessThan(0.2);
  });

  it("has depth: far fine drops, and a few large near ones that are seen more strongly", () => {
    const drops = [1.8, 2.2, 2.6, 3, 3.4].flatMap((age) => falling(shower(age)));
    const near = drops.filter((drop) => drop.width > 2);
    const far = drops.filter((drop) => drop.width <= 1.6);
    expect(near.length / drops.length).toBeGreaterThan(0.08);
    expect(near.length / drops.length).toBeLessThan(0.3);
    expect(far.length / drops.length).toBeGreaterThan(0.6);
    const mean = (all: Bit[]) => all.reduce((sum, { alpha }) => sum + alpha, 0) / all.length;
    expect(mean(near)).toBeGreaterThan(mean(far) * 1.3);
    expect(Math.max(...near.map(({ alpha }) => alpha))).toBeGreaterThan(0.65);
  });

  it("catches the sun: a near drop sparks for a moment now and then, and a far one never", () => {
    const sparking = new Set<number>();
    let sparks = 0;
    let looks = 0;
    for (let age = 1.5; age < 4; age += 0.05) {
      shower(age).forEach((drop, i) => {
        if (!drop.length || drop.alpha < 0.02) return;
        looks++;
        if (!drop.glint) return;
        expect(drop.width).toBeGreaterThan(2);
        sparking.add(i);
        sparks++;
      });
    }
    // Many of them have their moment, and at any one moment only a few spark.
    expect(sparking.size).toBeGreaterThan(8);
    expect(sparks / looks).toBeLessThan(0.08);
    expect(sparks / looks).toBeGreaterThan(0.01);
  });

  it("comes from the eye toward the visitor, growing as it nears, and falls", () => {
    const [before, after] = [shower(2.5), shower(2.55)];
    let nearer = 0;
    let down = 0;
    let moved = 0;
    before.forEach((drop, i) => {
      const next = after[i];
      // The same drop, unless it has just begun again.
      if (drop.alpha < 0.1 || next.alpha < 0.1 || Math.hypot(next.x - drop.x, next.y - drop.y) > 150) return;
      moved++;
      if (next.length >= drop.length - 1e-3 && next.width >= drop.width - 1e-3) nearer++;
      if (next.y > drop.y) down++;
      // Its tail trails behind it.
      expect((next.x - drop.x) * next.tx + (next.y - drop.y) * next.ty).toBeLessThan(0);
    });
    expect(nearer / moved).toBeGreaterThan(0.95);
    // Most of it goes down the window: rain, not a rush out of one point.
    expect(down / moved).toBeGreaterThan(0.65);
  });

  it("is mostly to be seen past the closed book, on a phone too", () => {
    const hidden = (bit: Bit, view: View) =>
      Math.abs(bit.x - view.x) < 370 * view.scale && Math.abs(bit.y - view.y) < 500 * view.scale;
    for (const [view, small] of [[LAPTOP, false], [PHONE, true]] as const) {
      const drops = [2, 2.5, 3].flatMap((age) => falling(shower(age, 1, view, [], small)));
      const seenPast = drops.filter((drop) => !hidden(drop, view) && drop.x > 0 && drop.x < view.width && drop.y > 0 && drop.y < view.height);
      expect(seenPast.length / drops.length).toBeGreaterThan(0.4);
    }
  });

  it("never crosses a text", () => {
    const [left, top, right, bottom] = TEXTS[0];
    for (let age = 0.5; age < 6; age += 0.25) {
      for (const drop of seen(shower(age, 2, LAPTOP, TEXTS))) {
        for (const [x, y] of [[drop.x, drop.y], [drop.x + drop.tx, drop.y + drop.ty]]) {
          expect(x > left - 4 && x < right + 4 && y > top - 4 && y < bottom + 4).toBe(false);
        }
      }
    }
  });

  it("leaves the air glittering for a moment after the last, and then nothing", () => {
    const glitter = seen(shower(5.6)).filter((bit) => !bit.length);
    expect(glitter.length).toBeGreaterThan(3);
    for (const spark of glitter) expect(spark.width).toBeLessThanOrEqual(4);
    expect(seen(shower(6))).toEqual([]);
  });
});

describe("the motes in the shafts", () => {
  it("drift in the shafts and nowhere else", () => {
    const into = new Float32Array(MOST_SHAFTS * 4);
    const count = layShafts(into, 4, LAPTOP, [], false);
    sweepShafts(into, into, count, 5, 1);
    const data = new Float32Array(MOST_DROPS * DROP);
    const motes = seen(read(data, placeMotes(data, into, count, 4, 5, LAPTOP, EYE, [], false)));
    expect(motes.length).toBeGreaterThan(30);
    for (const mote of motes) {
      const angle = Math.atan2(mote.y - LAPTOP.y, mote.x - LAPTOP.x) / (2 * Math.PI);
      const inside = [...Array(count).keys()].some((i) => Math.abs(turns(into[i * 4], angle)) <= into[i * 4 + 1] * 1.4);
      expect(inside).toBe(true);
      expect(mote.length).toBe(0);
      expect(mote.width).toBeLessThanOrEqual(3);
      expect(Math.hypot(mote.x - LAPTOP.x, mote.y - LAPTOP.y)).toBeGreaterThan(EYE * 0.4);
    }
  });
});
