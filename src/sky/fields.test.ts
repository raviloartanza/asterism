/*
 * The fields of blue (DESIGN.md, Effects: Fields of blue; Light behind the book): what the
 * first paint lays and the canvas draws are the same shapes, they change as ink does, and no
 * place of them is lighter or darker than the design allows.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOOK_Y, DAY_FIELDS, FALL, fallAt, fieldsCss, lightCss, lobesOf, NIGHT_FIELDS, NIGHT_LIGHT, type Field, type View } from "./fields";

const LAPTOP: View = { width: 1440, height: 900, poleX: 720, poleY: 900 * BOOK_Y };
const TABLET: View = { width: 820, height: 1180, poleX: 410, poleY: 1180 * BOOK_Y };
const PHONE: View = { width: 390, height: 844, poleX: 195, poleY: 844 * BOOK_Y };
const VIEWS = [LAPTOP, TABLET, PHONE];
const short = (view: View) => Math.min(view.width, view.height);

type Rgb = number[];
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
function token(name: string): Rgb {
  const [L, C, h] = tokens.get(name)!;
  return [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
}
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
/** A colour of a screen as oklab. */
function oklab(rgb: Rgb): Rgb {
  const [r, g, b] = rgb.map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
/** One of the sky's colours on screen: a token, or two mixed in oklab, as the styles write them. */
function sky(name: string): Rgb {
  const value = written.get(name)!;
  const one = value.match(/^var\(--color-([a-z-]+)\)$/);
  if (one) return screen(token(one[1]));
  const [, first, share, second] = value.match(
    /^color-mix\(in oklab, var\(--color-([a-z-]+)\) (\d+)%, (black|var\(--color-[a-z-]+\))\)$/,
  )!;
  const [a, b] = [token(first), second === "black" ? [0, 0, 0] : token(second.slice("var(--color-".length, -1))];
  return screen(a.map((v, i) => (v * Number(share) + b[i] * (100 - Number(share))) / 100));
}
const mix = (a: Rgb, b: Rgb, by: number) => a.map((v, i) => v + (b[i] - v) * by);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

const NIGHT_PAINT = { light: "field-light", dark: "field-dark", warm: "field-light" } as const;
const DAY_PAINT = { light: "day-field-light", dark: "day-field-dark", warm: "day-field-warm" } as const;

/** The fields laid over a ground at one place, as the styles and the shader lay them. */
function laid(fields: readonly Field[], paint: typeof NIGHT_PAINT | typeof DAY_PAINT, ground: Rgb, view: View, t: number, x: number, y: number) {
  let out = ground;
  for (const lobe of lobesOf(fields, view, t)) {
    const r = Math.hypot((x - lobe.x) / lobe.rx, (y - lobe.y) / lobe.ry);
    if (r < 1) out = mix(out, sky(paint[lobe.shade]), lobe.strength * fallAt(r));
  }
  return out;
}

/** The night's ground at a place (sky.css): midnight round the book to nearly black at the edge. */
function night(view: View, x: number, y: number): Rgb {
  const far = Math.hypot(Math.max(view.poleX, view.width - view.poleX), Math.max(view.poleY, view.height - view.poleY));
  const at = clamp((Math.hypot(x - view.poleX, y - view.poleY) / far - 0.3) / 0.66);
  return screen(mix(token("midnight"), token("night-dim"), at));
}

/** The light behind the book at a place: how strong it is, laid over `ground`. */
const glow = (view: View, x: number, y: number, ground: Rgb, light: Rgb) =>
  NIGHT_LIGHT.reduce((out, lobe) => {
    const r = Math.hypot(
      (x - view.poleX - (lobe.x / 100) * view.width) / ((lobe.rx / 100) * view.width),
      (y - view.poleY - (lobe.y / 100) * view.height) / ((lobe.ry / 100) * view.height),
    );
    return mix(out, light, lobe.strength * fallAt(r));
  }, ground);

function* places(view: View, step = 40) {
  for (let y = step / 2; y < view.height; y += step) for (let x = step / 2; x < view.width; x += step) yield [x, y] as const;
}

/** How much of a lightness the night's fields add at each place to what lies there: the ground
    and the light behind the book. */
const map = (view: View, t: number) =>
  Array.from(places(view), ([x, y]) => {
    const ground = glow(view, x, y, night(view, x, y), screen(token("night-light")));
    return oklab(laid(NIGHT_FIELDS, NIGHT_PAINT, ground, view, t, x, y))[0] - oklab(ground)[0];
  });

const correlation = (a: number[], b: number[]) => {
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  const sum = (f: (i: number) => number) => a.reduce((s, _, i) => s + f(i), 0);
  return sum((i) => (a[i] - ma) * (b[i] - mb)) / Math.sqrt(sum((i) => (a[i] - ma) ** 2) * sum((i) => (b[i] - mb) ** 2));
};

describe("the fields of blue", () => {
  it("fall off softly from their middle to nothing, as the styles' stops do", () => {
    expect(FALL[0]).toBe(1);
    expect(FALL.at(-1)).toBe(0);
    for (let i = 1; i < FALL.length; i++) expect(FALL[i]).toBeLessThan(FALL[i - 1]);
    FALL.forEach((value, i) => expect(fallAt(i / (FALL.length - 1))).toBeCloseTo(value, 9));
    expect(fallAt(1.3)).toBe(0);
  });

  it("are laid by the first paint as the canvas has them at its first moment", () => {
    for (const fields of [NIGHT_FIELDS, DAY_FIELDS]) {
      const lobes = lobesOf(fields, LAPTOP, 0);
      const css = fieldsCss(fields, { light: "L", dark: "D", warm: "W" });
      const gradients = css.split(/,\s*(?=radial-gradient)/);
      expect(gradients).toHaveLength(lobes.length);
      // The first listed lies on top: the last the canvas lays.
      [...gradients].reverse().forEach((gradient, i) => {
        const lobe = lobes[i];
        const [, rx, ry, x, dx, y, dy] = gradient
          .match(/ellipse ([\d.]+)vmin ([\d.]+)vmin at calc\(50% \+ ([-\d.]+)% \+ ([-\d.]+)vmin\) calc\(var\(--book-y\) \+ ([-\d.]+)% \+ ([-\d.]+)vmin\)/)!
          .map(Number);
        const unit = short(LAPTOP) / 100;
        expect(LAPTOP.poleX + (x / 100) * LAPTOP.width + dx * unit).toBeCloseTo(lobe.x, 0);
        expect(LAPTOP.poleY + (y / 100) * LAPTOP.height + dy * unit).toBeCloseTo(lobe.y, 0);
        expect(rx * unit).toBeCloseTo(lobe.rx, 0);
        expect(ry * unit).toBeCloseTo(lobe.ry, 0);
        expect(gradient).toContain(`${(lobe.strength * 100).toFixed(2)}%`);
      });
    }
  });

  it("are four to six in sight on a laptop, three or four on a narrower screen", () => {
    for (const view of VIEWS) {
      for (let t = 0; t <= 480; t += 12) {
        const seen = new Set(
          lobesOf(NIGHT_FIELDS, view, t)
            .filter((l) => l.x > 0 && l.x < view.width && l.y > 0 && l.y < view.height)
            .map((l) => l.field),
        );
        expect(seen.size).toBeGreaterThanOrEqual(view === LAPTOP ? 4 : 3);
        expect(seen.size).toBeLessThanOrEqual(view === LAPTOP ? 6 : 4);
      }
    }
  });

  it("are each a third to four fifths of the window's shorter side", () => {
    for (const view of VIEWS) {
      for (const fields of [NIGHT_FIELDS, DAY_FIELDS.filter((f) => f.shade !== "warm")]) {
        for (let t = 0; t <= 60; t += 3) {
          const lobes = lobesOf(fields, view, t);
          for (const field of new Set(lobes.map((l) => l.field))) {
            const own = lobes.filter((l) => l.field === field);
            // To where their light has fallen to a fifth of the middle's.
            const across = Math.max(...own.map((l) => l.x + 0.7 * l.rx)) - Math.min(...own.map((l) => l.x - 0.7 * l.rx));
            const down = Math.max(...own.map((l) => l.y + 0.7 * l.ry)) - Math.min(...own.map((l) => l.y - 0.7 * l.ry));
            const size = (across + down) / 2 / short(view);
            expect(size).toBeGreaterThan(1 / 3);
            expect(size).toBeLessThan(4 / 5);
          }
        }
      }
    }
  });

  it("are of shapes clearly others after 10 to 15 s, and never change at once", () => {
    for (const view of VIEWS) {
      for (const from of [0, 40, 200]) {
        const first = map(view, from);
        expect(correlation(first, map(view, from + 0.1))).toBeGreaterThan(0.999);
        expect(correlation(first, map(view, from + 12))).toBeLessThan(0.85);
      }
    }
  });

  it("turn once in 4 to 8 minutes, the inner ones sooner", () => {
    for (const fields of [NIGHT_FIELDS, DAY_FIELDS.filter((f) => f.shade !== "warm")]) {
      const far = [...fields].sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
      far.forEach((field, i) => {
        expect(field.turn).toBeGreaterThanOrEqual(240);
        expect(field.turn).toBeLessThanOrEqual(480);
        if (i) expect(field.turn).toBeGreaterThanOrEqual(far[i - 1].turn);
      });
    }
  });

  it("are lighter or darker by night by no more than 0.06, and over enough of the window to be seen", () => {
    for (const view of VIEWS) {
      for (let t = 0; t <= 120; t += 4) {
        const sorted = map(view, t).sort((a, b) => a - b);
        const at = (share: number) => sorted[Math.floor(share * (sorted.length - 1))];
        expect(at(0)).toBeGreaterThanOrEqual(-0.06);
        expect(at(1)).toBeLessThanOrEqual(0.06);
        // As the first paint lays them a tenth of the window stands over the ground and a tenth
        // under it, also far out, where the ground is darkest.
        expect(at(0.9)).toBeGreaterThan(0.006);
        expect(at(0.1)).toBeLessThan(-0.006);
      }
    }
  });

  it("are only blue by night, between hue 235 and 262", () => {
    for (const name of ["field-light", "field-dark"]) {
      const [, a, b] = oklab(sky(name));
      const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
      expect(hue).toBeGreaterThanOrEqual(235);
      expect(hue).toBeLessThanOrEqual(262);
    }
  });

  it("are never darker than cobalt by day, nor than the deep blue where a text stands", () => {
    const deep = oklab(sky("day-deep"))[0];
    const cobalt = oklab(sky("day-cobalt"))[0];
    for (const name of ["day-field-light", "day-field-dark", "day-field-warm"]) expect(oklab(sky(name))[0]).toBeGreaterThanOrEqual(deep);
    expect(deep).toBeGreaterThan(cobalt);
  });

  it("are lighter or darker by day by no more than 0.09 over the blue", () => {
    for (const ground of ["day-blue", "day-deep"]) {
      let most = 0;
      for (const view of VIEWS) {
        for (let t = 0; t <= 60; t += 6) {
          for (const [x, y] of places(view)) {
            // Away from the book the ground is blue; the warm light seeps only round it.
            if (Math.hypot(x - view.poleX, y - view.poleY) < 0.55 * short(view)) continue;
            const fields = DAY_FIELDS.filter((f) => f.shade !== "warm");
            const by = oklab(laid(fields, DAY_PAINT, sky(ground), view, t, x, y))[0] - oklab(sky(ground))[0];
            most = Math.max(most, Math.abs(by));
          }
        }
      }
      expect(most).toBeLessThanOrEqual(0.09);
      expect(most).toBeGreaterThan(0.05);
    }
  });
});

describe("the light behind the book", () => {
  /** How strong it is at a place. */
  const light = (view: View, x: number, y: number) => glow(view, x, y, [0], [1])[0];

  it("is lost by two thirds of the way to the window's edge, on no two sides as far", () => {
    for (const view of VIEWS) {
      const edges = [view.width - view.poleX, view.height - view.poleY, view.poleX, view.poleY];
      const reach = edges.map((edge, side) => {
        const [cx, cy] = [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ][side];
        let at = 0;
        while (at < edge && light(view, view.poleX + cx * at, view.poleY + cy * at) > 0.06) at += 1;
        return at / edge;
      });
      for (const share of reach) {
        expect(share).toBeGreaterThan(0.4);
        expect(share).toBeLessThanOrEqual(0.72);
      }
      const sorted = [...reach].sort((a, b) => a - b);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThan(0.015);
      expect(light(view, view.poleX, view.poleY)).toBeGreaterThan(0.9);
    }
  });

  it("is written for the styles as one soft shape upon another", () => {
    expect(lightCss("X").split(/,\s*(?=radial-gradient)/)).toHaveLength(NIGHT_LIGHT.length);
  });
});
