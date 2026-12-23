// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BookView } from "./book-view";

vi.mock("@/page/typefaces", () => ({
  fontOf: () => "400 28px serif",
  loadTypeface: () => Promise.resolve(),
}));
// A device that cannot draw the book (PRD NFR-09).
vi.mock("@/scene", () => ({ createScene: () => Promise.reject(new Error("no graphics")) }));

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1440);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(900);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterAll(() => void vi.restoreAllMocks());
afterEach(cleanup);

const shown = () => screen.getByRole("status").getAttribute("aria-label");
const press = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));
const key = (name: string) => act(async () => fireEvent.keyDown(document.body, { key: name }));

describe("the open book without graphics", () => {
  it("opens on the first two pages as flat pages, with the book drawn flat", async () => {
    const { container } = render(<BookView />);
    await waitFor(() => expect(container.ownerDocument.querySelector("[data-graphics=none]")).not.toBeNull());
    expect(shown()).toBe("Page 1–2 of 12");
    expect(screen.getAllByRole("group", { name: /Press Enter to write/ })).toHaveLength(2);
    expect(container.querySelector("[data-frame]")).not.toBeNull();
  });

  it("turns by the buttons, and stops at the ends", async () => {
    render(<BookView />);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Previous page" }).disabled).toBe(true);
    await press("Next page");
    expect(shown()).toBe("Page 3–4 of 12");
    await press("Previous page");
    expect(shown()).toBe("Page 1–2 of 12");
  });

  it("turns by the arrow keys, but not while a text box has them", async () => {
    render(<BookView />);
    await key("ArrowRight");
    expect(shown()).toBe("Page 3–4 of 12");
    await key("ArrowLeft");
    await key("ArrowLeft");
    expect(shown()).toBe("Page 1–2 of 12");

    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowRight" }));
    expect(shown()).toBe("Page 1–2 of 12");
  });

  it("keeps what was written on a page that was turned away from", async () => {
    render(<BookView />);
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Sea air" } });
    await press("Next page");
    expect(screen.queryByRole("textbox")).toBeNull();
    // Gone once it has faded away.
    await waitFor(() => expect(screen.queryByRole("group", { name: "Sea air" })).toBeNull());
    await press("Previous page");
    expect(screen.getByRole("group", { name: "Sea air" })).toBeDefined();
  });

  it("leaves the keyboard in the book when the page it was on is turned away", async () => {
    render(<BookView />);
    const first = screen.getByRole("group", { name: "Page 1. Press Enter to write." });
    act(() => first.focus());
    await act(async () => fireEvent.keyDown(first, { key: "ArrowRight" }));
    await waitFor(() => expect(first.isConnected).toBe(false));
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Open book" }));
  });

  it("moves, resizes, and tilts a selected box by buttons, with no dragging (WCAG 2.5.7)", async () => {
    render(<BookView />);
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Sea air" } });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" }));

    const box = () => screen.getByRole("group", { name: "Sea air" });
    const place = () => [box().style.left, box().style.top, box().style.width].map(parseFloat);
    const [left, top, width] = place();
    await press("Move right");
    await press("Move down");
    await press("Narrower");
    expect(place()[0]).toBe(left + 8);
    expect(place()[1]).toBe(top + 8);
    expect(place()[2]).toBe(width - 24);
    await press("Tilt right");
    expect(box().style.transform).toBe("rotate(3deg)");
    await press("Tilt left");
    await press("Move left");
    await press("Move up");
    await press("Wider");
    expect(place()[2]).toBe(width);
  });

  it("gives the page buttons back once nothing is selected", async () => {
    render(<BookView />);
    const first = screen.getByRole("group", { name: "Page 1. Press Enter to write." });
    fireEvent.keyDown(first, { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Sea air" } });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" }));
    expect(screen.queryByRole("button", { name: "Next page" })).toBeNull();
    await act(async () => {
      fireEvent.pointerDown(first);
      fireEvent.click(first);
    });
    expect(screen.getByRole("button", { name: "Next page" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Move right" })).toBeNull();
  });

  it("says which keys move a text box", async () => {
    render(<BookView />);
    fireEvent.keyDown(screen.getByRole("group", { name: "Page 1. Press Enter to write." }), { key: "Enter" });
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Sea air" } });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" }));
    const hint = screen.getByRole("group", { name: "Sea air" }).getAttribute("aria-describedby");
    expect(document.getElementById(hint!)?.textContent).toMatch(/Arrow keys move it/);
  });
});
