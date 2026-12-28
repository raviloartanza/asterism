import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { paleAt, strangersGap, SUNRISE, turnSun } from "./dawn";
import { DAWN_STOPS, dawnRamp, haloAt, morningAt, RAMP } from "./dawn-light";

describe("a sunrise and a sunset", () => {
  it("takes 2 s from one sky to the other", () => {
    expect(SUNRISE).toBe(2000);
    expect(turnSun(0, 1, 1000)).toBeCloseTo(0.5);
    expect(turnSun(0, 1, 2000)).toBe(1);
    expect(turnSun(1, 0, 2000)).toBe(0);
  });

  it("turns round from where it stands, without a jump", () => {
    let p = 0;
    for (let at = 0; at < 50; at++) p = turnSun(p, 1, 16);
    expect(p).toBeCloseTo(0.4);
    const turned = turnSun(p, 0, 16);
    expect(turned).toBeCloseTo(0.392);
    let back = p;
    for (let at = 0; at < 50; at++) back = turnSun(back, 0, 16);
    expect(back).toBe(0);
  });

  it("pales the stars from the middle outward, the faint ones first", () => {
    expect(paleAt(0, 0, 0.05)).toBe(1);
    expect(paleAt(1, 1, 1)).toBe(0);
    // Halfway there: the sky round the book is bright already, its edge not yet.
    expect(paleAt(0.45, 0.2, 0.3)).toBeLessThan(paleAt(0.45, 0.9, 0.3));
    // And the bright ones last, so that they are the first to come back at sunset.
    expect(paleAt(0.45, 0.5, 0.1)).toBeLessThan(paleAt(0.45, 0.5, 0.95));
  });

  it("never gives back a star it has paled, on the way to day", () => {
    for (const [away, strength] of [[0, 0.05], [0.5, 0.5], [1, 1]]) {
      let last = 1;
      for (let p = 0; p <= 1.001; p += 0.01) {
        const now = paleAt(p, away, strength);
        expect(now).toBeLessThanOrEqual(last + 1e-9);
        last = now;
      }
    }
  });
});

describe("the colours of the dawn", () => {
  it("drift from a golden dawn to a bluer morning and back within four minutes", () => {
    expect(morningAt(0)).toBe(0);
    expect(morningAt(120)).toBeCloseTo(1);
    expect(morningAt(240)).toBeCloseTo(0);
    expect(morningAt(60)).toBeCloseTo(0.5);
  });
});

describe("the rainbow halo", () => {
  /** When each showing begins and ends, over an hour, to a tenth of a second. */
  const shown = () => {
    const all: [number, number][] = [];
    let since: number | null = null;
    for (let tenth = 0; tenth <= 36000; tenth++) {
      const on = haloAt(tenth / 10) > 0;
      if (on && since === null) since = tenth / 10;
      if (!on && since !== null) {
        all.push([since, tenth / 10]);
        since = null;
      }
    }
    return all;
  };

  it("is not there as the page arrives, and first comes within a quarter of a minute", () => {
    expect(haloAt(0)).toBe(0);
    expect(shown()[0][0]).toBeLessThan(15);
  });

  it("comes every 45 to 75 s for about 12 s", () => {
    const all = shown();
    expect(all.length).toBeGreaterThan(50);
    for (let at = 0; at < all.length; at++) {
      expect(all[at][1] - all[at][0]).toBeCloseTo(12, 0);
      if (at === 0) continue;
      const gap = all[at][0] - all[at - 1][0];
      expect(gap).toBeGreaterThanOrEqual(45);
      expect(gap).toBeLessThanOrEqual(75);
    }
  });

  it("takes 3 s to come and 4 s to go, and is full between", () => {
    const [from, to] = shown()[0];
    expect(haloAt(from + 1.5)).toBeGreaterThan(0.3);
    expect(haloAt(from + 1.5)).toBeLessThan(0.7);
    expect(haloAt(from + 3.2)).toBe(1);
    expect(haloAt(to - 4.2)).toBe(1);
    expect(haloAt(to - 2)).toBeGreaterThan(0.3);
    expect(haloAt(to - 2)).toBeLessThan(0.7);
  });
});

describe("the strangers that fly through", () => {
  const gaps = (touch: boolean, open: boolean) => Array.from({ length: 200 }, (_, k) => strangersGap(k, touch, open));

  it.each([
    ["a laptop", false, false, 30, 50],
    ["a touch screen", true, false, 40, 60],
    ["behind the open book", false, true, 25, 35],
  ])("come on %s every so often", (_, touch, open, least, most) => {
    const all = gaps(touch, open);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(least);
    expect(Math.max(...all)).toBeLessThanOrEqual(most);
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(5);
  });
});

describe("the dawn's colours, outward from the sun", () => {
  it("run from each stop to the next, evenly, one row for each end of the drift", () => {
    const stops = (value: number) => DAWN_STOPS.map((_, at) => [value + at * 0.1, value, value]);
    const made = dawnRamp(stops(0), stops(0.4));
    expect(made).toHaveLength(RAMP * 2 * 4);
    const red = (row: number, away: number) => made[(row * RAMP + Math.round(away * (RAMP - 1))) * 4] / 255;
    DAWN_STOPS.forEach((away, at) => expect(red(0, away)).toBeCloseTo(at * 0.1, 1));
    expect(red(0, (DAWN_STOPS[1] + DAWN_STOPS[2]) / 2)).toBeCloseTo(0.15, 1);
    expect(red(1, 0)).toBeCloseTo(0.4, 2);
    expect(made[3]).toBe(255);
  });
});

it("takes as long as the styles and the scene are told a sunrise takes", () => {
  const tokens = readFileSync("src/app/tokens.css", "utf8");
  expect(tokens).toContain(`--duration-sunrise: ${SUNRISE}ms;`);
});

it("lays its colours where the styles lay them before the canvas comes, so nothing shifts", () => {
  const styles = readFileSync("src/sky/sky.css", "utf8");
  const stops = [...styles.matchAll(/var\(--sky-dawn-(\d)\) (\d+)%/g)];
  expect(stops.map(([, at]) => Number(at))).toEqual(DAWN_STOPS.map((_, at) => at));
  expect(stops.map(([, , share]) => Number(share) / 100)).toEqual(DAWN_STOPS);
});

/* ——— The words that stand on the day's sky ——— */

type Rgb = number[];

/** The colour tokens as oklch, and the sky's own colours as the styles write them, by name. */
const tokens = new Map(
  Array.from(
    readFileSync("src/app/tokens.css", "utf8").matchAll(/--color-([a-z-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g),
    ([, name, ...parts]) => [name, parts.map(Number)],
  ),
);
const written = new Map(
  Array.from(readFileSync("src/sky/sky.css", "utf8").matchAll(/--sky-([a-z0-9-]+): ([^;]+);/g), ([, name, value]) => [name, value]),
);

const encoded = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]: Rgb) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/** A colour token as oklab. */
function token(name: string): Rgb {
  const [L, C, h] = tokens.get(name)!;
  return [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
}

/** One of the sky's colours as oklab: a token, or two mixed in oklab, as the styles write them. */
function day(name: string): Rgb {
  const value = written.get(name)!;
  const one = value.match(/^var\(--color-([a-z-]+)\)$/);
  if (one) return token(one[1]);
  const [, first, share, second] = value.match(
    /^color-mix\(in oklab, var\(--color-([a-z-]+)\) (\d+)%, var\(--color-([a-z-]+)\)\)$/,
  )!;
  const [a, b] = [token(first), token(second)];
  return a.map((v, i) => (v * Number(share) + b[i] * (100 - Number(share))) / 100);
}

/** Oklab to the red, green, and blue of a screen. */
function screen([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => encoded(Math.min(1, Math.max(0, v))));
}

it("leaves the words on the day's sky readable at every moment of the drift (DESIGN.md, Accessibility)", () => {
  const word = luminance(screen(token("black")));
  const against = (colour: Rgb) => (luminance(colour) + 0.05) / (word + 0.05);
  const ramp = dawnRamp(
    DAWN_STOPS.map((_, at) => screen(day(`dawn-${at}`))),
    DAWN_STOPS.map((_, at) => screen(day(`morning-${at}`))),
  );
  let worst = Infinity;
  for (let time = 0; time <= 240; time += 5) {
    const morning = morningAt(time);
    for (let at = 0; at < RAMP; at++) {
      const colour = [0, 1, 2].map((c) => (ramp[at * 4 + c] * (1 - morning) + ramp[(RAMP + at) * 4 + c] * morning) / 255);
      worst = Math.min(worst, against(colour));
    }
  }
  // The clouds only lie between these and the sky behind them; the rays, the halo's glow, and a
  // gilded edge only add light.
  for (const name of ["cloud", "cloud-shade", "rose", "haze-day"]) worst = Math.min(worst, against(screen(day(name))));
  expect(worst).toBeGreaterThanOrEqual(4.5);
});
