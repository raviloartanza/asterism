// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Shelf } from "./shelf";

afterEach(cleanup);

const shelf = (phone: boolean) =>
  render(
    <Shelf places={null} phone={phone} focusTake={false} onBook={vi.fn()}>
      {[<button key="replay">Replay the opening</button>, false]}
    </Shelf>,
  );

describe("the shelf's tags", () => {
  it("hang side by side on a wide screen", () => {
    shelf(false);
    expect(screen.getByRole("button", { name: "Replay the opening" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
  });

  it("are behind one tag on a phone, and Escape folds them away and gives the focus back", () => {
    shelf(true);
    const more = screen.getByRole("button", { name: "More" });
    expect(screen.queryByRole("button", { name: "Replay the opening" })).toBeNull();
    fireEvent.click(more);
    const replay = screen.getByRole("button", { name: "Replay the opening" });
    replay.focus();
    fireEvent.keyDown(replay, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Replay the opening" })).toBeNull();
    expect(document.activeElement).toBe(more);
  });
});
