// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("night to day", () => {
  /** What the device answers, by a part of the question. */
  const answers = (yes: string[]) =>
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: yes.some((part) => query.includes(part)),
      addEventListener: () => {},
    }));

  /** A browser with view transitions: the change is made as it is asked for; it ends when told. */
  function browser() {
    const made: { skip: () => void; end: () => void }[] = [];
    Object.assign(document, {
      startViewTransition: (change: () => void) => {
        change();
        let end = () => {};
        const finished = new Promise<void>((done) => (end = done));
        const skip = vi.fn(() => end());
        made.push({ skip, end });
        return { ready: Promise.resolve(), finished, skipTransition: skip };
      },
    });
    return made;
  }

  /** A sky the canvas has taken over, which draws its own sunrise. */
  const LIVE = '<div class="sky" data-live></div>';

  beforeEach(() => {
    delete root.dataset.turning;
    root.removeAttribute("data-sky-still");
    document.body.innerHTML = "";
    root.dataset.theme = "dark";
  });
  afterEach(() => void Reflect.deleteProperty(document, "startViewTransition"));

  const over = () => new Promise((done) => setTimeout(done));

  it.each([
    ["the plates changing quickly over a sky that rises", LIVE, [], "quick"],
    ["a cross-fade where no sky can rise", "", [], "fade"],
    ["a cross-fade on a device that asks for less motion", LIVE, ["reduced-motion"], "fade"],
  ])("is seen as %s", async (_, sky, yes, way) => {
    answers(yes);
    document.body.innerHTML = sky;
    const made = browser();
    setThemeMode("light");
    expect(made).toHaveLength(1);
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.turning).toBe(way);
    made[0].end();
    await over();
    expect(root.dataset.turning).toBeUndefined();
  });

  it("is a cross-fade while the sky is held still", () => {
    answers([]);
    browser();
    document.body.innerHTML = LIVE;
    root.setAttribute("data-sky-still", "");
    setThemeMode("light");
    expect(root.dataset.turning).toBe("fade");
  });

  it("is quick in an open book", () => {
    answers(["min-width"]);
    browser();
    document.body.innerHTML = '<div class="open-book"></div>';
    setThemeMode("light");
    expect(root.dataset.turning).toBe("quick");
  });

  it("is not acted when what is shown stays", () => {
    answers(["color-scheme: dark"]);
    const made = browser();
    setThemeMode("system");
    expect(made).toHaveLength(0);
    expect(root.dataset.themeMode).toBe("system");
  });

  it("is cut short by a press, which still reaches what was pressed", async () => {
    answers([]);
    const made = browser();
    document.body.innerHTML = "<label><span>Dark</span></label>";
    const label = document.querySelector("label")!;
    const click = vi.spyOn(label, "click");
    Object.assign(document, { elementFromPoint: () => label.firstChild });
    setThemeMode("light");
    // While it runs the browser gives every press to the page's root.
    root.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(made[0].skip).toHaveBeenCalled();
    root.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    expect(click).toHaveBeenCalledOnce();
    await over();
  });

  it("counts a press that comes before the change before it has been made", () => {
    answers([]);
    // The browser first takes the old picture, and only then asks for the change.
    let change = () => {};
    Object.assign(document, {
      startViewTransition: (asked: () => void) => {
        change = asked;
        return { ready: Promise.resolve(), finished: new Promise<void>(() => {}), skipTransition: () => {} };
      },
    });
    setThemeMode("light");
    setThemeMode("dark");
    change();
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.themeMode).toBe("dark");
  });

  // A press or a second change skips the transition, and one asked for too late is given up:
  // the browser says so by `ready`, which fails the run here if nothing listens.
  it.each(["AbortError", "TimeoutError"])("changes all the same, and quietly, where the browser gives the passage up (%s)", async (name) => {
    answers([]);
    Object.assign(document, {
      startViewTransition: (change: () => void) => {
        change();
        return { ready: Promise.reject(new DOMException("given up", name)), finished: Promise.resolve(), skipTransition: () => {} };
      },
    });
    setThemeMode("light");
    await over();
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.turning).toBeUndefined();
  });

  it("leaves a press that reached its target to the browser", async () => {
    answers([]);
    browser();
    document.body.innerHTML = "<button>Dark</button>";
    const button = document.querySelector("button")!;
    const click = vi.spyOn(button, "click");
    Object.assign(document, { elementFromPoint: () => button });
    setThemeMode("light");
    button.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    button.dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    expect(click).not.toHaveBeenCalled();
    await over();
  });
});
