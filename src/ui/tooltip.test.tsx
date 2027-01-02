// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Tooltip } from "./tooltip";

const tip = () => document.querySelector<HTMLElement>(".tip")!;
const shown = () => (tip().hasAttribute("data-shown") ? tip().textContent : null);
const piece = (id: string) => document.getElementById(id)!;
const after = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
/** jsdom has no PointerEvent: the kind of pointer is put on a plain event. */
function pointer(element: Element, type: string, kind = "mouse", x = 0, y = 0) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerType", { value: kind });
  act(() => void element.dispatchEvent(event));
}

function Controls() {
  return (
    <>
      <button id="undo" data-tip="Undo" data-key="Ctrl+Z">
        <svg />
      </button>
      <button id="redo" data-tip="Redo">
        <svg />
      </button>
      <button id="named" data-tip="Theme">
        <span className="piece-name">Theme</span>
      </button>
      <nav data-rail>
        <button id="railed" data-tip="Stickers">
          <svg />
        </button>
      </nav>
      <Tooltip />
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  render(<Controls />);
  // jsdom lays nothing out: the name under a piece is given a box, as one that is seen has.
  const name = piece("named").querySelector(".piece-name")!;
  name.getBoundingClientRect = () => DOMRect.fromRect({ width: 40, height: 20 });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the tooltip (DESIGN.md, Interface Components)", () => {
  it("comes after 300 ms under a pointer, with the piece's key, and goes with the pointer", () => {
    pointer(piece("undo"), "pointerover");
    after(299);
    expect(shown()).toBeNull();
    after(1);
    expect(shown()).toBe("UndoCtrl+Z");
    expect(tip().querySelector("kbd")!.textContent).toBe("Ctrl+Z");
    pointer(piece("undo"), "pointerout");
    expect(shown()).toBeNull();
  });

  it("comes at once for the piece the pointer moves on to", () => {
    pointer(piece("undo"), "pointerover");
    after(300);
    pointer(piece("undo"), "pointerout");
    after(50);
    pointer(piece("redo"), "pointerover");
    expect(shown()).toBe("Redo");
    pointer(piece("redo"), "pointerout");
    // A pointer that has been away waits again.
    after(1000);
    pointer(piece("undo"), "pointerover");
    expect(shown()).toBeNull();
  });

  it("stands at the right of a piece of the rail, and over a piece elsewhere", () => {
    const at = (x: number, y: number) => () => DOMRect.fromRect({ x, y, width: 40, height: 40 });
    piece("railed").getBoundingClientRect = at(8, 300);
    pointer(piece("railed"), "pointerover");
    after(300);
    expect(tip().dataset.side).toBe("right");
    expect(parseFloat(tip().style.left)).toBeGreaterThanOrEqual(48);
    pointer(piece("railed"), "pointerout");
    piece("undo").getBoundingClientRect = at(400, 700);
    pointer(piece("undo"), "pointerover");
    after(300);
    expect(tip().dataset.side).toBe("above");
    expect(parseFloat(tip().style.top)).toBeLessThan(700);
  });

  it("goes in its own time, and at once gives its place to the next piece's", () => {
    document.documentElement.style.setProperty("--duration-pop-out", "100ms");
    const going = () => tip().hasAttribute("data-going");
    pointer(piece("undo"), "pointerover");
    after(300);
    pointer(piece("undo"), "pointerout");
    expect([shown(), going()]).toEqual([null, true]);
    after(100);
    expect(going()).toBe(false);
    // The pointer that moves on takes the name with it: no going and coming again.
    after(1000);
    pointer(piece("undo"), "pointerover");
    after(300);
    pointer(piece("undo"), "pointerout");
    after(50);
    pointer(piece("redo"), "pointerover");
    expect([shown(), going(), tip().hasAttribute("data-warm")]).toEqual(["Redo", false, true]);
    document.documentElement.removeAttribute("style");
  });

  it("does not come for a pointer that moves on before it came", () => {
    pointer(piece("undo"), "pointerover");
    after(200);
    pointer(piece("undo"), "pointerout");
    after(1000);
    expect(shown()).toBeNull();
  });

  it("comes at once with the keyboard's focus, and goes with it", () => {
    fireEvent.keyDown(window, { key: "Tab" });
    act(() => piece("redo").focus());
    expect(shown()).toBe("Redo");
    act(() => piece("redo").blur());
    expect(shown()).toBeNull();
  });

  it("does not come for the focus a press leaves behind", () => {
    pointer(piece("redo"), "pointerdown");
    act(() => piece("redo").focus());
    expect(shown()).toBeNull();
  });

  it("goes with Escape, which does nothing else then", () => {
    const heard = vi.fn();
    piece("redo").addEventListener("keydown", heard);
    fireEvent.keyDown(window, { key: "Tab" });
    act(() => piece("redo").focus());
    fireEvent.keyDown(piece("redo"), { key: "Escape" });
    expect(shown()).toBeNull();
    expect(heard).not.toHaveBeenCalled();
    fireEvent.keyDown(piece("redo"), { key: "Escape" });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("leaves Escape to what it stands in where the focus was put there, not led there", () => {
    const heard = vi.fn((event: KeyboardEvent) => event.defaultPrevented);
    piece("redo").addEventListener("keydown", heard);
    // A plate opened by Enter is given the keyboard: its name is shown, but was not asked for.
    fireEvent.keyDown(window, { key: "Enter" });
    act(() => piece("redo").focus());
    expect(shown()).toBe("Redo");
    fireEvent.keyDown(piece("redo"), { key: "Escape" });
    expect(shown()).toBeNull();
    expect(heard).toHaveReturnedWith(false);
  });

  it("was asked for where the arrows lead the keyboard to the piece", () => {
    const heard = vi.fn();
    piece("redo").addEventListener("keydown", heard);
    fireEvent.keyDown(window, { key: "ArrowRight" });
    act(() => piece("redo").focus());
    fireEvent.keyDown(piece("redo"), { key: "Escape" });
    expect(heard).not.toHaveBeenCalled();
  });

  it("goes when the piece is pressed", () => {
    pointer(piece("undo"), "pointerover");
    after(300);
    pointer(piece("undo"), "pointerdown");
    expect(shown()).toBeNull();
  });

  it("is not for a piece with its name under it", () => {
    pointer(piece("named"), "pointerover");
    after(1000);
    expect(shown()).toBeNull();
  });

  it("comes with a long press on a touch screen, and that press does nothing else", () => {
    const pressed = vi.fn();
    piece("undo").addEventListener("click", pressed);
    pointer(piece("undo"), "pointerdown", "touch");
    after(500);
    expect(shown()).toBe("UndoCtrl+Z");
    pointer(piece("undo"), "pointerup", "touch");
    fireEvent.click(piece("undo"));
    expect(pressed).not.toHaveBeenCalled();
    after(1500);
    expect(shown()).toBeNull();
    fireEvent.click(piece("undo"));
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it("leaves a short tap to the piece", () => {
    const pressed = vi.fn();
    piece("undo").addEventListener("click", pressed);
    pointer(piece("undo"), "pointerdown", "touch");
    after(200);
    pointer(piece("undo"), "pointerup", "touch");
    fireEvent.click(piece("undo"));
    expect(pressed).toHaveBeenCalledTimes(1);
    after(1000);
    expect(shown()).toBeNull();
  });

  it("is not for a finger that moves away", () => {
    pointer(piece("undo"), "pointerdown", "touch", 10, 10);
    pointer(piece("undo"), "pointermove", "touch", 40, 10);
    after(1000);
    expect(shown()).toBeNull();
  });
});
