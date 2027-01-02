"use client";

/**
 * Theme in the dock (DESIGN.md, Layout: the dock): one piece at whose press the dock shrinks to
 * three, light, dark, and system, the one in use in gold. It opens nothing over itself: while
 * the three stand here the dock's other pieces are put away by the styles. They are radios of
 * one group, so that the arrows go from one mode to the next and the mode is seen at once; a
 * press on one, Enter, or Space takes it, and a moment later the dock is as it was. A press
 * anywhere else brings the dock back and does nothing more.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { durationOf } from "./dock";
import { Icon } from "./icons/icon";
import * as icons from "./icons/meanings";
import { swallowClick } from "./swallow-click";
import { setThemeMode } from "./theme-mode";

const MODES = [
  { mode: "light", name: "Light", icon: icons.lightMode },
  { mode: "dark", name: "Dark", icon: icons.darkMode },
  { mode: "system", name: "System", icon: icons.systemMode },
] as const;

/** Whether a press was made on one of `labels`. */
function onOneOf(labels: NodeListOf<Element>, { target, clientX: x, clientY: y }: PointerEvent) {
  // While the sky changes, the browser gives every press to the page's root (theme-mode.ts),
  // and only where it was made says what was meant.
  if (target !== document.documentElement) return (target as Element).closest(".theme-modes label") !== null;
  return [...labels].some((label) => {
    const at = label.getBoundingClientRect();
    return x >= at.left && x <= at.right && y >= at.top && y <= at.bottom;
  });
}

const noChanges = () => () => {};
const chosenMode = () => document.documentElement.dataset.themeMode ?? "dark";
const unknownOnTheServer = () => null;

export function ThemeModeControl({
  onShow,
}: {
  /** The three modes are about to show: what a change of mode needs can be fetched. */
  onShow?: () => void;
}) {
  // Which mode is chosen only the browser knows: the three appear once JavaScript can answer.
  const current = useSyncExternalStore(noChanges, chosenMode, unknownOnTheServer);
  const piece = useRef<HTMLButtonElement>(null);
  const modes = useRef<HTMLFieldSetElement>(null);
  const [open, setOpen] = useState(false);
  /** The last key was an arrow: the click that comes of it only chooses, and ends nothing. */
  const arrowed = useRef(false);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The keyboard is to go back to "Theme" once the three are gone. */
  const back = useRef(false);

  const close = useCallback((toPiece: boolean) => {
    clearTimeout(leaving.current);
    back.current = toPiece;
    setOpen(false);
  }, []);

  /** A mode is taken: the sky begins to change, and a moment later the dock is as it was. */
  const taken = () => {
    clearTimeout(leaving.current);
    leaving.current = setTimeout(() => close(true), durationOf("--duration-choice"));
  };

  // Before the dock looks for a neighbour of what is gone: in to the mode in use, and back.
  useLayoutEffect(() => {
    if (open) modes.current!.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
    else if (back.current) {
      back.current = false;
      piece.current!.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const press = (event: PointerEvent) => {
      arrowed.current = false;
      if (onOneOf(modes.current!.querySelectorAll("label"), event)) return;
      event.preventDefault();
      event.stopPropagation();
      swallowClick();
      close(true);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close(true);
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      clearTimeout(leaving.current);
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("keydown", escape, true);
    };
  }, [open, close]);

  if (!open || !current) {
    return (
      <button
        ref={piece}
        type="button"
        className="piece theme-piece"
        data-piece="theme"
        data-tip="Theme"
        onClick={() => {
          onShow?.();
          setOpen(true);
        }}
      >
        <Icon of={icons.theme} size={20} />
        <span className="piece-name">Theme</span>
      </button>
    );
  }
  return (
    <fieldset
      ref={modes}
      className="theme-modes"
      // Gone on by the Tab key. A press takes no focus anywhere, so it says nothing here.
      onBlur={(event) => {
        const to = event.relatedTarget;
        if (to && !event.currentTarget.contains(to)) close(false);
      }}
    >
      <legend className="sr-only">Theme mode</legend>
      {MODES.map(({ mode, name, icon }) => (
        <label key={mode} className="piece" data-piece={`theme-${mode}`} data-tip={name}>
          <input
            type="radio"
            name="theme-mode"
            value={mode}
            defaultChecked={mode === current}
            className="sr-only"
            onChange={() => setThemeMode(mode)}
            // A press takes the mode and is done; the arrows go on choosing.
            onClick={(event) => (event.detail > 0 || !arrowed.current) && taken()}
            onKeyDown={(event) => {
              arrowed.current = event.key.startsWith("Arrow");
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              taken();
            }}
          />
          <Icon of={icon} size={20} />
          <span className="piece-name">{name}</span>
        </label>
      ))}
    </fieldset>
  );
}
