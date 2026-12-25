// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { ClosedBook } from "./closed-book";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const book = () => screen.getByRole<HTMLButtonElement>("button", { name: "Open the book" });
/** Every letter as wide as the next: `each` units of the cover. */
const letters = (each: number) =>
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    measureText: (text: string) => ({ width: text.length * each }),
  } as unknown as CanvasRenderingContext2D);
const lines = () => [...book().querySelectorAll("[data-line]")].map((line) => line.textContent);

describe("the closed book", () => {
  it("is one button that opens the book", () => {
    const onOpen = vi.fn();
    render(<ClosedBook title="" onOpen={onOpen} />);
    fireEvent.click(book());
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("carries nothing but its title, which describes the button", () => {
    letters(10);
    const { rerender } = render(<ClosedBook title="" onOpen={() => {}} />);
    expect(book().textContent).toBe("");
    expect(book().hasAttribute("aria-describedby")).toBe(false);
    rerender(<ClosedBook title="Days" onOpen={() => {}} />);
    expect(document.getElementById(book().getAttribute("aria-describedby")!)!.textContent).toBe("Days");
  });

  it("stamps a long title on up to three lines, and then smaller", async () => {
    letters(60);
    const title = "one two three four five six seven eight nine ten eleven";
    render(<ClosedBook title={title} onOpen={() => {}} />);
    await waitFor(() => expect(lines().length).toBeGreaterThan(1));
    expect(lines().length).toBeLessThanOrEqual(3);
    expect(lines().join(" ")).toBe(title);
    expect(Number(book().style.getPropertyValue("--title-scale"))).toBeLessThan(1);
  });

  it("shows the title on one line where the browser cannot measure it", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    render(<ClosedBook title="Summer by the sea" onOpen={() => {}} />);
    expect(lines()).toEqual(["Summer by the sea"]);
  });

  it("stands on the screen by the one layout of the closed book", () => {
    render(<ClosedBook title="" onOpen={() => {}} />);
    const { style } = book();
    expect(Number(style.getPropertyValue("--cover-ratio"))).toBeCloseTo(CLOSED_BOOK.width / CLOSED_BOOK.height, 6);
    expect(Number(style.getPropertyValue("--height-share"))).toBe(CLOSED_BOOK.heightShare);
    expect(Number(style.getPropertyValue("--width-share"))).toBe(CLOSED_BOOK.widthShare);
  });

  it("says it is busy while the book is got ready, and takes no second tap", () => {
    const onOpen = vi.fn();
    render(<ClosedBook title="" busy onOpen={onOpen} />);
    expect(book().getAttribute("aria-busy")).toBe("true");
    fireEvent.click(book());
    expect(onOpen).not.toHaveBeenCalled();
  });
});
