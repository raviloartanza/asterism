"use client";

/**
 * Theme in the dock (DESIGN.md, Layout: the dock): one piece that opens three over the dock,
 * light, dark, and system. The pieces are radios of one group, so that the arrows go from one
 * mode to the next and the mode is seen at once; a press on one puts them away again.
 */
import { useRef, useState, useSyncExternalStore } from "react";
import { dark, light, system, theme } from "./icons/closed";
import { Icon } from "./icons/icon";
import { setThemeMode } from "./theme-mode";

const MODES = [
  { mode: "light", name: "Light", cut: light },
  { mode: "dark", name: "Dark", cut: dark },
  { mode: "system", name: "System", cut: system },
] as const;

const noChanges = () => () => {};
const chosenMode = () => document.documentElement.dataset.themeMode ?? "dark";
const unknownOnTheServer = () => null;

export function ThemeModeControl() {
  // Which mode is chosen only the browser knows: the three appear once JavaScript can answer.
  const current = useSyncExternalStore(noChanges, chosenMode, unknownOnTheServer);
  const piece = useRef<HTMLButtonElement>(null);
  const pieces = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const away = () => pieces.current?.hidePopover?.();

  return (
    <>
      <button
        ref={piece}
        type="button"
        className="piece theme-piece"
        data-piece="theme"
        data-tip="Theme"
        popoverTarget="theme-modes"
        aria-expanded={open}
      >
        <Icon cut={theme} size={22} />
        <span className="piece-name">Theme</span>
      </button>
      <div
        ref={pieces}
        id="theme-modes"
        popover="auto"
        className="theme-modes plate"
        data-controls
        data-chrome
        onBeforeToggle={(event) => {
          if (event.newState !== "open") return;
          // Over the piece that opened them, within the window.
          const at = piece.current!.getBoundingClientRect();
          const middle = Math.min(Math.max(at.left + at.width / 2, 120), window.innerWidth - 120);
          Object.assign(pieces.current!.style, { left: `${middle}px`, bottom: `${window.innerHeight - at.top + 14}px` });
        }}
        onToggle={(event) => {
          const opened = event.newState === "open";
          setOpen(opened);
          if (opened) pieces.current?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
          else if (document.activeElement === document.body || pieces.current?.contains(document.activeElement)) {
            piece.current?.focus({ preventScroll: true });
          }
        }}
      >
        {current && (
          <fieldset>
            <legend className="sr-only">Theme mode</legend>
            {MODES.map(({ mode, name, cut }) => (
              <label key={mode} className="piece">
                <input
                  type="radio"
                  name="theme-mode"
                  value={mode}
                  defaultChecked={mode === current}
                  onChange={() => setThemeMode(mode)}
                  // A press takes the mode and is done; the arrows go on choosing.
                  onClick={(event) => event.detail > 0 && away()}
                  onKeyDown={(event) => event.key === "Enter" && away()}
                  className="sr-only"
                />
                <Icon cut={cut} size={22} />
                <span className="piece-name">{name}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
    </>
  );
}
