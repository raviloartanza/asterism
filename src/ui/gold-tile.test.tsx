// @vitest-environment jsdom
// The one filled gold tile of a group (DESIGN.md, Interface Components: Gold in the interface).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GoldTile } from "./gold-tile";

/** Where each piece lies, as a browser would measure it: by its place among its siblings. */
beforeAll(() => {
  const at = (element: HTMLElement) => [...element.parentElement!.children].indexOf(element);
  Object.defineProperties(HTMLElement.prototype, {
    offsetLeft: { configurable: true, get() { return 0; } },
    offsetTop: { configurable: true, get() { return at(this) * 40; } },
    offsetWidth: { configurable: true, get() { return 44; } },
    offsetHeight: { configurable: true, get() { return 40; } },
  });
});
afterEach(cleanup);

const group = (on: string | null) => (
  <div data-testid="group">
    <GoldTile />
    {["stickers", "photos"].map((name) => (
      <button key={name} type="button" className="rail-piece" aria-pressed={on === name}>
        {name}
      </button>
    ))}
  </div>
);
const tile = () => screen.getByTestId("group").querySelector<HTMLElement>(".gold-tile")!;
const settle = () => new Promise((done) => setTimeout(done, 0));

describe("the gold tile", () => {
  it("lies under the piece in use, and under none where none is", async () => {
    const { rerender } = render(group("photos"));
    expect([tile().hasAttribute("data-on"), tile().style.translate, tile().style.height]).toEqual([true, "0px 80px", "40px"]);
    expect(screen.getByTestId("group").hasAttribute("data-tiled")).toBe(true);
    rerender(group(null));
    await settle();
    expect(tile().hasAttribute("data-on")).toBe(false);
  });

  it("glides to the next piece in use, and is laid without a glide where it was away", async () => {
    const played: Keyframe[][] = [];
    const animate = vi.fn((frames: Keyframe[]) => (played.push(frames), {} as Animation));
    Element.prototype.animate = animate as never;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const { rerender } = render(group(null));
    rerender(group("stickers"));
    await settle();
    expect(animate).not.toHaveBeenCalled();
    rerender(group("photos"));
    await settle();
    expect(animate).toHaveBeenCalledTimes(1);
    expect(played[0].at(-1)).toMatchObject({ translate: "0px 80px" });
    // Moved by its transform alone: its size is the piece's from the start, and no frame lays out.
    for (const frame of played[0]) expect(Object.keys(frame).filter((key) => key === "width" || key === "height")).toEqual([]);
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).animate;
  });

  it("does not fly across a group that is out of sight: it is there when the group is seen", async () => {
    const animate = vi.fn(() => ({}) as Animation);
    Element.prototype.animate = animate as never;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const { rerender } = render(group("stickers"));
    await settle();
    let seen = false;
    // Laid out all along, as the piece of a folded panel is: only not seen.
    HTMLElement.prototype.checkVisibility = (options?: { visibilityProperty?: boolean }) => !options?.visibilityProperty || seen;
    rerender(group("photos"));
    await settle();
    expect(animate).not.toHaveBeenCalled();
    // It stays under the piece in use all the same, for the group to be seen with.
    expect([tile().hasAttribute("data-on"), tile().style.translate]).toEqual([true, "0px 80px"]);
    seen = true;
    rerender(group("stickers"));
    await settle();
    expect(animate).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).animate;
    delete (HTMLElement.prototype as Partial<HTMLElement>).checkVisibility;
  });

  // A piece that comes into a dock begins after the first quarter of the change, so that it does
  // not show through what is going (DESIGN.md, the dock): the tile under it comes no sooner.
  it("comes no sooner than the piece it lies under, where that piece has just come", async () => {
    const played: Keyframe[][] = [];
    Element.prototype.animate = vi.fn((frames: Keyframe[]) => (played.push(frames), {} as Animation)) as never;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const dock = (name: string, on: boolean) => (
      <div data-testid="group">
        <GoldTile anchored />
        <button key={name} type="button" aria-pressed={on}>
          {name}
        </button>
      </div>
    );
    const { rerender } = render(dock("write", false));
    rerender(dock("write", true));
    await settle();
    // A press on a piece that stands there is answered at once.
    expect(played).toHaveLength(0);
    rerender(dock("write", false));
    await settle();
    rerender(dock("pen", true));
    await settle();
    expect(played).toEqual([[{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }]]);
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).animate;
  });

  it("goes from where it was seen in an upright group, which holds the middle of its right edge", async () => {
    const played: Keyframe[][] = [];
    Element.prototype.animate = vi.fn((frames: Keyframe[]) => (played.push(frames), {} as Animation)) as never;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const dock = (name: string) => (
      <div data-testid="group" style={{ flexDirection: "column" }}>
        <GoldTile anchored />
        <button key={name} type="button" aria-pressed>
          {name}
        </button>
      </div>
    );
    const { rerender } = render(dock("select"));
    const group = screen.getByTestId("group");
    // Its right edge stays at 400 px and its middle at 140 px.
    let [width, height] = [100, 80];
    Object.defineProperty(group, "offsetWidth", { configurable: true, get: () => width });
    Object.defineProperty(group, "offsetHeight", { configurable: true, get: () => height });
    tile().getBoundingClientRect = () => {
      const [x, y] = tile().style.translate.split(" ").map((n) => parseFloat(n));
      return { left: 400 - width + x, top: 140 - height / 2 + y, width: 44, height: 40 } as DOMRect;
    };
    group.setAttribute("data-state", "rest");
    await settle();
    played.length = 0;
    [width, height] = [200, 120];
    rerender(dock("pen"));
    await settle();
    expect(played).toHaveLength(1);
    expect(played[0][0]).toMatchObject({ translate: "100px 60px" });
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).animate;
  });

  it("goes from where it was seen in a group that holds the middle of its lower edge, in that group's time", async () => {
    const played: { frames: Keyframe[]; how: KeyframeAnimationOptions }[] = [];
    Element.prototype.animate = vi.fn((frames: Keyframe[], how: KeyframeAnimationOptions) => (played.push({ frames, how }), {} as Animation)) as never;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const root = document.documentElement.style;
    root.setProperty("--duration-glide", "200ms");
    root.setProperty("--duration-panel-open", "240ms");
    // One piece in use gives way to another that lies at the same place in a group made wider:
    // the group is centred, so its left edge, and with it the place, moves on the screen.
    const dock = (name: string) => (
      <div data-testid="group">
        <GoldTile anchored />
        <button key={name} type="button" aria-pressed>
          {name}
        </button>
      </div>
    );
    const { rerender } = render(dock("select"));
    const group = screen.getByTestId("group");
    let [left, width] = [200, 300];
    Object.defineProperty(group, "offsetWidth", { configurable: true, get: () => width });
    tile().getBoundingClientRect = () => {
      const [x, y] = tile().style.translate.split(" ").map((n) => parseFloat(n));
      return { left: left + x, top: y, width: 44, height: 40 } as DOMRect;
    };
    // Seen once at its size.
    group.setAttribute("data-state", "rest");
    await settle();
    played.length = 0;
    [left, width] = [100, 500];
    rerender(dock("pen"));
    await settle();
    expect(played).toHaveLength(1);
    // From where it was seen, 100 px to the right of where it is laid, to its place.
    expect(played[0].frames[0]).toMatchObject({ translate: "100px 40px" });
    expect(played[0].frames.at(-1)).toMatchObject({ translate: "0px 40px" });
    expect(played[0].how.duration).toBe(240);
    // Where nothing is in use any more, what fades stays where it was seen.
    [left, width] = [150, 400];
    group.querySelector("button")!.setAttribute("aria-pressed", "false");
    await settle();
    expect([tile().hasAttribute("data-on"), tile().style.translate]).toEqual([false, "-50px 40px"]);
    root.removeProperty("--duration-glide");
    root.removeProperty("--duration-panel-open");
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).animate;
  });
});
