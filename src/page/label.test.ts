// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from "vitest";
import { DESCRIPTIONS } from "@/book/models";
import { MODELS } from "@/book/types";
import { SCALE } from "@/scene/room/rows";
import { paintLabels } from "./label";

vi.mock("./typefaces", () => ({
  fontOf: ({ size }: { size: number }) => `${size}px lettering`,
  loadTypeface: async () => true,
}));

type Line = { text: string; width: number; y: number; size: number; canvas: HTMLCanvasElement };

const lines: Line[] = [];
/** What each canvas was filled with. */
const filled = new Map<HTMLCanvasElement, Set<string>>();
/** How each canvas asked for its context. */
const asked = new Map<HTMLCanvasElement, unknown>();
/** What each canvas was cut to its edge with: the brush and its strength. */
const cuts: { brush: unknown; alpha: unknown }[] = [];
/** The canvases that had a running stitch drawn on them. */
const sewn = new Set<HTMLCanvasElement>();

beforeAll(() => {
  // A canvas that measures by the letter, and keeps what is written on it.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement, ...[, options]: unknown[]) {
    asked.set(this, options);
    const note = (text: string, width: number, y: number) => lines.push({ text, width, y, size, canvas: this });
    const stitch = () => sewn.add(this);
    let size = 10;
    const state: Record<string | symbol, unknown> = { fillStyle: "#000", globalAlpha: 1, globalCompositeOperation: "source-over" };
    const nothing: unknown = new Proxy(function () {}, { get: () => nothing, apply: () => nothing });
    const measure = (text: string) => ({ width: text.length * size * 0.6 });
    return new Proxy(
      {},
      {
        get: (_, key) =>
          key === "fill" && state.globalCompositeOperation === "destination-in"
            ? () => cuts.push({ brush: state.fillStyle, alpha: state.globalAlpha })
            : key === "measureText"
            ? measure
            : key === "fillText"
              ? (text: string, _: number, y: number) => note(text, measure(text).width, y)
              : key === "setLineDash"
                ? (dashes: number[]) => dashes.length && stitch()
                : nothing,
        set: (_, key, value) => {
          state[key] = value;
          if (key === "font") size = parseFloat(value);
          if (key === "fillStyle") filled.set(this, (filled.get(this) ?? new Set()).add(value));
          return true;
        },
      },
    ) as unknown as RenderingContext;
  } as typeof HTMLCanvasElement.prototype.getContext);
  vi.spyOn(window, "getComputedStyle").mockReturnValue({ getPropertyValue: (name: string) => name } as unknown as CSSStyleDeclaration);
});

const TITLE = "The long way home, and everything that grew beside it in May";

describe("painting a book's labels", () => {
  it("lets the page breathe between the cover and the spine, so that neither is painted on top of the other's time", async () => {
    let breathed = false;
    const after = new Map<HTMLCanvasElement, boolean>();
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
    const painted = spy.getMockImplementation()!;
    spy.mockImplementation(function (this: HTMLCanvasElement, ...rest: unknown[]) {
      after.set(this, breathed);
      return (painted as (...args: unknown[]) => RenderingContext).apply(this, rest);
    } as typeof painted);
    setTimeout(() => (breathed = true));
    const { cover, spine } = await paintLabels("linen", "", 0.18);
    spy.mockImplementation(painted);
    expect(after.get(cover)).toBe(false);
    expect(after.get(spine)).toBe(true);
  });
});

describe.each(MODELS)("the labels of %s", (model) => {
  it("hold a title of sixty characters, on the cover whole", async () => {
    expect(TITLE).toHaveLength(60);
    lines.length = 0;
    const { spine, cover } = await paintLabels(model, TITLE, 0.18);
    const onCover = lines.filter((line) => line.canvas === cover);
    expect(onCover.map((line) => line.text).join(" ")).toBe(TITLE);
    expect(onCover.length).toBeLessThanOrEqual(3);
    for (const line of onCover) expect(line.width).toBeLessThan(cover.width * 0.86);
    // Along the spine, where it may be cut short.
    const onSpine = lines.filter((line) => line.canvas === spine);
    expect(onSpine.length).toBeLessThanOrEqual(2);
    for (const line of onSpine) expect(line.width).toBeLessThan(spine.height * 0.9);
  });

  // A book's unit is drawn 900 pixels wide in its label, and about 137 on a laptop's shelf.
  it.each([
    ["a laptop", 0.2],
    ["a phone, whose books stand thicker", 0.28],
  ])("set a spine's title in letters to be read on %s: twenty characters whole, none under 11 px there", async (_, usual) => {
    const { thickness, spine } = DESCRIPTIONS[model];
    const title = "A walk along the sea";
    expect(title).toHaveLength(20);
    lines.length = 0;
    const painted = await paintLabels(model, title, ((usual * thickness) / SCALE) * spine.share);
    const onSpine = lines.filter((line) => line.canvas === painted.spine);
    expect(onSpine.map((line) => line.text).join(" ")).toBe(title);
    for (const line of onSpine) expect(line.size * (137 / 900)).toBeGreaterThanOrEqual(11);
  });

  it("set the longest title on a spine no smaller, cutting it short instead", async () => {
    lines.length = 0;
    const { spine } = await paintLabels(model, TITLE, (0.2 * DESCRIPTIONS[model].thickness * DESCRIPTIONS[model].spine.share) / SCALE);
    const onSpine = lines.filter((line) => line.canvas === spine);
    for (const line of onSpine) expect(line.size * (137 / 900)).toBeGreaterThanOrEqual(11);
    expect(onSpine.at(-1)!.text.endsWith("\u2026")).toBe(true);
  });

  it("keep their letters inside the curve of an oval", async () => {
    if (DESCRIPTIONS[model].shape !== "oval") return;
    lines.length = 0;
    const { cover } = await paintLabels(model, TITLE, 0.18);
    const [a, b] = [cover.width / 2, cover.height / 2];
    const onCover = lines.filter((line) => line.canvas === cover);
    expect(onCover.length).toBeGreaterThan(0);
    for (const line of onCover) {
      // A line reaches this far above and below its middle.
      const tall = (onCover.length > 1 ? Math.abs(onCover[1].y - onCover[0].y) : 0.2 * cover.height) / 2;
      const far = (Math.abs(line.y - b) + tall * 0.6) / b;
      expect(line.width / 2).toBeLessThan(a * Math.sqrt(1 - far * far) * 0.96);
    }
  });

  it("show the marbled paper along the spine of the Marbled book, and of no other", async () => {
    const { spine } = await paintLabels(model, "", 0.2);
    expect(filled.get(spine)?.has("--color-sky") ?? false).toBe(model === "marbled");
  });

  it("are sewn only where they are patches of cloth", async () => {
    const { cover, spine } = await paintLabels(model, "", 0.18);
    const patch = DESCRIPTIONS[model].shape === "patch" || DESCRIPTIONS[model].shape === "quilt";
    expect([sewn.has(cover), sewn.has(spine)]).toEqual([patch, patch]);
  });

  it("are painted where the processor keeps them, to be handed on without a wait for the graphics card", async () => {
    const { cover, spine } = await paintLabels(model, "", 0.18);
    for (const canvas of [cover, spine]) expect(asked.get(canvas)).toEqual({ willReadFrequently: true });
  });

  it("are cut to their edge with a solid brush, which leaves what is inside as it was painted", async () => {
    cuts.length = 0;
    await paintLabels(model, "", 0.18);
    expect(cuts.length).toBeGreaterThanOrEqual(2);
    for (const cut of cuts) expect(cut).toEqual({ brush: "#000", alpha: 1 });
  });

  it("are as large as the description says", async () => {
    const { cover, spine } = await paintLabels(model, "", 0.18);
    const { label, spine: along } = DESCRIPTIONS[model];
    expect(cover.width / cover.height).toBeCloseTo(label.width / label.height, 2);
    expect(spine.width / spine.height).toBeCloseTo(0.18 / along.length, 2);
  });
});
