"use client";

import { useSyncExternalStore } from "react";
import { setThemeMode } from "./theme-mode";

const MODES = [
  { mode: "light", name: "Light" },
  { mode: "dark", name: "Dark" },
  { mode: "system", name: "System" },
] as const;

const noChanges = () => () => {};
const chosenMode = () => document.documentElement.dataset.themeMode ?? "light";
const unknownOnTheServer = () => null;

/** A plain control for theme mode. It appears once JavaScript can answer it. */
export function ThemeModeControl() {
  const current = useSyncExternalStore(noChanges, chosenMode, unknownOnTheServer);
  if (!current) return null;

  return (
    <fieldset className="flex min-w-0 flex-wrap justify-end gap-1 rounded-panel border border-border bg-surface-raised p-1 text-label text-text shadow-1">
      <legend className="sr-only">Theme mode</legend>
      {MODES.map(({ mode, name }) => (
        <label
          key={mode}
          className="flex min-h-11 min-w-11 grow cursor-pointer items-center justify-center rounded-control px-3 transition-colors duration-(--duration-feedback) ease-feedback hover:bg-surface-dim has-checked:bg-action has-checked:text-on-action has-checked:inset-ring has-checked:inset-ring-border has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-focus forced-colors:has-checked:bg-[Highlight] forced-colors:has-checked:text-[HighlightText] forced-colors:has-checked:forced-color-adjust-none"
        >
          <input
            type="radio"
            name="theme-mode"
            value={mode}
            defaultChecked={mode === current}
            onChange={() => setThemeMode(mode)}
            className="sr-only"
          />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
