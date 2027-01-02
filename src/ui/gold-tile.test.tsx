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
});
