// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setThemeMode, THEME_MODE_KEY, themeModeScript } from "./theme-mode";

const root = document.documentElement;
const barColour = () => document.querySelector('meta[name="theme-color"]')?.getAttribute("content");

/** A device whose preference for dark can change while the page is open. */
function device(prefersDark: boolean) {
  const listeners: Array<() => void> = [];
  const media = {
    matches: prefersDark,
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
  };
  vi.stubGlobal("matchMedia", () => media);
  return {
    prefersDark(next: boolean) {
      media.matches = next;
      listeners.forEach((listener) => listener());
    },
  };
}

/** What the browser does with the inline script in <head>. */
const loadPage = () => new Function(themeModeScript())();

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  delete root.dataset.theme;
  delete root.dataset.themeMode;
  document.head.innerHTML =
    '<meta name="theme-color" content="#day" data-light="#day" data-dark="#night">';
});

describe("theme mode before the first paint", () => {
  it("is dark at a first visit, even on a device that prefers light, and colours the browser's bar", () => {
    device(false);
    loadPage();
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.themeMode).toBe("dark");
    expect(barColour()).toBe("#night");
  });

  it("is light when light was chosen", () => {
    device(true);
    localStorage.setItem(THEME_MODE_KEY, "light");
    loadPage();
    expect(root.dataset.theme).toBe("light");
    expect(barColour()).toBe("#day");
  });

  it("follows the device in system mode, also when the device changes later", () => {
    const phone = device(true);
    localStorage.setItem(THEME_MODE_KEY, "system");
    loadPage();
    expect(root.dataset.theme).toBe("dark");
    phone.prefersDark(false);
    expect(root.dataset.theme).toBe("light");
    expect(barColour()).toBe("#day");
    expect(root.dataset.themeMode).toBe("system");
  });

  it("keeps a chosen mode when the device changes", () => {
    const phone = device(false);
    loadPage();
    phone.prefersDark(false);
    expect(root.dataset.theme).toBe("dark");
  });

  it("is dark when the stored value is not a mode", () => {
    device(true);
    localStorage.setItem(THEME_MODE_KEY, "sepia");
    loadPage();
    expect(root.dataset.theme).toBe("dark");
  });

  it("is dark when the browser refuses storage", () => {
    device(false);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(loadPage).not.toThrow();
    expect(root.dataset.theme).toBe("dark");
  });
});

describe("choosing a theme mode", () => {
  it("applies at once and is remembered at the next visit", () => {
    device(false);
    loadPage();
    setThemeMode("light");
    expect(root.dataset.theme).toBe("light");
    delete root.dataset.theme;
    loadPage();
    expect(root.dataset.theme).toBe("light");
  });

  it("still applies when the browser refuses to store it", () => {
    device(false);
    loadPage();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    setThemeMode("light");
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.themeMode).toBe("light");
  });
});
