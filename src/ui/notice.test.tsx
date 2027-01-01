// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("a notice that says something went well", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  function Saved({ onDismiss }: { onDismiss: () => void }) {
    return (
      <Notice tone="success" onDismiss={onDismiss}>
        Saved to a file.
      </Notice>
    );
  }

  it("is said politely, and leaves by itself", () => {
    const gone = vi.fn();
    render(<Saved onDismiss={gone} />);
    expect(screen.getByRole("status").textContent).toBe("Saved to a file.");
    act(() => void vi.advanceTimersByTime(4999));
    expect(gone).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(gone).toHaveBeenCalledOnce();
  });

  it("waits while the pointer is on it or the keyboard in it", () => {
    const gone = vi.fn();
    render(<Saved onDismiss={gone} />);
    const notice = screen.getByRole("status").parentElement!;
    fireEvent.pointerEnter(notice);
    act(() => void vi.advanceTimersByTime(60_000));
    expect(gone).not.toHaveBeenCalled();
    fireEvent.pointerLeave(notice);
    act(() => screen.getByRole("button", { name: "Dismiss" }).focus());
    act(() => void vi.advanceTimersByTime(60_000));
    expect(gone).not.toHaveBeenCalled();
    act(() => screen.getByRole("button", { name: "Dismiss" }).blur());
    act(() => void vi.advanceTimersByTime(5000));
    expect(gone).toHaveBeenCalledOnce();
  });
});

describe("a notice that is taken away", () => {
  it("is seen leaving, and is nothing to anyone while it does", async () => {
    const { rerender, container } = render(
      <div>
        <Notice tone="error" onDismiss={() => {}}>
          No room.
        </Notice>
      </div>,
    );
    rerender(<div />);
    await act(async () => {});
    const ghost = container.ownerDocument.querySelector<HTMLElement>("[data-ghost]")!;
    expect(ghost.textContent).toContain("No room.");
    expect(ghost.getAttribute("aria-hidden")).toBe("true");
    expect(ghost.inert).toBe(true);
    expect(screen.queryByRole("alert")).toBeNull();
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(ghost.isConnected).toBe(false);
  });
});
