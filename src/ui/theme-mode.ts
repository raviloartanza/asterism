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

export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_MODE_KEY, mode);
  } catch {
    // Not remembered, but shown for this visit.
  }
  applyThemeMode(THEME_MODE_KEY, mode);
}
