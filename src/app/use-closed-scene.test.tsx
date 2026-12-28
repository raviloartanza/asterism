// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Scene } from "@/scene";
import type { ClosedBookHandle } from "@/cover/closed-book";
import { useClosedScene } from "./use-closed-scene";

/** What the scene and the cover were asked to do, in the order they were asked. */
let log: string[] = [];
let reduced = false;
let touch = false;

/** The cover: its figure is gold once the wave has run, or as the book keeps it. */
let gold = false;
const sheet = (title: string) => ({ title, gold }) as unknown as HTMLCanvasElement;
const frame = document.createElement("span");
document.body.append(document.createElement("div"));
document.body.firstElementChild!.append(frame);
const cover = {
  current: {
    frame: () => frame,
    gold: (title: string) => sheet(title),
    lettering: () => Promise.resolve(),
    holds: () => gold,
    stands: (on: boolean, fade?: boolean) => log.push(on ? `stands ${gold ? "gold" : "blind"}${fade ? " faded" : ""}` : "drawn"),
  } as unknown as ClosedBookHandle,
};

let stood: () => void;
function fakeScene() {
  return {
    backend: "webgl2",
    stand: vi.fn(() => {
      log.push("stand");
      return new Promise<void>((resolve) => (stood = resolve));
    }),
    dress: vi.fn((made: unknown) => log.push(`dress ${JSON.stringify(made)}`)),
    light: vi.fn(() => log.push("light")),
    tilt: vi.fn(() => log.push("tilt")),
    sway: vi.fn(() => log.push("sway")),
  } as unknown as Scene;
}

const atRest = { here: true, figured: false, title: "", figure: null };
type Props = { scene: Scene | null; here: boolean; figured: boolean; title: string; figure: null };
async function mount(props: Partial<Props>) {
  const hook = renderHook((now: Props) => useClosedScene(now.scene, cover, now), {
    initialProps: { scene: null, ...atRest, ...props },
  });
  // The lettering is awaited before anything is drawn with it.
  await act(async () => {});
  return hook;
}
const settle = () =>
  act(async () => {
    stood?.();
  });
const move = (x = 100, y = 80) =>
  window.dispatchEvent(new MouseEvent("pointermove", { clientX: x, clientY: y }));

beforeEach(() => {
  log = [];
  gold = false;
  reduced = false;
  touch = false;
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduced") ? reduced : query.includes("hover: none") ? touch : false,
  })) as typeof window.matchMedia;
});
afterEach(cleanup);

describe("the 3D book taking the drawing's place", () => {
  it("stands over the drawing of an unopened book, blind, and only then is it told so", async () => {
    await mount({ scene: fakeScene() });
    expect(log).toEqual(['dress {"title":"","gold":false}', "stand"]);
    await settle();
    expect(log.at(-1)).toBe("stands blind faded");
  });

  it("has a figure already gold in its material before it is shown, when it arrives after", async () => {
    gold = true;
    await mount({ scene: fakeScene(), figured: true, title: "Summer" });
    expect(log[0]).toBe('dress {"title":"Summer","gold":true}');
    await settle();
    expect(log.at(-1)).toBe("stands gold faded");
  });

  it("takes the figure into its material as the wave ends, and lets the drawn one go in the same task", async () => {
    const scene = fakeScene();
    const hook = await mount({ scene });
    await settle();
    log = [];
    let end!: () => void;
    hook.result.current.gilded(new Promise<void>((resolve) => (end = resolve)));
    expect(log).toEqual([]);
    await act(async () => {
      gold = true;
      end();
    });
    expect(log).toEqual(['dress {"title":"","gold":true}', "stands gold"]);
  });

  it("changes nothing but the sheet of gold when the title changes", async () => {
    gold = true;
    const scene = fakeScene();
    const hook = await mount({ scene, figured: true, title: "A" });
    await settle();
    log = [];
    await act(async () => hook.rerender({ scene, ...atRest, figured: true, title: "Ab" }));
    expect(log).toEqual(['dress {"title":"Ab","gold":true}', "stands gold"]);
  });

  it("gives the drawing back when the graphics are lost", async () => {
    const scene = fakeScene();
    const hook = await mount({ scene });
    await settle();
    log = [];
    hook.rerender({ scene: null, ...atRest });
    expect(log).toEqual(["drawn"]);
    move();
    expect(log).toEqual(["drawn"]);
  });

  it("comes back to stand on the closed book as the open one is closed, and not while it opens", async () => {
    gold = true;
    const scene = fakeScene();
    const hook = await mount({ scene, here: false, figured: true });
    expect(log).toEqual([]);
    await act(async () => hook.rerender({ scene, ...atRest, figured: true }));
    expect(log).toContain("stand");
  });
});

describe("what answers the pointer", () => {
  it("is let go level as an opening begins, so that the light waited with lies along its leaves", async () => {
    gold = true;
    const scene = fakeScene();
    const hook = await mount({ scene, figured: true });
    await settle();
    move(900, 80);
    log = [];
    await act(async () => hook.rerender({ scene, ...atRest, figured: true, here: false }));
    expect(log).toEqual(["light"]);
    expect(scene.light).toHaveBeenLastCalledWith(0, 0);
  });

  it("is the light alone while the book holds still for its stars", async () => {
    await mount({ scene: fakeScene() });
    await settle();
    log = [];
    move();
    expect(log).toEqual(["light"]);
  });

  it("is the book itself once it has gold", async () => {
    gold = true;
    await mount({ scene: fakeScene(), figured: true });
    await settle();
    log = [];
    move();
    expect(log).toEqual(["tilt"]);
  });

  it("is the light alone under reduced motion", async () => {
    reduced = true;
    gold = true;
    await mount({ scene: fakeScene(), figured: true });
    await settle();
    log = [];
    move();
    expect(log).toEqual(["light"]);
  });

  it("is nothing while the open book is over it", async () => {
    const scene = fakeScene();
    const hook = await mount({ scene });
    await settle();
    log = [];
    hook.rerender({ scene, ...atRest, here: false });
    move();
    expect(log).toEqual([]);
  });

  it("follows a finger dragged beside it by its touches, and leaves the drag to the page", async () => {
    touch = true;
    gold = true;
    await mount({ scene: fakeScene(), figured: true });
    await settle();
    log = [];
    const drag = new Event("touchmove", { cancelable: true });
    Object.defineProperty(drag, "touches", { value: [{ clientX: 40, clientY: 60 }] });
    window.dispatchEvent(drag);
    // The pointer events of the same finger say nothing more, and a tap is not spent on it.
    const same = new MouseEvent("pointermove", { clientX: 40, clientY: 60 });
    Object.defineProperty(same, "pointerType", { value: "touch" });
    window.dispatchEvent(same);
    expect(log).toEqual(["tilt"]);
    expect(drag.defaultPrevented).toBe(false);
  });

  it("sways the book once on arriving where there is only touch", async () => {
    touch = true;
    gold = true;
    const scene = fakeScene();
    const hook = await mount({ scene, figured: true });
    await settle();
    expect(log.filter((line) => line === "sway")).toHaveLength(1);
    await act(async () => hook.rerender({ scene, ...atRest, here: false, figured: true }));
    await act(async () => hook.rerender({ scene, ...atRest, figured: true }));
    await settle();
    expect(log.filter((line) => line === "sway")).toHaveLength(1);
  });
});
