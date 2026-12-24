// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { hexOf } from "./css";

/**
 * One pixel as a canvas keeps it: a brush it cannot read is refused and the last one kept, and
 * what is filled lies over what is there.
 */
function pixel() {
  const parse = (value: string) => value.match(/^(\d+) (\d+) (\d+) ([\d.]+)$/)?.slice(1).map(Number);
  let brush = [0, 0, 0, 1];
  let held = [0, 0, 0, 0];
  return {
    set fillStyle(value: string) {
      brush = value === "#000000" ? [0, 0, 0, 1] : (parse(value) ?? brush);
    },
    clearRect: () => void (held = [0, 0, 0, 0]),
    fillRect: () => {
      const [r, g, b, over] = brush;
      const under = held[3] * (1 - over);
      const alpha = over + under;
      held = [...[r, g, b].map((value, i) => (alpha ? (value * over + held[i] * under) / alpha : 0)), alpha];
    },
    getImageData: () => ({ data: held.slice(0, 3).map(Math.round) }),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a token's colour", () => {
  it("is its own, whatever was read before it", () => {
    const context = pixel();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as RenderingContext);
    const tokens: Record<string, string> = { "--color-loud": "200 100 50 1", "--color-veil": "10 20 30 0.5", "--color-lost": "" };
    vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: (name: string) => tokens[name] ?? "" } as unknown as CSSStyleDeclaration);

    expect(hexOf("loud")).toBe(0xc86432);
    // A see-through colour is read by itself, not over the last one.
    expect(hexOf("veil")).toBe(0x0a141e);
    hexOf("loud");
    // A token that is not there reads black, and not as the last brush.
    expect(hexOf("lost")).toBe(0);
  });
});
