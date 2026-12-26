/** Theme mode (PRD FR-29): dark, light, or as the device says. It starts dark. */
export type ThemeMode = "light" | "dark" | "system";

export const THEME_MODE_KEY = "asterism.themeMode";

// Sets `data-theme` (what is shown) and `data-theme-mode` (what was chosen) on <html>.
// It also runs as source text in <head>, before the first paint (themeModeScript),
// so it takes everything it needs as arguments and uses nothing else from this file.
function applyThemeMode(key: string, chosen?: string) {
  let mode: string | null | undefined = chosen;
  if (!mode) {
    try {
      mode = localStorage.getItem(key);
    } catch {
      // The browser refuses storage: the default applies.
    }
  }
  if (mode !== "light" && mode !== "system") mode = "dark";
  const dark =
    mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

  const root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.themeMode = mode;

  const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (bar) bar.content = (dark ? bar.dataset.dark : bar.dataset.light) ?? bar.content;
}

function startThemeMode(apply: typeof applyThemeMode, key: string) {
  apply(key);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () =>
    apply(key, document.documentElement.dataset.themeMode),
  );
}

/** The inline script that runs before the first paint. */
export function themeModeScript(): string {
  return `(${startThemeMode})(${applyThemeMode}, ${JSON.stringify(THEME_MODE_KEY)})`;
}

/** How the change from night to day, or back, is seen (DESIGN.md, Night to day). */
function passage() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "calm";
  // In an open book the interface changes quickly, and the sky follows unseen.
  if (document.querySelector(".open-book")) return "quick";
  return matchMedia("(min-width: 64rem) and (pointer: fine)").matches ? "reveal" : "fade";
}

/** Stops listening for a press, for the transition under way. */
let unhear = () => {};

/**
 * Makes a change of theme as a view transition: the old picture gives way to the new one by the
 * styles (globals.css). A press cuts it short. While it runs, the browser gives every press to
 * the page's root and not to what stands there, so that press is handed on by hand: the control
 * stays usable throughout.
 */
function turn(change: () => void) {
  if (!document.startViewTransition) return change();
  const root = document.documentElement;
  unhear();
  root.dataset.turning = passage();
  const transition = document.startViewTransition(change);

  const hand = (up: PointerEvent) => {
    const pressed = document.elementFromPoint(up.clientX, up.clientY)?.closest<HTMLElement>("button, a, label");
    pressed?.click();
    // A finger's press stays with the root, so the browser takes it for a press outside an open
    // menu and closes it. The one pressed in comes back.
    const menu = pressed?.closest<HTMLElement>("[popover]");
    if (menu) setTimeout(() => void (menu.matches(":popover-open") || menu.showPopover()));
  };
  const cut = (down: Event) => {
    transition.skipTransition();
    if (down.target === root) addEventListener("pointerup", hand, { capture: true, once: true });
  };
  addEventListener("pointerdown", cut, { capture: true, once: true });
  const mine = (unhear = () => removeEventListener("pointerdown", cut, { capture: true }));
  void transition.finished.finally(() => {
    mine();
    // Another may have begun meanwhile: it says for itself how it is seen.
    if (unhear === mine) delete root.dataset.turning;
  });
}

/**
 * The mode last asked for. The browser makes a change some moments after it is asked for, and
 * a press can come in between: the change then applies what was chosen last.
 */
let wanted: ThemeMode = "dark";

export function setThemeMode(mode: ThemeMode) {
  wanted = mode;
  try {
    localStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Not remembered, but shown for this visit.
  }
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  const apply = () => applyThemeMode(THEME_MODE_KEY, wanted);
  if ((document.documentElement.dataset.theme === "dark") === dark) apply();
  else turn(apply);
}
