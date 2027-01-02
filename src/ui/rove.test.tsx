// @vitest-environment jsdom
// One stop for the Tab key in a group of pieces (DESIGN.md, Accessibility).
import { cleanup, render, screen } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { rove } from "./rove";

afterEach(cleanup);

function Group({ pressed, off }: { pressed?: string; off?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => rove(ref.current!), []);
  return (
    <div ref={ref}>
      {["select", "write", "draw"].map((name) => (
        <button key={name} type="button" data-piece={name} aria-pressed={pressed === name} disabled={off === name}>
          {name}
        </button>
      ))}
    </div>
  );
}
const stops = () => screen.getAllByRole("button").filter((button) => button.tabIndex === 0).map((button) => button.textContent);
const settle = () => new Promise((done) => setTimeout(done, 0));

describe("a group of pieces", () => {
  it("is one stop: the piece in use, else the first", () => {
    render(<Group pressed="draw" />);
    expect(stops()).toEqual(["draw"]);
    cleanup();
    render(<Group />);
    expect(stops()).toEqual(["select"]);
  });

  it("has its stop while the group is not yet to be seen, as over a book that is still opening", () => {
    // jsdom has no layout: this is the browser's answer where visibility is hidden.
    HTMLElement.prototype.checkVisibility = () => false;
    try {
      render(<Group pressed="draw" />);
      expect(stops()).toEqual(["draw"]);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).checkVisibility;
    }
  });

  it("has its stop though what is round it is out of reach, as a book is until it has opened", () => {
    // Nothing in the group changes when the book comes into reach, so the stop is there already.
    render(
      <div inert>
        <Group pressed="draw" />
      </div>,
    );
    expect(screen.getAllByRole("button", { hidden: true }).map((button) => button.tabIndex)).toEqual([-1, -1, 0]);
  });

  it("keeps the stop at the piece last stood on", async () => {
    const { rerender } = render(<Group />);
    screen.getByRole("button", { name: "write" }).focus();
    rerender(<Group pressed="draw" />);
    await settle();
    expect(stops()).toEqual(["write"]);
  });

  it("passes the stop on from a piece that is out of use", async () => {
    const { rerender } = render(<Group />);
    rerender(<Group off="select" />);
    await settle();
    expect(stops()).toEqual(["write"]);
  });
});
