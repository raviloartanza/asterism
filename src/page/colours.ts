import type { Colour } from "@/book/types";

const resolved = new Map<string, string>();

/**
 * A colour of a page as red, green, and blue. The token is read from the CSS and turned
 * into sRGB once, so that the element and the canvas paint the very same colour, on a
 * wide screen too. Pages look the same in every theme mode (DESIGN.md, Color).
 */
export function pageColour(colour: Colour | (string & {})): string {
  if (colour.startsWith("#")) return colour;
  let value = resolved.get(colour);
  if (value) return value;
  const token = getComputedStyle(document.documentElement).getPropertyValue(`--color-${colour}`).trim();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !token) return token || colour;
  context.fillStyle = token;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  value = `rgb(${red} ${green} ${blue})`;
  resolved.set(colour, value);
  return value;
}

const parts = (colour: string) => colour.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];

/** A colour part way to another, both as pageColour gives them. */
export function between(a: string, b: string, t: number) {
  const [from, to] = [parts(a), parts(b)];
  return `rgb(${[0, 1, 2].map((i) => Math.round(from[i] + (to[i] - from[i]) * t)).join(" ")})`;
}

/** The same colour, seen through: `alpha` from 0 to 1. */
export const faded = (colour: string, alpha: number) => `rgb(${parts(colour).slice(0, 3).join(" ")} / ${alpha})`;
