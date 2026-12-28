/*
 * The words that stand on the day's sky (DESIGN.md, Accessibility): black, with at least 4.5:1
 * wherever the whirl stands. A ring turns and is drawn in, so any pixel of its picture may come
 * to lie anywhere: each is coloured here as the shader colours it (day-shaders.ts), at its
 * darkest, and each pixel of the still picture is read as it is.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

type Rgb = number[];
type Sharp = (file: string) => {
  removeAlpha(): { raw(): { toBuffer(): Promise<Buffer> } };
};
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp") as Sharp;
const pixels = (name: string) => sharp(`public/sky/${name}.avif`).removeAlpha().raw().toBuffer();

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

/** One of the sky's colours on screen: a token, or two mixed in oklab, as the styles write them. */
function day(name: string): Rgb {
  const value = written.get(name)!;
  const one = value.match(/^var\(--color-([a-z-]+)\)$/);
  if (one) return screen(token(one[1]));
  const [, first, share, second] = value.match(
    /^color-mix\(in oklab, var\(--color-([a-z-]+)\) (\d+)%, var\(--color-([a-z-]+)\)\)$/,
  )!;
  const [a, b] = [token(first), token(second)];
  return screen(a.map((v, i) => (v * Number(share) + b[i] * (100 - Number(share))) / 100));
}

const word = luminance(screen(token("black")));
const against = (colour: Rgb) => (luminance(colour) + 0.05) / (word + 0.05);
const mix = (a: Rgb, b: Rgb, by: number) => a.map((v, i) => v + (b[i] - v) * by);
const smooth = (from: number, to: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

describe("black words on the day's sky", () => {
  it("can be read on every colour the sky is drawn in, and on any two mixed", () => {
    const tones = ["sunlight", "day-pale", "day-blue", "day-deep", "cloud", "cloud-mid", "cloud-shade", "cloud-deep", "gilt", "haze-day"].map(day);
    let worst = Infinity;
    for (const one of tones) for (const other of tones) for (const by of [0, 0.25, 0.5, 0.75]) worst = Math.min(worst, against(mix(one, other, by)));
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["near", "mid", "far"])("can be read on every place of the %s ring's picture", async (name) => {
    const [body, shade, core, cloud] = ["cloud-mid", "cloud-shade", "cloud-deep", "cloud"].map(day);
    const data = await pixels(name);
    let worst = Infinity;
    for (let at = 0; at < data.length; at += 3) {
      // The fine picture may take this much light from a place, and give it this much shade.
      const lit = data[at + 1] / 255 - 0.045;
      const dark = data[at + 2] / 255 + 0.03;
      let colour = mix(body, shade, smooth(0.12, 0.56, dark));
      colour = mix(colour, core, smooth(0.52, 0.95, dark));
      colour = mix(colour, body, smooth(0.2, 0.6, lit));
      colour = mix(colour, cloud, smooth(0.54, 0.86, lit));
      worst = Math.min(worst, against(colour));
    }
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });

  it("can be read on every place of the still picture", async () => {
    const data = await pixels("clouds");
    let worst = Infinity;
    for (let at = 0; at < data.length; at += 3) worst = Math.min(worst, against([data[at] / 255, data[at + 1] / 255, data[at + 2] / 255]));
    expect(worst).toBeGreaterThanOrEqual(4.5);
  });
});
