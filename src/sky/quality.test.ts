import { describe, expect, it } from "vitest";
import { startingStep, STEPS } from "./quality";

describe("the sky's steps of quality", () => {
  it("never draw more at a lower step: haze, dust, pixels, or stars", () => {
    for (let at = 1; at < STEPS.length; at++) {
      const [more, less] = [STEPS[at - 1], STEPS[at]];
      // The haze is drawn smaller the greater the number, and not at all at 0.
      if (less.small) expect(less.small).toBeGreaterThanOrEqual(more.small);
      expect(less.dust).toBeLessThanOrEqual(more.dust);
      expect(less.ratio).toBeLessThanOrEqual(more.ratio);
      expect(less.stars).toBeLessThanOrEqual(more.stars);
    }
  });

  it.each([
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "Microsoft Basic Render Driver Software",
  ])("start at the lightest where the processor does the drawing: %s", (renderer) => {
    expect(startingStep(renderer)).toBe(STEPS.length - 1);
  });

  it.each(["ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)", "Mali-G78", "Apple GPU", ""])(
    "start at the richest on a graphics chip, and where the browser will not say: %s",
    (renderer) => {
      expect(startingStep(renderer)).toBe(0);
    },
  );
});
