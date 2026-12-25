// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Notice } from "./notice";

afterEach(cleanup);

function Told() {
  const [there, setThere] = useState(true);
  return (
    <>
      <button type="button">Back to the shelf</button>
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
    const back = screen.getByRole("button", { name: "Back to the shelf" });
    const dismiss = screen.getByRole("button", { name: "Dismiss" });
    act(() => back.focus());
    act(() => dismiss.focus());
    fireEvent.click(dismiss);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(back);
  });
});
