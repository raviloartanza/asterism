// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Dialog } from "./dialog";

beforeAll(() => {
  // jsdom has the element and not what makes it modal.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const answered = { burn: vi.fn(), keep: vi.fn() };

function Asked({ busy = false }: { busy?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <Dialog
      open={open}
      heading="Burn the book?"
      onClose={() => setOpen(false)}
      answers={[
        { label: "Burn it", variant: "danger", busy, onPress: answered.burn },
        { label: "Keep it", autofocus: true, onPress: answered.keep },
      ]}
    >
      <p>It is gone for good.</p>
    </Dialog>
  );
}

const dialog = () => screen.queryByRole("alertdialog");
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const escape = () => act(() => void fireEvent(dialog()!, new Event("cancel", { cancelable: true })));
/** A press that begins and ends at a place: outside the dialog's box, or inside it. */
const press = (x: number, on: Element = dialog()!) =>
  act(() => {
    fireEvent.pointerDown(on, { clientX: x, clientY: x });
    fireEvent.click(on, { clientX: x, clientY: x });
  });

describe("a dialog", () => {
  it("asks in the words it is given, the safe answer holding the keyboard", () => {
    render(<Asked />);
    expect(screen.getByRole("heading", { name: "Burn the book?" })).toBeDefined();
    expect(dialog()!.textContent).toContain("It is gone for good.");
    expect(document.activeElement).toBe(button("Keep it"));
    act(() => void fireEvent.click(button("Burn it")));
    expect(answered.burn).toHaveBeenCalled();
  });

  it("is left by Escape, and goes after it has faded", () => {
    render(<Asked />);
    const made = dialog()!;
    escape();
    // No longer a dialog to anyone, but still there to be seen leaving.
    expect(dialog()).toBeNull();
    expect(made.isConnected).toBe(true);
    expect(made.hasAttribute("inert")).toBe(true);
    act(() => void vi.advanceTimersByTime(200));
    expect(made.isConnected).toBe(false);
  });

  it("is left by a press beside it, and not by one inside", () => {
    render(<Asked />);
    const made = dialog()!;
    vi.spyOn(made, "getBoundingClientRect").mockReturnValue({ left: 100, right: 300, top: 100, bottom: 300 } as DOMRect);
    press(200);
    expect(dialog()).not.toBeNull();
    press(20, button("Burn it"));
    expect(dialog()).not.toBeNull();
    press(20);
    expect(dialog()).toBeNull();
  });

  it("is not left while an answer is being carried out", () => {
    render(<Asked busy />);
    vi.spyOn(dialog()!, "getBoundingClientRect").mockReturnValue({ left: 100, right: 300, top: 100, bottom: 300 } as DOMRect);
    expect(button("Keep it").disabled).toBe(true);
    escape();
    press(20);
    expect(dialog()).not.toBeNull();
  });

  it("keeps saying what it said while it leaves", () => {
    const { rerender } = render(
      <Dialog open heading="Burn the book?" onClose={() => {}} answers={[]}>
        <p>Summer is gone for good.</p>
      </Dialog>,
    );
    const made = dialog()!;
    rerender(
      <Dialog open={false} heading="" onClose={() => {}} answers={[]}>
        <p>This book is gone for good.</p>
      </Dialog>,
    );
    expect(made.textContent).toContain("Burn the book?");
    expect(made.textContent).toContain("Summer is gone for good.");
  });
});
