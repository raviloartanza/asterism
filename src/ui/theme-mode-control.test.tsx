// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { themeModeScript, THEME_MODE_KEY } from "./theme-mode";
import { ThemeModeControl } from "./theme-mode-control";

const radio = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });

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
    render(<ThemeModeControl />);
    expect(screen.getByRole("group", { name: "Theme mode" })).toBeDefined();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(radio("Dark").checked).toBe(true);
    expect(radio("Light").checked).toBe(false);
    expect(radio("System").checked).toBe(false);
  });

  it("applies and remembers the mode that is picked", async () => {
    render(<ThemeModeControl />);
    await act(async () => fireEvent.click(radio("Light")));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_MODE_KEY)).toBe("light");
    expect(radio("Light").checked).toBe(true);
    expect(radio("Dark").checked).toBe(false);
  });

  it("is not in the server's page, where nothing would answer it without JavaScript", () => {
    expect(renderToString(<ThemeModeControl />)).toBe("");
  });
});
