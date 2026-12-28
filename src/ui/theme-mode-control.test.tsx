// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { themeModeScript, THEME_MODE_KEY } from "./theme-mode";
import { ThemeModeControl } from "./theme-mode-control";

// The three take the place of "Theme" once it is pressed.
const radio = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });
const show = () => {
  render(<ThemeModeControl />);
  act(() => screen.getByRole("button", { name: "Theme" }).click());
};

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {} }));
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.themeMode;
  new Function(themeModeScript())();
});
afterEach(cleanup);

describe("ThemeModeControl", () => {
  it("offers light, dark, and system, with the current one selected", () => {
    show();
    expect(screen.getByRole("group", { name: "Theme mode" })).toBeDefined();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(radio("Dark").checked).toBe(true);
    expect(radio("Light").checked).toBe(false);
    expect(radio("System").checked).toBe(false);
  });

  it("applies and remembers the mode that is picked", async () => {
    show();
    await act(async () => fireEvent.click(radio("Light")));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_MODE_KEY)).toBe("light");
    expect(radio("Light").checked).toBe(true);
    expect(radio("Dark").checked).toBe(false);
  });

  // While the sky changes, the browser gives every press to the page's root: where the press
  // was made says what was meant.
  it("knows a press on one of the three while the sky changes, and one that is elsewhere", () => {
    show();
    screen.getAllByRole("radio").forEach((input, at) => {
      vi.spyOn(input.closest("label")!, "getBoundingClientRect").mockReturnValue(new DOMRect(100 * at, 0, 90, 44));
    });
    const press = (clientX: number) =>
      act(() => {
        document.documentElement.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, clientX, clientY: 20 }));
      });
    press(150);
    expect(screen.getByRole("group", { name: "Theme mode" })).toBeDefined();
    press(400);
    expect(screen.queryByRole("group", { name: "Theme mode" })).toBeNull();
  });

  it("offers no mode in the server's page, where nothing would answer it without JavaScript", () => {
    const page = renderToString(<ThemeModeControl />);
    // Only the piece that brings them is there, so that the dock does not jump; the styles
    // take it away where no script runs.
    expect(page).toContain(">Theme<");
    expect(page).not.toContain("radio");
  });
});
