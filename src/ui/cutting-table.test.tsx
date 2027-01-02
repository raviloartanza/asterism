// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Photo } from "@/book/types";
import { CuttingTable } from "./cutting-table";

const decoded = { image: {} as ImageBitmap, scale: 1 };
vi.mock("@/page/photos", async (original) => ({
  ...(await original<typeof import("@/page/photos")>()),
  holdPhotos: async () => ({ of: () => decoded, release: () => {} }),
}));

/** A photo shown whole: 800 by 600 of its pixels, 400 page units wide. */
const item: Photo = {
  id: "one",
  kind: "photo",
  photo: "p",
  x: 540,
  y: 700,
  width: 400,
  height: 300,
  tilt: 0,
  crop: { x: 0, y: 0, width: 800, height: 600 },
  mount: "none",
  seed: 1,
  description: "",
};

/** Takes every call a canvas is asked for, and does nothing. */
const context = () =>
  new Proxy({} as Record<string, unknown>, {
    get: (held, name: string) => (held[name] ??= name === "drawImage" ? drawn : vi.fn(() => ({ addColorStop: () => {} }))),
    set: (held, name: string, value) => ((held[name] = value), true),
  });

/** Every picture any canvas is given. */
const drawn = vi.fn();

const onUse = vi.fn<(line: readonly (readonly [number, number])[]) => HTMLElement | null>(() => null);
const onClose = vi.fn();

beforeEach(() => {
  onUse.mockClear();
  onClose.mockClear();
  vi.stubGlobal("Path2D", class { moveTo() {} lineTo() {} closePath() {} rect() {} quadraticCurveTo() {} });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("requestAnimationFrame", () => 1);
  HTMLElement.prototype.setPointerCapture = () => {};
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(context as never);
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  // A table 880 by 776: the crop is laid 1 screen pixel to 1 photo pixel, from 40, 88.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 880, 776));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function shown() {
  const view = render(<CuttingTable item={item} seen={{ x: 200, y: 200, width: 200, tilt: 0 }} onUse={onUse} onClose={onClose} />);
  await act(async () => {});
  return view.container.querySelector(".cutting-table")!;
}

const pointer = (table: Element, type: string, x: number, y: number, extra: object = {}) =>
  fireEvent(table, Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }), { pointerId: 1, pointerType: "mouse", ...extra }));

/** A press, a drag through the points given, and the lift. */
function stroke(table: Element, points: [number, number][]) {
  const [[x, y], ...rest] = points;
  pointer(table, "pointerdown", x, y);
  for (const [u, v] of rest) for (let step = 0; step < 12; step++) pointer(table, "pointermove", u, v);
  const [u, v] = points[points.length - 1];
  pointer(table, "pointerup", u, v);
}

const said = () => screen.getByRole("status").textContent;
const button = (name: string) => screen.queryByRole("button", { name });
const ROUND: [number, number][] = [[140, 140], [440, 140], [440, 440], [140, 440]];

describe("the cutting table", () => {
  it("asks for a line, and offers only a way out", async () => {
    await shown();
    expect(said()).toBe("Draw round what you want to keep.");
    expect(button("Cancel")).not.toBeNull();
    expect(button("Close it")).toBeNull();
    expect(button("Use it")).toBeNull();
    expect(button("Again")).toBeNull();
  });

  it("shows the photo once it is decoded, though a frame was drawn before", async () => {
    // A frame as soon as it is asked for: before the picture is there.
    vi.stubGlobal("requestAnimationFrame", (draw: FrameRequestCallback) => (draw(0), 0));
    drawn.mockClear();
    await shown();
    expect(drawn).toHaveBeenCalledWith(decoded.image, 0, 0, 800, 600, 40, 88, 800, 600);
  });

  it("lets a line wait where the hand lifts, and goes on from its end", async () => {
    const table = await shown();
    stroke(table, ROUND.slice(0, 3));
    expect(said()).toBe("Go on from the end of the line, or close it.");
    expect(button("Close it")).not.toBeNull();
    expect(button("Again")).not.toBeNull();

    stroke(table, [[140, 140], [600, 600]]);
    expect(said()).toBe("Go on from the end of the line.");
    stroke(table, [[440, 440], [140, 440]]);
    expect(said()).toBe("Go on from the end of the line, or close it.");
  });

  it("closes the line, shows the piece, and gives the line in the photo's pixels", async () => {
    const table = await shown();
    stroke(table, ROUND);
    fireEvent.click(button("Close it")!);
    expect(said()).toBe("This is your sticker.");
    fireEvent.click(button("Use it")!);
    expect(onUse).toHaveBeenCalledTimes(1);
    const line = onUse.mock.calls[0][0];
    expect(line.length).toBeGreaterThan(3);
    // 40 px of margin on the table: 140 there is 100 of the photo's.
    const xs = line.map(([x]) => x);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(95);
    expect(Math.min(...xs)).toBeLessThan(130);
    expect(Math.max(...xs)).toBeGreaterThan(380);
    expect(Math.max(...xs)).toBeLessThanOrEqual(405);
    expect(onClose).toHaveBeenCalled();
  });

  it("shuts the line by itself where the hand comes back to its start", async () => {
    const table = await shown();
    stroke(table, [...ROUND, [140, 140]]);
    expect(said()).toBe("This is your sticker.");
  });

  it("keeps a line that runs off the photo inside it", async () => {
    const table = await shown();
    stroke(table, [[140, 140], [2000, 140], [2000, 2000], [-50, 2000]]);
    fireEvent.click(button("Close it")!);
    fireEvent.click(button("Use it")!);
    for (const [x, y] of onUse.mock.calls[0][0]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(800);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(600);
    }
  });

  it("does not cut what is too small, and says what to draw", async () => {
    const table = await shown();
    stroke(table, [[140, 140], [160, 140], [160, 158]]);
    fireEvent.click(button("Close it")!);
    expect(said()).toBe("Draw round something larger.");
    expect(button("Use it")).toBeNull();
    expect(button("Close it")).toBeNull();
  });

  it("starts anew with Again", async () => {
    const table = await shown();
    stroke(table, ROUND);
    fireEvent.click(button("Close it")!);
    fireEvent.click(button("Again")!);
    expect(said()).toBe("Draw round what you want to keep.");
    expect(button("Use it")).toBeNull();
  });

  it("keeps the keyboard inside when the button that had it goes", async () => {
    const table = await shown();
    stroke(table, ROUND.slice(0, 3));
    button("Again")!.focus();
    fireEvent.click(button("Again")!);
    expect(document.activeElement).toBe(button("Cancel"));
    stroke(table, [[140, 140], [160, 140], [160, 158]]);
    button("Close it")!.focus();
    fireEvent.click(button("Close it")!);
    expect(document.activeElement).toBe(button("Cancel"));
  });

  it("shows no layer it has nothing on: each is composited anew for every frame", async () => {
    const table = await shown();
    const on = () => [...table.querySelectorAll("canvas:not([hidden])")].map((canvas) => canvas.className.split(" ")[0]);
    expect(on()).toEqual(["cutting-photo"]);
    stroke(table, ROUND.slice(0, 3));
    expect(on()).toEqual(["cutting-photo", "cutting-ink"]);
    fireEvent.click(button("Close it")!);
    expect(on()).toEqual(["cutting-photo", "cutting-dim", "cutting-piece"]);
    fireEvent.click(button("Again")!);
    expect(on()).toEqual(["cutting-photo"]);
  });

  it("takes back the stroke a first finger had only begun when a second comes to enlarge", async () => {
    const table = await shown();
    pointer(table, "pointerdown", 140, 140, { pointerType: "touch" });
    pointer(table, "pointerdown", 400, 400, { pointerType: "touch", pointerId: 2 });
    pointer(table, "pointerup", 140, 140, { pointerType: "touch" });
    pointer(table, "pointerup", 400, 400, { pointerType: "touch", pointerId: 2 });
    expect(said()).toBe("Draw round what you want to keep.");
    expect(button("Close it")).toBeNull();
  });

  it("keeps the keys and the pointer from the book behind it: no turn, no undo", async () => {
    const heard = vi.fn();
    window.addEventListener("keydown", heard);
    await shown();
    const table = screen.getByRole("dialog", { hidden: true });
    fireEvent.keyDown(table, { key: "z", ctrlKey: true });
    fireEvent.keyDown(table, { key: "ArrowRight" });
    window.removeEventListener("keydown", heard);
    expect(heard).not.toHaveBeenCalled();
    // What the book takes a swipe from, it does not take one from inside these.
    expect(table.closest("[data-chrome]")).toBe(table);
    expect(table.hasAttribute("data-controls")).toBe(true);
  });

  it("leaves on Escape, cutting nothing", async () => {
    const table = await shown();
    stroke(table, ROUND);
    fireEvent(screen.getByRole("dialog", { hidden: true }), new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onUse).not.toHaveBeenCalled();
  });
});
