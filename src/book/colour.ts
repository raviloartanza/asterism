/**
 * The colours writing is picked from beside the named ones (DESIGN.md, Color): a light and a
 * deep tone of each map colour, and the free picker, which finds any colour by its hue and its
 * depth, or by its code. Plain arithmetic, in the colour space the tokens are written in.
 */

/** The map colours, each with its light and its deep tone. */
export const TONES = [
  { hue: "rubric", light: "rubric-light", base: "rubric", deep: "rubric-deep" },
  { hue: "rose", light: "rose-light", base: "rose", deep: "rose-deep" },
  { hue: "ochre", light: "ochre-light", base: "ochre", deep: "ochre-deep" },
  { hue: "verdigris", light: "verdigris-light", base: "verdigris", deep: "verdigris-deep" },
  { hue: "dusk", light: "dusk-light", base: "dusk", deep: "dusk-deep" },
  { hue: "midnight", light: "midnight-light", base: "midnight", deep: "midnight-deep" },
] as const;

/** The lightness a depth of 0 and of 100 stand for, and the richness a colour is given. */
const LIGHTEST = 0.92;
const DARKEST = 0.18;
const CHROMA = 0.13;

const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const curved = (value: number) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** sRGB from 0 to 1 for a colour of oklch; a part outside says the screen cannot show it. */
function rgbOf(lightness: number, chroma: number, hue: number) {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(curved);
}

/** The code of a hue, in degrees, at a depth from 0, palest, to 100, darkest. */
export function hexOf(hue: number, depth: number): string {
  const lightness = LIGHTEST - ((LIGHTEST - DARKEST) * depth) / 100;
  // As rich as the screen can show at this lightness, and no richer than the others.
  let chroma = CHROMA;
  let rgb = rgbOf(lightness, chroma, hue);
  while (chroma > 0 && rgb.some((part) => part < -0.001 || part > 1.001)) rgb = rgbOf(lightness, (chroma -= 0.005), hue);
  const two = (part: number) => Math.round(Math.min(1, Math.max(0, part)) * 255).toString(16).padStart(2, "0");
  return `#${rgb.map(two).join("")}`;
}

/** Round the hues as the picker gives them at its middle depth: the stops of a gradient. */
export const HUES = Array.from({ length: 13 }, (_, step) => hexOf((step * 30) % 360, 55)).join(", ");

/** The hue and the depth of a code, where the picker's sliders then stand. */
export function figuresOf(code: string): { hue: number; depth: number } {
  const [r, g, b] = [1, 3, 5].map((at) => linear(parseInt(code.slice(at, at + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const yellow = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const hue = Math.round(((Math.atan2(yellow, a) * 180) / Math.PI + 360) % 360);
  const depth = Math.round(((LIGHTEST - lightness) / (LIGHTEST - DARKEST)) * 100);
  return { hue, depth: Math.min(100, Math.max(0, depth)) };
}

/** A code as it was typed, as the book keeps it; null where it is none. */
export function codeOf(typed: string): string | null {
  const found = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(typed.trim())?.[1].toLowerCase();
  if (!found) return null;
  return `#${found.length === 3 ? [...found].map((part) => part + part).join("") : found}`;
}
