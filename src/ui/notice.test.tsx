// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Notice } from "./notice";

afterEach(cleanup);

function Told() {
  const [there, setThere] = useState(true);
  return (
    <>
      <button type="button">Close the book</button>
      {there && (
        <Notice tone="error" onDismiss={() => setThere(false)}>
          No room.
        </Notice>
      )}
    </>
  );
}

describe("a notice", () => {
  it("is announced without taking the focus", () => {
    render(<Told />);
    expect(screen.getByRole("alert").textContent).toBe("No room.");
    expect(document.activeElement).toBe(document.body);
  });

  it("gives the focus back to where it came from once dismissed", () => {
    render(<Told />);
    const back = screen.getByRole("button", { name: "Close the book" });
    const dismiss = screen.getByRole("button", { name: "Dismiss" });
    act(() => back.focus());
    act(() => dismiss.focus());
    fireEvent.click(dismiss);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(back);
  });
});

describe("a notice with something to be done about it", () => {
  it("offers it as a button", () => {
    const act = vi.fn();
    render(
      <Notice tone="error" action={{ label: "Start a new one", onPress: act }} onDismiss={() => {}}>
        Your book can&apos;t be read. Nothing was deleted.
      </Notice>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start a new one" }));
    expect(act).toHaveBeenCalledOnce();
  });
});
