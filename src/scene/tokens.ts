/** The scene reads the same tokens as the CSS (docs/ARCHITECTURE.md, Components). */
import { Color, SRGBColorSpace } from "three/webgpu";
import { hexOf, token } from "./css";
import { durationOf, easeOf } from "./ease";

/** A colour token as Three.js takes it. */
export const colourOf = (name: string): Color => new Color().setHex(hexOf(name), SRGBColorSpace);

/** The same colour as CSS text, for a texture painted on a canvas. */
export const cssColour = (name: string) => `#${colourOf(name).getHexString(SRGBColorSpace)}`;

export const motionTokens = () => ({
  turn: durationOf(token("--duration-page-turn")),
  turnEase: easeOf(token("--ease-page-turn")),
  /** A book off the shelf and into the hand, and its cover over. */
  pullFor: durationOf(token("--duration-book-pull")),
  pullEase: easeOf(token("--ease-book-pull")),
  coverFor: durationOf(token("--duration-cover")),
  coverEase: easeOf(token("--ease-cover")),
  /** The light comes in, and goes out, over this long (DESIGN.md, Effects: Seamless hand-over). */
  handover: durationOf(token("--duration-handover")),
  /** A cross-fade, under reduced motion. */
  reduced: durationOf(token("--duration-reduced")),
});
