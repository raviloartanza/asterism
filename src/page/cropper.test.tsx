// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enlarged, newPhoto } from "@/book/photo";
import type { Photo } from "@/book/types";
import { Cropper } from "./cropper";
import { holdPhotos, servePhotos } from "./photos";

const natural = { width: 2048, height: 1536 };
/** Enlarged twice, so that the picture has room to be moved every way. */
const photo = (tilt = 0) => ({
  ...enlarged(newPhoto({ id: "p", photo: "f", natural, x: 540, y: 720, mount: "border", seed: 1 }), natural, 2),
  tilt,
});

beforeEach(() => void vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function open(item: Photo = photo()) {
  const [onChange, onDone, onCancel] = [vi.fn(), vi.fn(), vi.fn()];
  render(<Cropper item={item} natural={natural} ratio={null} scale={0.5} onChange={onChange} onDone={onDone} onCancel={onCancel} />);
  const stage = screen.getByRole("group", { name: /^Crop/ });
  const key = (name: string) => fireEvent.keyDown(stage, { key: name });
  const last = () => onChange.mock.lastCall![0] as Photo;
  return { item, stage, key, last, onChange, onDone, onCancel };
}

describe("the crop on the page", () => {
  // The page's print gives way to the crop at once: an empty frame in between would blink.
  it("shows the picture that is already decoded in the frame it appears in", async () => {
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as ReturnType<HTMLCanvasElement["getContext"]>);
    vi.stubGlobal("createImageBitmap", async () => ({ width: 1280, height: 960, close() {} }));
    servePhotos(async () => ({ blob: new Blob(), small: new Blob(), ...natural }), 1e9);
    (await holdPhotos([photo()], 0.5)).release();
    open();
    expect(drawImage).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll("canvas[data-drawn]")).toHaveLength(2);
    // Once the whole picture too has arrived; the next test has no photo store.
    (await holdPhotos([photo()], 1e6)).release();
    servePhotos(async () => null);
    vi.unstubAllGlobals();
  });

  it("takes the keyboard as it comes", () => {
    const { stage } = open();
    expect(document.activeElement).toBe(stage);
  });

  it("moves the picture under its frame by the arrows, 8 units a press", () => {
    const { item, key, last } = open();
    // The picture goes right, so the frame shows more of its left.
    key("ArrowRight");
    expect(last().crop.x).toBeCloseTo(item.crop.x - 8 / (item.width / item.crop.width), 0);
    expect([last().x, last().width]).toEqual([item.x, item.width]);
  });

  it("moves it along the screen's ways where the print is tilted", () => {
    const { item, key, last } = open(photo(90));
    // Turned a quarter, the screen's right is the picture's up.
    key("ArrowRight");
    expect(last().crop.x).toBe(item.crop.x);
    expect(last().crop.y).toBeGreaterThan(item.crop.y);
  });

  it("enlarges and brings back by plus and minus, and is done or given up by Enter and Escape", () => {
    const { item, key, last, onDone, onCancel } = open();
    key("+");
    expect(last().crop.width).toBeLessThan(item.crop.width);
    key("-");
    expect(Math.abs(last().crop.width - item.crop.width)).toBeLessThanOrEqual(1);
    key("Enter");
    expect(onDone).toHaveBeenCalledTimes(1);
    key("Escape");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("leaves out the handle of a side too short to hold it between its two corners", () => {
    const sides = () => [...document.querySelectorAll<HTMLElement>("[data-side]")].map((handle) => handle.dataset.side);
    open();
    expect(sides()).toHaveLength(8);
    cleanup();
    // At half a pixel to the unit: 200 by 100 pixels.
    open({ ...photo(), width: 400, height: 200 });
    expect(sides()).toEqual(["nw", "n", "ne", "se", "s", "sw"]);
    cleanup();
    open({ ...photo(), width: 120, height: 120 });
    expect(sides()).toEqual(["nw", "ne", "se", "sw"]);
  });

  it("is done by a press beside it, and not by one on its plate", () => {
    const { onDone } = open();
    const plate = document.body.appendChild(document.createElement("div"));
    plate.setAttribute("data-crop-plate", "");
    fireEvent.pointerDown(plate);
    expect(onDone).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    expect(onDone).toHaveBeenCalledTimes(1);
    plate.remove();
  });
});
