// @vitest-environment jsdom
// The rail of the editor (DESIGN.md, Layout and Spacing).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Rail } from "./rail";

afterEach(cleanup);

const rail = (more: Partial<Parameters<typeof Rail>[0]> = {}) => (
  <Rail section="paper" onSection={() => {}} onBack={() => {}} {...more} />
);
const names = () => screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"));

describe("the rail", () => {
  it("holds back, the sections in their order, and Sky at its foot, each an icon alone", () => {
    render(rail());
    expect(screen.getByRole("toolbar", { name: "Sections" }).getAttribute("aria-orientation")).toBe("vertical");
    expect(names()).toEqual(["Close the book", "Stickers", "Photos", "Styles", "Paper", "Pages", "Hold the sky still"]);
    for (const button of screen.getAllByRole("button")) {
      expect(button.getAttribute("data-tip")).toBe(button.getAttribute("aria-label"));
      expect(button.querySelector(".piece-name")).toBeNull();
    }
  });

  it("marks the open section, opens another by a press on it, and folds by a press on its own", () => {
    const onSection = vi.fn();
    render(rail({ onSection }));
    expect(screen.getByRole("button", { name: "Paper" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Pages" }));
    fireEvent.click(screen.getByRole("button", { name: "Paper" }));
    expect(onSection.mock.calls).toEqual([["pages"], [null]]);
  });

  it("holds what the folded panel's head held, under back", () => {
    render(rail({ section: null, children: <button type="button" aria-label="Undo" /> }));
    expect(names().slice(0, 3)).toEqual(["Close the book", "Undo", "Stickers"]);
  });

  // A window lower than all it holds cuts its foot off, Sky with it (DESIGN.md, In a low window).
  it("says that more follows below, until it has been scrolled there", () => {
    const heights = { clientHeight: 390, scrollHeight: 419 };
    for (const [name, value] of Object.entries(heights)) {
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value });
    }
    try {
      render(rail());
      const bar = screen.getByRole("toolbar", { name: "Sections" });
      expect(bar.dataset.more).toBe("down");
      bar.scrollTop = 29;
      fireEvent.scroll(bar);
      expect(bar.dataset.more).toBe("up");
    } finally {
      for (const name of Object.keys(heights)) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
    }
  });

  it("is one stop for the Tab key, and the arrows go along it", () => {
    render(rail());
    const stops = () => screen.getAllByRole("button").filter((button) => button.tabIndex === 0);
    expect(stops()).toHaveLength(1);
    const paper = screen.getByRole("button", { name: "Paper" });
    expect(stops()[0]).toBe(paper);
    paper.focus();
    fireEvent.keyDown(paper, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Pages" }));
    fireEvent.keyDown(document.activeElement!, { key: "ArrowUp" });
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close the book" }));
  });
});
