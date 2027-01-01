// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Notice as Said, VisitorBook } from "@/store/visitor-book";
import { Notices } from "./notices";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

const visitorWith = (...said: Said[]) =>
  ({ subscribe: () => () => {}, notices: () => said, dismiss: vi.fn(), startNew: vi.fn() }) as unknown as VisitorBook;

const stack = () => document.querySelector<HTMLElement>(".notices")!;
const box = (left: number, top: number, width: number, height: number) =>
  ({ left, top, right: left + width, bottom: top + height, width, height }) as DOMRect;

/** Where each thing lies, by its class or its tag. */
function lying(where: Record<string, DOMRect>) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const found = Object.keys(where).find((selector) => this.matches(selector));
    return found ? where[found] : box(0, 0, 0, 0);
  });
}

const show = (visitor = visitorWith("full"), rest: Partial<Parameters<typeof Notices>[0]> = {}) =>
  render(<Notices visitor={visitor} stalled={false} onDismissStalled={() => {}} onRetry={() => {}} {...rest} />);

describe("where the notices stand", () => {
  it("is under the top row", () => {
    show();
    expect(stack().hasAttribute("data-low")).toBe(false);
    expect(screen.getByRole("alert").textContent).toContain("no room");
  });

  it("is above the dock while they would cover what is being written", () => {
    lying({ ".notices": box(100, 64, 300, 80), textarea: box(150, 100, 200, 100), ".dock": box(0, 700, 500, 68) });
    const field = document.body.appendChild(document.createElement("textarea"));
    document.body.appendChild(document.createElement("div")).className = "dock";
    show();
    expect(stack().hasAttribute("data-low")).toBe(false);
    act(() => field.focus());
    expect(stack().hasAttribute("data-low")).toBe(true);
    expect(stack().style.getPropertyValue("--notices-under")).toBe(`${window.innerHeight - 700 + 8}px`);
    act(() => field.blur());
    act(() => void fireEvent.focusIn(document.body));
    expect(stack().hasAttribute("data-low")).toBe(false);
  });

  it("is above the dock while they would cover the item bar, and above that too where it is docked", () => {
    lying({ ".notices": box(100, 64, 300, 80), ".item-bar": box(100, 90, 300, 50), ".dock": box(0, 700, 500, 68) });
    const bar = document.body.appendChild(document.createElement("div"));
    bar.className = "item-bar";
    const dock = document.body.appendChild(document.createElement("div"));
    dock.className = "dock";
    show();
    expect(stack().hasAttribute("data-low")).toBe(true);
  });

  it("does not move out from under the hand that reaches for its buttons", () => {
    lying({ ".notices": box(100, 64, 300, 80), textarea: box(150, 100, 200, 100), ".dock": box(0, 700, 500, 68) });
    const field = document.body.appendChild(document.createElement("textarea"));
    document.body.appendChild(document.createElement("div")).className = "dock";
    show();
    act(() => field.focus());
    expect(stack().hasAttribute("data-low")).toBe(true);
    // The press takes the keyboard from the text: the notice stays where it was pressed.
    act(() => screen.getByRole("button", { name: "Dismiss" }).focus());
    expect(stack().hasAttribute("data-low")).toBe(true);
    // Where a press gives no focus (Safari), the pointer on it keeps it there just the same.
    act(() => {
      fireEvent.pointerDown(screen.getByRole("button", { name: "Dismiss" }));
      (document.activeElement as HTMLElement).blur();
      fireEvent.focusIn(document.body);
      vi.advanceTimersByTime(1000);
    });
    expect(stack().hasAttribute("data-low")).toBe(true);
    act(() => {
      fireEvent.pointerUp(window);
      vi.advanceTimersByTime(1000);
    });
    expect(stack().hasAttribute("data-low")).toBe(false);
  });

  it("offers to try again where the open book could not be fetched", () => {
    const retry = vi.fn();
    const dismiss = vi.fn();
    show(visitorWith(), { stalled: true, onRetry: retry, onDismissStalled: dismiss });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(dismiss).toHaveBeenCalledOnce();
  });
});
