/** The scene reads the same tokens as the CSS (docs/ARCHITECTURE.md, Components). */
import { Color, SRGBColorSpace } from "three/webgpu";
import { durationOf, easeOf } from "./ease";

const text = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** A colour token as Three.js takes it. Three cannot read oklch; a canvas can. */
export function colourOf(name: string): Color {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.fillStyle = text(`--color-${name}`);
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return new Color().setRGB(red / 255, green / 255, blue / 255, SRGBColorSpace);
}

/** The same colour as CSS text, for a texture painted on a canvas. */
export const cssColour = (name: string) => `#${colourOf(name).getHexString(SRGBColorSpace)}`;

export const motionTokens = () => ({
  turn: durationOf(text("--duration-page-turn")),
  turnEase: easeOf(text("--ease-page-turn")),
  /** A book off the shelf and into the hand, and its cover over. */
  pullFor: durationOf(text("--duration-book-pull")),
  pullEase: easeOf(text("--ease-book-pull")),
  coverFor: durationOf(text("--duration-cover")),
  coverEase: easeOf(text("--ease-cover")),
  /** The light comes in, and goes out, over this long (DESIGN.md, Effects: Seamless hand-over). */
  handover: durationOf(text("--duration-handover")),
  /** A cross-fade, under reduced motion. */
  reduced: durationOf(text("--duration-reduced")),
});
