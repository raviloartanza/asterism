// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Cutout } from "@/book/types";
import { serveCutouts } from "@/page/cutouts";
import { StickerCatalogue } from "./sticker-catalogue";

vi.mock("@/page/photos", async (original) => ({
  ...(await original<typeof import("@/page/photos")>()),
  holdPhotos: async () => ({ of: () => null, release: () => {} }),
}));

const cutout = (id: string, name: string): Cutout => ({
  id,
  bookId: "book",
  photo: "p",
  line: [
    [100, 100],
    [500, 100],
    [500, 400],
    [100, 400],
  ],
  name,
  kept: true,
  added: 1,
});

const handlers = () => ({
  onPut: vi.fn(),
  onLetGo: vi.fn(() => false as const),
  onRename: vi.fn(),
  onTakeOut: vi.fn(),
  onChoosePhoto: vi.fn(),
});

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(160);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(120);
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduce") })) as typeof window.matchMedia;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the catalogue of stickers", () => {
  it("says how to cut one out where My stickers is empty, and leads to the photos", () => {
    const with_ = handlers();
    render(<StickerCatalogue mine={[]} touch={false} {...with_} />);
    expect(screen.getByRole("heading", { name: "My stickers" })).toBeTruthy();
    expect(screen.getByText("Cut one out of a photo: choose the photo, then Cut out.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Choose a photo" }));
    expect(with_.onChoosePhoto).toHaveBeenCalled();
  });

  it("names every sticker, in the order given, and says how one is placed", () => {
    serveCutouts(() => undefined);
    render(<StickerCatalogue mine={[cutout("b", "Bird"), cutout("a", "Leaf")]} touch {...handlers()} />);
    expect(screen.getAllByRole("button", { name: /on the page$/ }).map((one) => one.getAttribute("aria-label"))).toEqual([
      "Put Bird on the page",
      "Put Leaf on the page",
    ]);
    expect(screen.getByText("Tap a sticker to put it on the page.")).toBeTruthy();
  });

  it("paints a sticker only once its tile comes near, one a frame, so that a full sheet opens at once", () => {
    const near: ((entries: { isIntersecting: boolean }[]) => void)[] = [];
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(private tell: (entries: { isIntersecting: boolean }[]) => void) {}
        observe() {
          near.push(this.tell);
        }
        disconnect() {}
      },
    );
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    serveCutouts(() => undefined);
    const three = [cutout("b", "Bird"), cutout("a", "Leaf"), cutout("c", "Pot")];
    const view = render(<StickerCatalogue mine={three} touch={false} {...handlers()} />);
    const painted = () => view.container.querySelectorAll(".sheet-art[data-unit]").length;
    const frame = () => act(() => void frames.splice(0).forEach((run) => run(0)));
    frame();
    expect(painted()).toBe(0);
    act(() => near.slice(0, 2).forEach((tell) => tell([{ isIntersecting: true }])));
    frame();
    expect(painted()).toBe(1);
    frame();
    expect(painted()).toBe(2);
    frame();
    expect(painted()).toBe(2);
  });

  it("paints the rest one at a time while there is nothing else to do, so that a scroll finds them there", () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    const idle: (() => void)[] = [];
    vi.stubGlobal("requestIdleCallback", (work: () => void) => idle.push(work));
    vi.stubGlobal("cancelIdleCallback", () => {});
    serveCutouts(() => undefined);
    const view = render(<StickerCatalogue mine={[cutout("b", "Bird"), cutout("a", "Leaf")]} touch={false} {...handlers()} />);
    const painted = () => view.container.querySelectorAll(".sheet-art[data-unit]").length;
    const whenIdle = () => act(() => void idle.splice(0).forEach((work) => work()));
    expect(painted()).toBe(0);
    whenIdle();
    expect(painted()).toBe(1);
    whenIdle();
    expect(painted()).toBe(2);
  });

  it("paints the rest in time where a browser cannot say when it is idle", () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("requestIdleCallback", undefined);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    serveCutouts(() => undefined);
    const view = render(<StickerCatalogue mine={[cutout("b", "Bird"), cutout("a", "Leaf")]} touch={false} {...handlers()} />);
    act(() => void vi.advanceTimersByTime(1000));
    expect(view.container.querySelectorAll(".sheet-art[data-unit]")).toHaveLength(2);
  });

  it("puts one on the page at a press", async () => {
    const with_ = handlers();
    render(<StickerCatalogue mine={[cutout("b", "Bird")]} touch={false} {...with_} />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Put Bird on the page" }));
    expect(with_.onPut).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }), expect.anything());
  });

  it("renames, and takes out of My stickers", () => {
    const with_ = handlers();
    render(<StickerCatalogue mine={[cutout("b", "Bird")]} touch={false} {...with_} />);
    fireEvent.click(screen.getByRole("button", { name: "Rename or take out Bird" }));
    const field = screen.getByRole("textbox", { name: "Name" });
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: "Heron" } });
    expect(with_.onRename).toHaveBeenCalledWith("b", "Heron", expect.any(Object));
    fireEvent.click(screen.getByRole("button", { name: "Take out of My stickers" }));
    expect(with_.onTakeOut).toHaveBeenCalledWith("b");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("hands the keyboard on when a sticker is taken out", async () => {
    function Two() {
      const [mine, setMine] = useState([cutout("b", "Bird"), cutout("a", "Leaf")]);
      return <StickerCatalogue mine={mine} touch={false} {...handlers()} onTakeOut={(id) => setMine((all) => all.filter((one) => one.id !== id))} />;
    }
    render(<Two />);
    const takeOut = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name: `Rename or take out ${name}` }));
      fireEvent.click(screen.getByRole("button", { name: "Take out of My stickers" }));
    };
    takeOut("Bird");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Put Leaf on the page" })));
    takeOut("Leaf");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Choose a photo" })));
  });

  it("closes the naming on Escape, and does not let the key close the catalogue", () => {
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <StickerCatalogue mine={[cutout("b", "Bird")]} touch={false} {...handlers()} />
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Rename or take out Bird" }));
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(outer).not.toHaveBeenCalled();
  });
});
