/** The scene reads the same tokens as the CSS (docs/ARCHITECTURE.md, Components). */
import { Color, SRGBColorSpace } from "three/webgpu";
import { hexOf, token } from "./css";
import { durationOf, easeOf } from "./ease";

/** A colour token as Three.js takes it. */
export const colourOf = (name: string): Color => new Color().setHex(hexOf(name), SRGBColorSpace);

export const motionTokens = () => ({
  turn: durationOf(token("--duration-page-turn")),
  turnEase: easeOf(token("--ease-page-turn")),
  /** The light comes in, and goes out, over this long (DESIGN.md, Effects: Seamless hand-over). */
  handover: durationOf(token("--duration-handover")),
});
