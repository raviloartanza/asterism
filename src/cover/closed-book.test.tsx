// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { constellationOf, COVER_STARS, FIGURE_MAX, NO_FIGURE, SQUARE, step } from "@/book/constellation";
import { ClosedBook, type ClosedBookHandle } from "./closed-book";
import type { Joining } from "./joining";

/** One CSS pixel to one of the cover's units, the cover at the window's corner. */
const COVER = { x: 0, y: 0, left: 0, top: 0, width: CLOSED_BOOK.width, height: CLOSED_BOOK.height } as DOMRect;
/** Where a star stands in the window, and so where a pointer is put to meet it. */
const at = (star: number) => ({
  clientX: CLOSED_BOOK.figure.x + (COVER_STARS[star].x * CLOSED_BOOK.figure.side) / SQUARE,
  clientY: CLOSED_BOOK.figure.y + (COVER_STARS[star].y * CLOSED_BOOK.figure.side) / SQUARE,
});

beforeEach(() => vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(COVER));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.figure;
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  delete (window as Partial<Window>).matchMedia;
});

function show({ title = "", gold = false, busy = false, inScene = undefined as (() => boolean) | undefined } = {}) {
  const onOpen = vi.fn();
  const onStar = vi.fn<(joining: Joining) => void>();
  const onFinish = vi.fn();
  const ref = createRef<ClosedBookHandle>();
  const view = render(
    <ClosedBook ref={ref} title={title} gold={gold} busy={busy} inScene={inScene} onOpen={onOpen} onStar={onStar} onFinish={onFinish} />,
  );
  const host = view.container.querySelector<HTMLElement>(".closed-book")!;
  const said = () => onStar.mock.calls.at(-1)?.[0];
  return { ...view, host, onOpen, onStar, onFinish, ref, said };
}

const star = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const stars = () => screen.getAllByRole<HTMLButtonElement>("button", { name: /^Star / });
const mark = (host: HTMLElement, at: number) => host.querySelector(`[data-star="${at}"]`)!;
const laid = (host: HTMLElement) => host.querySelectorAll("[data-laid] > :not(.leaving)");

/** Where a point of the figure's square stands in the window. */
const place = (x: number, y: number) => ({
  clientX: CLOSED_BOOK.figure.x + (x * CLOSED_BOOK.figure.side) / SQUARE,
  clientY: CLOSED_BOOK.figure.y + (y * CLOSED_BOOK.figure.side) / SQUARE,
});

const pointer = { pointerId: 1, isPrimary: true, button: 0, pointerType: "mouse" };
const down = (host: HTMLElement, where: { clientX: number; clientY: number }, more = {}) =>
  fireEvent.pointerDown(host, { ...pointer, ...where, ...more });
const move = (host: HTMLElement, where: { clientX: number; clientY: number }, more = {}) =>
  fireEvent.pointerMove(host, { ...pointer, ...where, ...more });
const up = (host: HTMLElement, where: { clientX: number; clientY: number }, more = {}) =>
  fireEvent.pointerUp(host, { ...pointer, ...where, ...more });
const tap = (host: HTMLElement, index: number) => {
  down(host, at(index));
  up(host, at(index));
};

describe("the unopened cover", () => {
  it("offers its sixteen stars as buttons, numbered and named by their places, with one stop for Tab", () => {
    show();
    expect(stars()).toHaveLength(16);
    expect(star("Star 1, upper left").tabIndex).toBe(0);
    expect(stars().filter((button) => button.tabIndex === 0)).toHaveLength(1);
    for (const [index, button] of stars().entries()) {
      expect(button.getAttribute("aria-label")).toMatch(
        new RegExp(`^Star ${index + 1}, (upper|middle|lower)( left| centre| right)?$`),
      );
    }
  });

  it("is drawn with its stars in the markup, before any script runs", () => {
    const { host } = show();
    expect(host.querySelectorAll(".cover-star")).toHaveLength(16);
    expect(mark(host, 0).getAttribute("data-at")).toBe(`${COVER_STARS[0].x},${COVER_STARS[0].y}`);
  });

  it("moves to the nearest star in the direction of an arrow key", () => {
    show();
    const first = star("Star 1, upper left");
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    // The fifth is nearer to the right of the first than the second is.
    expect(document.activeElement).toBe(star(/^Star 5,/));
    expect(star(/^Star 5,/).tabIndex).toBe(0);
    expect(first.tabIndex).toBe(-1);
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(first);
    // Nothing further that way: the focus stays.
    fireEvent.keyDown(first, { key: "ArrowUp" });
    expect(document.activeElement).toBe(first);
  });

  it("lets the star the keyboard stands on answer, with the thread to it", () => {
    const { host } = show();
    const thread = host.querySelector("[data-thread]")!;
    fireEvent.click(star(/^Star 1,/));
    act(() => star(/^Star 1,/).focus());
    // On the star it starts from there is nothing to run to.
    expect(thread.hasAttribute("data-taut")).toBe(false);
    fireEvent.keyDown(star(/^Star 1,/), { key: "ArrowRight" });
    expect(mark(host, 4).hasAttribute("data-near")).toBe(true);
    expect(thread.getAttribute("data-taut")).toBe("true");
    expect(Number(thread.getAttribute("x2"))).toBe(COVER_STARS[4].x);
    act(() => star(/^Star 5,/).blur());
    expect(mark(host, 4).hasAttribute("data-near")).toBe(false);
    expect(thread.hasAttribute("data-taut")).toBe(false);
  });

  it("says what its sixteen buttons are", () => {
    show();
    const stars = screen.getByRole("group", { name: "Stars on the cover" });
    expect(within(stars).getAllByRole("button")).toHaveLength(16);
  });

  it("joins a star by its button, as the keyboard and screen readers press it", () => {
    const { host, said } = show();
    fireEvent.click(star(/^Star 1,/));
    expect(said()).toEqual({ joined: [0], end: 0 });
    fireEvent.click(star(/^Star 4,/));
    expect(said()).toMatchObject({ joined: [0, 3], end: 3 });
    expect(mark(host, 3).hasAttribute("data-lit")).toBe(true);
    expect(star(/^Star 4,/).getAttribute("aria-describedby")).not.toBeNull();
    expect(star(/^Star 2,/).getAttribute("aria-describedby")).toBeNull();
    expect(laid(host)).toHaveLength(1);
  });
});

describe("joining by the pointer", () => {
  it("takes one star after another by tapping", () => {
    const { host, said } = show();
    tap(host, 0);
    tap(host, 4);
    tap(host, 7);
    expect(said()).toMatchObject({ joined: [0, 4, 7], end: 7 });
    expect(laid(host)).toHaveLength(2);
    // A tap on a star joined already closes the shape.
    tap(host, 0);
    expect(said()).toMatchObject({ joined: [0, 4, 7], end: 0 });
    expect(laid(host)).toHaveLength(3);
  });

  it("joins the stars a drag passes over", () => {
    const { host, said } = show();
    down(host, at(0));
    move(host, at(4));
    move(host, at(8));
    up(host, at(8));
    expect(said()).toMatchObject({ joined: [0, 4, 8], end: 8 });
    expect(laid(host)).toHaveLength(2);
  });

  it("branches from a joined star a drag starts at", () => {
    const { host, said } = show();
    tap(host, 0);
    tap(host, 4);
    tap(host, 7);
    down(host, at(4));
    move(host, at(8));
    up(host, at(8));
    expect(said()).toMatchObject({ joined: [0, 4, 7, 8], end: 8 });
    expect(laid(host)).toHaveLength(3);
    expect([...laid(host)].at(-1)!.getAttribute("data-line")).toBe("4-8");
  });

  it("leaves the figure as it is where nothing is met, and takes no tap beside the stars", () => {
    const { host, said, onStar } = show();
    down(host, { clientX: 20, clientY: 1500 });
    up(host, { clientX: 20, clientY: 1500 });
    expect(onStar).not.toHaveBeenCalled();
    down(host, at(0));
    move(host, { clientX: 20, clientY: 1500 });
    up(host, { clientX: 20, clientY: 1500 });
    expect(said()).toMatchObject({ joined: [0], end: 0 });
  });

  it("lets a near star answer a hovering pointer, and runs the thread to it", () => {
    const { host } = show();
    const near = { clientX: at(8).clientX + 60, clientY: at(8).clientY };
    move(host, near);
    expect(mark(host, 8).hasAttribute("data-near")).toBe(true);
    move(host, { clientX: 2000, clientY: 2000 });
    expect(mark(host, 8).hasAttribute("data-near")).toBe(false);
    tap(host, 0);
    const thread = host.querySelector("[data-thread]")!;
    move(host, near);
    expect(thread.getAttribute("data-taut")).toBe("true");
    expect(Number(thread.getAttribute("x1"))).toBeCloseTo(COVER_STARS[0].x, 0);
  });

  it("rests the thread while the pointer is on the last star", () => {
    const { host } = show();
    tap(host, 0);
    const thread = host.querySelector("[data-thread]")!;
    move(host, { clientX: at(0).clientX + 8, clientY: at(0).clientY });
    expect(thread.hasAttribute("data-taut")).toBe(false);
    move(host, at(4));
    expect(thread.getAttribute("data-taut")).toBe("true");
  });

  it("reaches to a star the pointer is near, and never to the pointer that only moves", () => {
    const { host } = show();
    const thread = host.querySelector("[data-thread]")!;
    tap(host, 0);
    // Bare leather: no star is near.
    move(host, place(500, 330));
    expect(thread.hasAttribute("data-taut")).toBe(false);
    move(host, place(COVER_STARS[4].x + 70, COVER_STARS[4].y));
    expect(thread.getAttribute("data-taut")).toBe("true");
    expect(Number(thread.getAttribute("x2"))).toBe(COVER_STARS[4].x);
    move(host, place(500, 330));
    expect(thread.hasAttribute("data-taut")).toBe(false);
  });

  it("follows the pointer while it is dragged, and lets go with it", () => {
    const { host } = show();
    const thread = host.querySelector("[data-thread]")!;
    down(host, at(0));
    move(host, place(500, 330));
    expect(thread.getAttribute("data-taut")).toBe("true");
    expect(Number(thread.getAttribute("x2"))).toBeCloseTo(500, 0);
    up(host, place(500, 330));
    expect(thread.hasAttribute("data-taut")).toBe(false);
  });

  it("is gone from a figure that can open the book as soon as the pointer turns away", () => {
    const { host } = show();
    const thread = host.querySelector("[data-thread]")!;
    for (const index of [0, 4, 7]) tap(host, index);
    const off = place(COVER_STARS[8].x + 60, COVER_STARS[8].y);
    // Passing by a star is not reaching for it.
    move(host, off);
    expect(thread.hasAttribute("data-taut")).toBe(false);
    move(host, at(8));
    expect(thread.getAttribute("data-taut")).toBe("true");
    move(host, off);
    expect(thread.hasAttribute("data-taut")).toBe(false);
    // And it can still be joined.
    tap(host, 8);
    expect(mark(host, 8).hasAttribute("data-lit")).toBe(true);
  });

  it("does not press the star a second time for the click that follows a tap", () => {
    const { host, onStar } = show();
    down(host, at(0));
    up(host, at(0));
    fireEvent.click(star(/^Star 1,/), { detail: 1 });
    expect(onStar).toHaveBeenCalledTimes(1);
  });

  it("answers a hovering pointer again where a press was taken from it", () => {
    const { host } = show();
    down(host, at(0));
    // The press ends without ever being lifted.
    fireEvent.lostPointerCapture(host, pointer);
    move(host, { clientX: at(8).clientX + 40, clientY: at(8).clientY });
    expect(mark(host, 8).hasAttribute("data-near")).toBe(true);
  });

  it("keeps a press whose finger is handed from a star to the cover", () => {
    const { host } = show();
    down(host, at(0));
    // A touch starts out held by what it fell on, and the browser says when that lets go.
    fireEvent.lostPointerCapture(screen.getByRole("button", { name: /^Star 1,/ }), pointer);
    move(host, { clientX: at(8).clientX, clientY: at(8).clientY });
    expect(mark(host, 8).hasAttribute("data-lit")).toBe(true);
  });

  it("lets the thread that already lies on a star settle there, not be drawn again", () => {
    const { host } = show();
    const lines = () => [...host.querySelectorAll("[data-laid] > *")].map((line) => line.getAttribute("class"));
    tap(host, 0);
    // The pointer meets the next star before it is pressed.
    move(host, at(4));
    tap(host, 4);
    expect(lines()).toEqual(["laid landing"]);
    // A finger that comes down on a star has no thread waiting there.
    tap(host, 7);
    expect(lines()).toEqual(["laid landing", "laid drawing"]);
  });

  it("keeps a finger that draws on the unopened cover from flinging the page", () => {
    show();
    // Left to itself the browser takes a quick stroke for a fling, and spends the next tap on stopping it.
    expect(fireEvent.touchMove(star(/^Star 1,/))).toBe(false);
  });

  it("leaves a finger on the gold cover to scroll the page", () => {
    const { host } = show({ gold: true });
    document.documentElement.dataset.figure = "gold";
    expect(fireEvent.touchMove(host)).toBe(true);
    delete document.documentElement.dataset.figure;
  });

  it("keeps the figure when the window changes its size", () => {
    const { host, said } = show();
    tap(host, 0);
    tap(host, 4);
    fireEvent(window, new Event("resize"));
    tap(host, 7);
    expect(said()).toMatchObject({ joined: [0, 4, 7] });
    expect(laid(host)).toHaveLength(2);
  });
});

describe("taking back", () => {
  it("takes the last step back", () => {
    const { host, ref, said } = show();
    tap(host, 0);
    tap(host, 4);
    act(() => ref.current!.take());
    expect(said()).toEqual({ joined: [0], end: 0 });
    act(() => ref.current!.take());
    expect(said()).toEqual({ joined: [], end: null });
    expect(mark(host, 0).hasAttribute("data-lit")).toBe(false);
  });
});

describe("the figure finished", () => {
  it("is given as the book keeps it, and turns to gold", async () => {
    const { host, ref, onFinish } = show();
    tap(host, 0);
    tap(host, 4);
    // Two stars are not yet a figure.
    act(() => ref.current!.finish());
    expect(onFinish).not.toHaveBeenCalled();
    tap(host, 7);
    act(() => ref.current!.finish());
    expect(onFinish).toHaveBeenCalledWith(constellationOf([0, 4, 7].reduce(step, NO_FIGURE)), expect.any(Promise), false);
    expect(document.documentElement.dataset.figure).toBe("gilding");
    await act(async () => onFinish.mock.calls[0][1] as Promise<void>);
    expect(host.querySelectorAll("[data-gold] .gold-star")).toHaveLength(3);
    // Gold answers no pointer: nothing more is joined.
    tap(host, 8);
    expect(onFinish).toHaveBeenCalledOnce();
    act(() => ref.current!.settle());
    expect(document.documentElement.dataset.figure).toBe("gold");
  });

  it("leaves the wave to the 3D book where that opens: the thread stays, and the gold is laid after", async () => {
    const { host, ref, onFinish } = show({ inScene: () => true });
    for (const index of [0, 4, 7]) tap(host, index);
    await act(async () => ref.current!.finish());
    expect(onFinish.mock.calls[0][2]).toBe(true);
    await act(async () => onFinish.mock.calls[0][1] as Promise<void>);
    expect(document.documentElement.dataset.figure).toBe("gilding");
    expect(host.querySelector("[data-gold]")!.childElementCount).toBe(0);
    expect(laid(host)).toHaveLength(2);
    act(() => ref.current!.settle());
    expect(host.querySelectorAll("[data-gold] .gold-star")).toHaveLength(3);
    expect(document.documentElement.dataset.figure).toBe("gold");
  });

  it("is as it was where it could not be kept", async () => {
    const { host, ref } = show();
    for (const index of [0, 4, 7]) tap(host, index);
    await act(async () => ref.current!.finish());
    act(() => ref.current!.unfinish());
    expect(document.documentElement.dataset.figure).toBeUndefined();
    expect(host.querySelector("[data-gold]")!.childElementCount).toBe(0);
    expect(laid(host)).toHaveLength(2);
  });

  it("of the book that was kept is shown in gold, and gone with it", async () => {
    const { host, ref } = show();
    const kept = constellationOf([1, 2, 3].reduce(step, NO_FIGURE));
    act(() => ref.current!.show(kept));
    expect(document.documentElement.dataset.figure).toBe("gold");
    expect(host.querySelectorAll("[data-gold] .gold-star")).toHaveLength(3);
    act(() => ref.current!.show(null));
    expect(document.documentElement.dataset.figure).toBeUndefined();
    expect(host.querySelector("[data-gold]")!.childElementCount).toBe(0);
  });
});

describe("what the 3D book is told of the cover", () => {
  const kept = constellationOf([1, 2, 3].reduce(step, NO_FIGURE));

  it("holds no figure until the wave of light has run over it", async () => {
    const { ref } = show();
    for (const index of [0, 4, 7]) tap(document.querySelector(".closed-book")!, index);
    act(() => ref.current!.finish());
    expect(ref.current!.holds()).toBeNull();
    await act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(ref.current!.holds()).toEqual(constellationOf([0, 4, 7].reduce(step, NO_FIGURE)));
    act(() => ref.current!.unfinish());
    expect(ref.current!.holds()).toBeNull();
  });

  it("holds the figure of the book as it is kept, and none once it is gone", () => {
    const { ref } = show();
    act(() => ref.current!.show(kept));
    expect(ref.current!.holds()).toEqual(kept);
    act(() => ref.current!.show(null));
    expect(ref.current!.holds()).toBeNull();
  });

  it("says on the drawing what the scene behind it has in its material, and nothing without a scene", () => {
    const { ref, host } = show();
    act(() => ref.current!.stands(true, true));
    expect(host.dataset.scene).toBe("blind");
    act(() => ref.current!.show(kept));
    act(() => ref.current!.stands(true));
    expect(host.dataset.scene).toBe("gold");
    act(() => ref.current!.stands(false));
    expect(host.dataset.scene).toBeUndefined();
  });

  it("has a frame round the cover for the 3D book, not read aloud", () => {
    const { ref, host } = show();
    expect(host.contains(ref.current!.frame())).toBe(true);
    expect(ref.current!.frame().getAttribute("aria-hidden")).toBe("true");
  });
});

/** Every letter as wide as the next: `each` units of the cover. */
const letters = (each: number) =>
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    measureText: (text: string) => ({ width: text.length * each }),
  } as unknown as CanvasRenderingContext2D);
const book = () => screen.getByRole<HTMLButtonElement>("button", { name: "Open the book" });
const lines = () => [...document.querySelectorAll(".closed-book-title [data-line]")].map((line) => line.textContent);

describe("the cover in gold", () => {
  it("is one button that opens the book, and offers no star", () => {
    const { onOpen } = show({ gold: true });
    fireEvent.click(book());
    expect(onOpen).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: /^Star / })).toBeNull();
  });

  it("is no button while it is unopened", () => {
    show();
    expect(screen.queryByRole("button", { name: "Open the book" })).toBeNull();
  });

  it("says it is busy while the book is got ready, and takes no second tap", () => {
    const { onOpen } = show({ gold: true, busy: true });
    expect(book().getAttribute("aria-busy")).toBe("true");
    fireEvent.click(book());
    expect(onOpen).not.toHaveBeenCalled();
  });

  /** A light's animation, as far as the cover asks of it; jsdom has none. */
  const lights = () => {
    const lit: { on: Element; frames: Keyframe[]; how: KeyframeAnimationOptions }[] = [];
    const animate = vi.fn(function (this: Element, frames: Keyframe[], how: KeyframeAnimationOptions) {
      lit.push({ on: this, frames, how });
      return { cancel: vi.fn(), finished: Promise.resolve() };
    });
    Object.defineProperty(HTMLElement.prototype, "animate", { value: animate, configurable: true });
    return lit;
  };
  const kept = constellationOf([0, 4, 7].reduce(step, NO_FIGURE));
  /** A book with its figure, pressed and waited for. */
  const waited = () => {
    const made = show({ gold: true });
    act(() => made.ref.current!.show(kept));
    const busy = (value: boolean) =>
      made.rerender(<ClosedBook ref={made.ref} title="" gold busy={value} onOpen={made.onOpen} onStar={made.onStar} onFinish={made.onFinish} />);
    busy(true);
    const seep = made.host.querySelector<HTMLElement>(".cover-seep")!;
    return { ...made, busy, seep };
  };
  const out = () => document.querySelector<HTMLElement>(".cover-seep-out > .cover-seep");
  const reduced = () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes("reduced-motion") })) as never;
  };

  it("is waited for with light from between its pages, from 150 ms after the press, swelling again and again", () => {
    const lit = lights();
    const { host, seep } = waited();
    expect(host.querySelector(".busy-line")).toBeNull();
    expect(host.hasAttribute("data-waiting")).toBe(true);
    expect(lit.every(({ on }) => on === seep)).toBe(true);
    const [rise, breathe] = lit;
    expect(rise.how.delay).toBe(150);
    // Each swell comes a little higher than the one before.
    const peaks = rise.frames.map((frame) => Number(frame.opacity)).filter((at, i, all) => i && at > all[i - 1]);
    expect(peaks).toEqual([...peaks].sort((a, b) => a - b));
    expect(breathe.how.iterations).toBe(Infinity);
  });

  it("holds the light still where motion is to be reduced", () => {
    const lit = lights();
    reduced();
    const { host } = waited();
    expect(host.hasAttribute("data-waiting")).toBe(true);
    expect(lit).toEqual([]);
  });

  it("is waited for at a first opening too, before its figure has turned gold", () => {
    lights();
    reduced();
    const made = show();
    for (const index of [0, 4, 7]) tap(made.host, index);
    act(() => made.ref.current!.finish());
    made.rerender(<ClosedBook ref={made.ref} title="" gold busy onOpen={made.onOpen} onStar={made.onStar} onFinish={made.onFinish} />);
    expect(made.host.hasAttribute("data-waiting")).toBe(true);
  });

  it("hands its light to the movement, which keeps it until the clasp gives way", async () => {
    const lit = lights();
    const { host, ref, seep, busy } = waited();
    seep.style.opacity = "0.5";
    act(() => ref.current!.passOn());
    // The movement began: the book is no longer waited for, and the light stays where it stood.
    busy(false);
    expect(host.hasAttribute("data-waiting")).toBe(false);
    await act(async () => new Promise((resolve) => setTimeout(resolve)));
    expect(out()).not.toBeNull();
    const passed = out()!;
    act(() => ref.current!.handOver());
    // The brass falls away: its light goes at once, ahead of the light of the leaves.
    const clasp = passed.querySelector(".cover-seep-clasp")!;
    expect(lit.filter(({ on }) => on === clasp)).toHaveLength(1);
    // The leaves' light holds until the cover stirs and the pages' own is there to meet it.
    const [from, held, end] = lit.filter(({ on }) => on === passed).at(-1)!.frames;
    expect(held).toEqual({ ...from, offset: expect.any(Number) });
    expect(held.offset).toBeGreaterThan(0);
    expect(end.opacity).toBe(0);
    await waitFor(() => expect(out()).toBeNull());
  });

  it("sends the lights of the waiting stars out over the movement, as strong as they were burning", async () => {
    const lit = lights();
    reduced();
    const made = show();
    for (const index of [0, 4, 7]) tap(made.host, index);
    const waits = made.host.querySelector<HTMLElement>(".cover-waits")!;
    // As the styles have them once the book may be opened.
    waits.style.opacity = "0.5";
    act(() => made.ref.current!.passOn());
    const copy = document.querySelector<HTMLElement>(".cover-waits-out > .cover-waits")!;
    expect(copy.querySelectorAll(".cover-wait[data-joined]")).toHaveLength(3);
    const [from, to] = lit.find(({ on }) => on === copy.parentElement)!.frames;
    expect([from.opacity, to.opacity]).toEqual(["0.5", 0]);
    await waitFor(() => expect(document.querySelector(".cover-waits-out")).toBeNull());
    // None where they are out already.
    waits.style.opacity = "0";
    act(() => made.ref.current!.passOn());
    expect(document.querySelector(".cover-waits-out")).toBeNull();
    // Nor where they are not shown at all, as in forced colours.
    Object.assign(waits.style, { opacity: "0.5", display: "none" });
    act(() => made.ref.current!.passOn());
    expect(document.querySelector(".cover-waits-out")).toBeNull();
  });

  it("lets its light go out where the book opens with no movement", async () => {
    lights();
    const { seep, busy } = waited();
    seep.style.opacity = "0.5";
    busy(false);
    await waitFor(() => expect(out()).toBeNull());
  });

  it("has the light fetched once the book can be opened, and not before", () => {
    const made = show();
    expect(made.host.hasAttribute("data-openable")).toBe(false);
    for (const index of [0, 4, 7]) tap(made.host, index);
    expect(made.host.hasAttribute("data-openable")).toBe(true);
    cleanup();
    expect(show({ gold: true }).host.hasAttribute("data-openable")).toBe(true);
  });

  it("is described by its title", () => {
    letters(10);
    show({ gold: true, title: "Days" });
    expect(document.getElementById(book().getAttribute("aria-describedby")!)!.textContent).toBe("Days");
  });
});

describe("the stars that wait", () => {
  const waits = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>(".cover-wait")];
  const apart = (a: number, b: number) => Math.hypot(COVER_STARS[a].x - COVER_STARS[b].x, COVER_STARS[a].y - COVER_STARS[b].y);

  it("each has its light where it stands, there before any script has run", () => {
    const { host } = show();
    expect(waits(host)).toHaveLength(COVER_STARS.length);
    const [first] = waits(host);
    expect(first.style.left).toBe(stars()[0].style.left);
    expect(first.style.top).toBe(stars()[0].style.top);
    // The lights are decoration: a screen reader hears the stars' own buttons.
    expect(host.querySelector(".cover-waits")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("send their rings out in turns, never in reading order, nor to a neighbour next", () => {
    const { host } = show();
    const turns = waits(host).map((wait) => Number(wait.style.getPropertyValue("--turn")));
    expect([...turns].sort((a, b) => a - b)).toEqual(COVER_STARS.map((_, at) => at));
    for (let turn = 0; turn < turns.length; turn++) {
      const [now, next] = [turns.indexOf(turn), turns.indexOf((turn + 1) % turns.length)];
      expect(Math.abs(now - next), `turn ${turn}`).toBeGreaterThan(1);
      expect(apart(now, next), `turn ${turn}`).toBeGreaterThan(SQUARE * 0.4);
    }
  });

  it("go out for a star as it is joined, and for all once no more can be joined", () => {
    const { host, ref } = show();
    tap(host, 0);
    tap(host, 4);
    expect(waits(host).map((wait) => wait.hasAttribute("data-joined")).filter(Boolean)).toHaveLength(2);
    expect(waits(host)[4].hasAttribute("data-joined")).toBe(true);
    act(() => ref.current!.take());
    expect(waits(host)[4].hasAttribute("data-joined")).toBe(false);
    expect(host.querySelector(".cover-waits")!.hasAttribute("data-full")).toBe(false);
    for (let at = 1; at < FIGURE_MAX; at++) tap(host, at);
    expect(host.querySelector(".cover-waits")!.hasAttribute("data-full")).toBe(true);
  });

  it("hold back their rings near the pointer", () => {
    const { host } = show();
    const held = () => waits(host).flatMap((wait, at) => (wait.hasAttribute("data-held") ? [at] : []));
    move(host, at(8));
    expect(held()).toContain(8);
    expect(held().length).toBeLessThan(6);
    move(host, { clientX: -500, clientY: -500 });
    expect(held()).toEqual([]);
    move(host, at(8));
    fireEvent.pointerLeave(document.documentElement);
    expect(held()).toEqual([]);
  });
});

describe("the other mode's picture", () => {
  it.each([
    ["dark", "/cover/day-720.avif"],
    ["light", "/cover/night-720.avif"],
  ])("is asked for ahead of a change from %s", (mode, other) => {
    const asked: string[] = [];
    vi.stubGlobal(
      "Image",
      class {
        set src(href: string) {
          asked.push(href);
        }
      },
    );
    document.documentElement.dataset.theme = mode;
    const { host, ref } = show();
    host.style.setProperty("--cover-day", 'url("/cover/day-720.avif")');
    host.style.setProperty("--cover-night", 'url("/cover/night-720.avif")');
    act(() => ref.current!.readyOther());
    expect(asked).toEqual([other]);
    delete document.documentElement.dataset.theme;
    vi.unstubAllGlobals();
  });
});

describe("the title on the cover", () => {
  it("is stamped on up to three lines, and then smaller", async () => {
    letters(60);
    const title = "one two three four five six seven eight nine ten eleven";
    const { host } = show({ gold: true, title });
    await waitFor(() => expect(lines().length).toBeGreaterThan(1));
    expect(lines().length).toBeLessThanOrEqual(3);
    expect(lines().join(" ")).toBe(title);
    expect(Number(host.style.getPropertyValue("--title-scale"))).toBeLessThan(1);
  });

  it("is on one line where the browser cannot measure it", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    show({ title: "Summer by the sea" });
    expect(lines()).toEqual(["Summer by the sea"]);
  });

  it("stands on the screen by the one layout of the closed book", () => {
    const { host } = show();
    const value = (name: string) => Number(host.style.getPropertyValue(name));
    expect(value("--cover-ratio")).toBeCloseTo(CLOSED_BOOK.width / CLOSED_BOOK.height, 6);
    expect(value("--height-share")).toBe(CLOSED_BOOK.heightShare);
    expect(value("--width-share")).toBe(CLOSED_BOOK.widthShare);
    expect(value("--title-at")).toBeCloseTo(CLOSED_BOOK.title.y / CLOSED_BOOK.height, 6);
    expect(value("--title-across")).toBeCloseTo(CLOSED_BOOK.title.x / CLOSED_BOOK.width, 6);
  });
});

describe("a book that has its gold, opening where the drawing is the book", () => {
  const figure = constellationOf([0, 4, 7].reduce(step, NO_FIGURE));
  /** What was asked to move, and how. */
  function moving(calm = false) {
    const asked: { target: Element; frames: Keyframe[] }[] = [];
    HTMLElement.prototype.animate = function (this: Element, frames) {
      asked.push({ target: this, frames: frames as Keyframe[] });
      return { finished: new Promise(() => {}), cancel() {}, finish() {} } as never;
    };
    window.matchMedia = (query: string) => ({ matches: calm && query.includes("reduced-motion"), media: query }) as never;
    return () => asked.filter(({ target }) => target.classList.contains("cover-glint"));
  }

  it("runs a light once along its figure, in from nothing and out to nothing", () => {
    const glint = moving();
    const { ref } = show({ gold: true });
    act(() => ref.current!.show(figure));
    act(() => ref.current!.flash());
    expect(glint()).toHaveLength(1);
    const { frames } = glint()[0];
    expect(frames[0]).toMatchObject({ offset: 0, opacity: 0 });
    expect(frames.at(-1)).toMatchObject({ offset: 1, opacity: 0 });
    expect(Math.max(...frames.map((frame) => frame.opacity as number))).toBe(1);
    const offsets = frames.map((frame) => frame.offset as number);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
  });

  it.each([
    ["with reduced motion", true, true],
    ["before it has any gold", false, false],
  ])("runs none %s", (_, calm, given) => {
    const glint = moving(calm);
    const { ref } = show({ gold: given });
    if (given) act(() => ref.current!.show(figure));
    act(() => ref.current!.flash());
    expect(glint()).toHaveLength(0);
  });
});
