// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StarLine } from "./star-line";

afterEach(cleanup);

const stars = () => [...document.querySelectorAll(".star-line-star")];
const gold = () => stars().filter((star) => star.hasAttribute("data-gold")).length;

describe("the line of stars that turn gold (DESIGN.md, Waiting)", () => {
  it("says how far the work is, in figures and to a screen reader", () => {
    render(<StarLine name="Making the video" share={0.4} />);
    const line = screen.getByRole("progressbar", { name: "Making the video" });
    expect(line.getAttribute("aria-valuenow")).toBe("40");
    expect(line.textContent).toBe("40%");
  });

  it("turns its stars gold one after another, all of them only when all is done", () => {
    const { rerender } = render(<StarLine name="Making the video" share={0} />);
    expect([stars().length, gold()]).toEqual([10, 0]);
    rerender(<StarLine name="Making the video" share={0.09} />);
    expect(gold()).toBe(0);
    rerender(<StarLine name="Making the video" share={0.55} />);
    expect(gold()).toBe(5);
    rerender(<StarLine name="Making the video" share={0.999} />);
    expect([gold(), screen.getByRole("progressbar").textContent]).toEqual([9, "99%"]);
    rerender(<StarLine name="Making the video" share={1.2} />);
    expect([gold(), screen.getByRole("progressbar").textContent]).toEqual([10, "100%"]);
  });
});
