"use client";

/**
 * The title typed on the cover itself (DESIGN.md, Interface Components: Title). The cover's
 * own lettering shows each letter in gold; over it, and laid out as it is, stands a real text
 * field whose letters are not seen but whose caret is, so that the keyboard, input methods, and
 * screen readers have a field like any other. Enter, Escape, "Done", or a press elsewhere end
 * it. On a touch screen the book moves up until the title stands above the keyboard.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TITLE_MAX } from "@/book/title";
import { swallowClick } from "./swallow-click";

/** What of the window a keyboard is taken to leave, where the browser does not say. */
const LEFT = 0.55;
/** Room kept between the title and what stands on the keyboard. */
const ABOVE_KEYBOARD = 88;

export function CoverTitle({
  title,
  rows,
  onRename,
  onDone,
}: {
  /** The title as the book holds it. */
  title: string;
  /** The lines it takes on the cover. */
  rows: number;
  onRename: (title: string) => void;
  /** It is over; `back`: by the keyboard or by "Done", so that the keyboard goes back to "Title". */
  onDone: (back: boolean) => void;
}) {
  /** What is in the field as it is typed; the book holds it tidied. */
  const [typed, setTyped] = useState(title);
  const field = useRef<HTMLTextAreaElement>(null);
  const done = useRef(onDone);
  useLayoutEffect(() => {
    done.current = onDone;
  });

  useLayoutEffect(() => {
    // At once, while the press that asked for it still counts, or a phone shows no keyboard.
    const element = field.current!;
    element.focus({ preventScroll: true });
    element.setSelectionRange(element.value.length, element.value.length);
  }, []);

  useEffect(() => {
    const press = (event: PointerEvent) => {
      const target = event.target as Element;
      if (target === field.current || target.closest?.("[data-title-done]")) return;
      event.preventDefault();
      event.stopPropagation();
      swallowClick();
      done.current(false);
    };
    window.addEventListener("pointerdown", press, true);
    return () => window.removeEventListener("pointerdown", press, true);
  }, []);

  useEffect(() => {
    if (!window.matchMedia?.("(pointer: coarse)").matches) return;
    const element = field.current!;
    const book = element.closest<HTMLElement>(".closed-book")!;
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const lift = () => {
      const seen = viewport ? viewport.offsetTop + viewport.height : window.innerHeight * LEFT;
      // Where the title lies with nothing moved: offsets take no account of what moves it.
      const bottom = book.offsetTop - window.scrollY + element.offsetTop + element.offsetHeight / 2;
      book.style.setProperty("--lift", `${Math.max(0, bottom - (seen - ABOVE_KEYBOARD))}px`);
      root.style.setProperty("--keyboard", `${Math.max(0, window.innerHeight - seen)}px`);
    };
    lift();
    viewport?.addEventListener("resize", lift);
    viewport?.addEventListener("scroll", lift);
    return () => {
      viewport?.removeEventListener("resize", lift);
      viewport?.removeEventListener("scroll", lift);
      book.style.removeProperty("--lift");
      root.style.removeProperty("--keyboard");
    };
  }, [rows]);

  return (
    <textarea
      ref={field}
      className="cover-title-field"
      aria-label="Title"
      placeholder="Give it a title"
      autoComplete="off"
      enterKeyHint="done"
      maxLength={TITLE_MAX}
      rows={Math.max(1, rows)}
      value={typed}
      onChange={(event) => {
        const next = event.target.value.replace(/\s*[\r\n]+\s*/g, " ");
        setTyped(next);
        onRename(next);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" || (event.key === "Enter" && !event.nativeEvent.isComposing)) {
          event.preventDefault();
          event.stopPropagation();
          done.current(true);
        }
      }}
      onBlur={(event) => {
        // Left by the keyboard, or the window was: but not for "Done", which ends it itself.
        const to = event.relatedTarget as Element | null;
        if (!to?.closest("[data-title-done]") && event.currentTarget.isConnected) done.current(false);
      }}
    />
  );
}
