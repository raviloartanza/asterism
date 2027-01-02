// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDraw, type Draw } from "@/app/use-draw";
import { newBook } from "@/book/new";
import type { Drawing } from "@/book/types";
import { createBookStore, type BookStore } from "@/store/book-store";
import { PenSurface } from "./pen-surface";

// next/font is a step of the build; here a family name is enough.
vi.mock("./typefaces", () => ({ fontOf: () => "16px serif", loadTypeface: async () => true }));

/** The tools as the surface has them, as last rendered. */
const tools = {} as { draw: Draw };
let store: BookStore;

function Harness({ kept }: { kept?: unknown }) {
  const book = useSyncExternalStore(store.subscribe, store.book)!;
  const draw = useDraw({ store, kept, keep: () => {} });
  useLayoutEffect(() => {
    tools.draw = draw;
  });
  const live = useRef<HTMLCanvasElement>(null);
  return <PenSurface page={book.pages[0]} scale={0.5} density={1} draw={draw} under={live} over={live} />;
}

function open(kept?: unknown) {
  let next = 0;
  store = createBookStore();
  store.open(newBook({ title: "", now: 1, makeId: () => `id${next++}` }));
  render(<Harness kept={kept} />);
  const surface = document.querySelector<HTMLElement>("[data-draws]")!;
  surface.getBoundingClientRect = () => ({ left: 10, top: 20, width: 540, height: 720 }) as DOMRect;
  return surface;
}

type More = { pointerId?: number; pointerType?: string; button?: number; pressure?: number };
/** A pointer's word to the surface; jsdom has no PointerEvent of its own. */
function say(surface: HTMLElement, type: string, x: number, y: number, more: More = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x + 10, clientY: y + 20, button: more.button ?? 0 });
  for (const [key, value] of Object.entries({ pointerId: 1, pointerType: "mouse", pressure: 0.5, ...more })) {
    Object.defineProperty(event, key, { value });
  }
  act(() => void surface.dispatchEvent(event));
}
const line = (surface: HTMLElement, more: More = {}, y = 100) => {
  say(surface, "pointerdown", 100, y, more);
  say(surface, "pointermove", 150, y, more);
  say(surface, "pointerup", 200, y, more);
};
const drawn = () => store.book()!.pages[0].items as Drawing[];

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the hand on a page while Draw is in use", () => {
  it("makes a stroke of the tool in use, in page units, and keeps it as the hand lifts", () => {
    const surface = open();
    say(surface, "pointerdown", 100, 100);
    say(surface, "pointermove", 150, 100);
    expect(drawn()).toHaveLength(0);
    say(surface, "pointerup", 200, 100);
    expect(drawn()).toHaveLength(1);
    const [stroke] = drawn()[0].strokes;
    expect(stroke).toMatchObject({ tool: "pen", width: 8, colour: "paper-ink" });
    // On a page shown at half size, 100 px are 200 units, kept in tenths.
    expect(stroke.points.slice(0, 2)).toEqual([2000, 2000]);
    expect(stroke.points.slice(-3, -1)).toEqual([4000, 2000]);
    line(surface, {}, 200);
    expect(drawn()).toHaveLength(1);
    expect(drawn()[0].strokes).toHaveLength(2);
  });

  it("makes a dot of a tap, and nothing of another button", () => {
    const surface = open();
    line(surface, { button: 2 });
    expect(drawn()).toHaveLength(0);
    say(surface, "pointerdown", 100, 100);
    say(surface, "pointerup", 100, 100);
    expect(drawn()[0].strokes[0].points).toHaveLength(3);
  });

  it("takes a stroke just begun back when a second finger comes", () => {
    const surface = open();
    say(surface, "pointerdown", 100, 100, { pointerType: "touch", pointerId: 1 });
    say(surface, "pointermove", 120, 100, { pointerType: "touch", pointerId: 1 });
    say(surface, "pointerdown", 300, 300, { pointerType: "touch", pointerId: 2 });
    say(surface, "pointerup", 300, 300, { pointerType: "touch", pointerId: 2 });
    say(surface, "pointerup", 150, 100, { pointerType: "touch", pointerId: 1 });
    expect(drawn()).toHaveLength(0);
    line(surface, { pointerType: "touch", pointerId: 3 });
    expect(drawn()).toHaveLength(1);
  });

  it("lets no finger draw once a stylus has touched, until Done", () => {
    const surface = open();
    line(surface, { pointerType: "pen", pressure: 0.8 });
    line(surface, { pointerType: "touch", pointerId: 2 }, 200);
    expect(drawn()[0].strokes).toHaveLength(1);
    // A stylus says how hard it bears on.
    expect(drawn()[0].strokes[0].points[2]).toBe(80);
    // A mouse is no hand that rests.
    line(surface, {}, 250);
    expect(drawn()[0].strokes).toHaveLength(2);
    act(() => tools.draw.begin());
    line(surface, { pointerType: "touch", pointerId: 3 }, 300);
    expect(drawn().flatMap((one) => one.strokes)).toHaveLength(3);
  });

  it("rubs out with a stylus's other end", () => {
    const surface = open();
    line(surface);
    say(surface, "pointerdown", 150, 80, { pointerType: "pen", button: 5 });
    say(surface, "pointerup", 150, 120, { pointerType: "pen", button: 5 });
    expect(drawn()[0].strokes.at(-1)!.tool).toBe("eraser");
    expect(tools.draw.settings.tool).toBe("pen");
  });

  it("keeps nothing of a stroke the system takes away", () => {
    const surface = open();
    say(surface, "pointerdown", 100, 100, { pointerType: "touch" });
    say(surface, "pointermove", 150, 100, { pointerType: "touch" });
    say(surface, "pointercancel", 150, 100, { pointerType: "touch" });
    expect(drawn()).toHaveLength(0);
  });

  it("shows where the line will be by a ring as wide as it, and none to a finger", () => {
    const surface = open({ tool: "marker" });
    const ring = surface.querySelector<HTMLElement>(".pen-ring")!;
    say(surface, "pointermove", 100, 100);
    // 40 units on a page at half size.
    expect(ring.style.width).toBe("20px");
    expect(ring.style.translate).toBe("90px 90px");
    expect(ring.hidden).toBe(false);
    say(surface, "pointerdown", 100, 100, { pointerType: "touch" });
    expect(ring.hidden).toBe(true);
    say(surface, "pointerup", 100, 100, { pointerType: "touch" });
    cleanup();
    const thin = open({ widths: { pen: 4 } });
    say(thin, "pointermove", 100, 100);
    expect(thin.querySelector<HTMLElement>(".pen-ring")!.style.width).toBe("6px");
  });
});
