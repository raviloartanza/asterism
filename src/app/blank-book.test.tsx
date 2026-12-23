// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BlankBook } from "./blank-book";

vi.mock("./book-view", () => ({ BookView: () => <div>the open book</div> }));
afterEach(cleanup);

const take = () =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Take a blank book" }));
    await vi.dynamicImportSettled();
  });

describe("the way into a book, until the shelf is there", () => {
  it("opens a blank book and adds a step the browser's Back can take away", async () => {
    render(<BlankBook />);
    const before = window.history.length;
    await take();
    expect(screen.getByText("the open book")).toBeDefined();
    expect(window.history.length).toBe(before + 1);
  });

  it("closes the book on Back", async () => {
    render(<BlankBook />);
    await take();
    act(() => void window.dispatchEvent(new PopStateEvent("popstate", { state: null })));
    expect(screen.queryByText("the open book")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Take a blank book" }));
  });
});
