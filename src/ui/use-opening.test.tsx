// @vitest-environment jsdom
// What opens in place under its button comes and goes as a menu does (DESIGN.md, Motion).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useOpening } from "./use-opening";

afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).animate;
});

function Opens() {
  const [open, set, held] = useOpening<true>();
  return (
    <>
      <button type="button" aria-expanded={open !== null} onClick={() => set(open ? null : true)}>
        Letters
      </button>
      {open && (
        <div ref={held} className="opens">
          the list
        </div>
      )}
    </>
  );
}

const press = () => act(async () => void fireEvent.click(screen.getByRole("button")));
const shown = () => screen.queryByText("the list");
/** An animation that ends when the test says so. */
function running() {
  let end = () => {};
  const finished = new Promise<void>((resolve) => (end = resolve));
  const animation = { finished, cancel: vi.fn() };
  Element.prototype.animate = vi.fn(() => animation as unknown as Animation) as never;
  return { animation, end: () => act(async () => end()) };
}

describe("what opens in place", () => {
  it("goes before it is taken away", async () => {
    render(<Opens />);
    await press();
    const { end } = running();
    await press();
    expect(shown()).not.toBeNull();
    await end();
    expect(shown()).toBeNull();
  });

  it("stays where it is asked for again while it goes", async () => {
    render(<Opens />);
    await press();
    const { animation, end } = running();
    await press();
    await press();
    expect(animation.cancel).toHaveBeenCalledOnce();
    await end();
    expect(shown()).not.toBeNull();
  });

  it("is simply gone where nothing can move it", async () => {
    render(<Opens />);
    await press();
    await press();
    expect(shown()).toBeNull();
  });
});
