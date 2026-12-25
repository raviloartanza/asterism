"use client";

/**
 * The closed book as a drawing, seen straight from the front (docs/ARCHITECTURE.md, Sky, cover,
 * scene): what the first paint shows, and the book's one button. The cover carries the title and,
 * with a later part, the constellation, and nothing else (PRD FR-08).
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type Ref, type RefObject } from "react";
import { CLOSED_BOOK } from "@/book/closed-book";
import { titleLines } from "@/book/title";

/** The title's size and the room it has across the cover, in the cover's page units. */
const LETTERING = 84;
const ACROSS = CLOSED_BOOK.width * 0.76;

type Set = { title: string; lines: string[]; scale: number };

/** One line, until the browser can tell how wide the letters are. */
const unmeasured = (title: string): Set => ({ title, lines: title ? [title] : [], scale: 1 });

function useTitleLines(title: string, lettering: RefObject<HTMLElement | null>) {
  const [set, setSet] = useState<Set>(() => unmeasured(title));

  useEffect(() => {
    const element = lettering.current;
    const context = title && element ? document.createElement("canvas").getContext("2d") : null;
    if (!context || !element) return;
    let gone = false;
    const font = `${LETTERING}px ${getComputedStyle(element).fontFamily}`;
    const measure = () => {
      if (gone) return;
      context.font = font;
      setSet({ title, ...titleLines(title, (text) => context.measureText(text).width, ACROSS) });
    };
    // Measured once the cover's typeface is there, or in its stand-in where it cannot be had.
    void (document.fonts?.load(font, title) ?? Promise.resolve()).then(measure, measure);
    return () => {
      gone = true;
    };
  }, [title, lettering]);

  return set.title === title ? set : unmeasured(title);
}

export function ClosedBook({
  title,
  busy = false,
  onOpen,
  ref,
}: {
  title: string;
  /** The open book is on its way. */
  busy?: boolean;
  onOpen: () => void;
  ref?: Ref<HTMLButtonElement>;
}) {
  const id = useId();
  const lettering = useRef<HTMLSpanElement>(null);
  const { lines, scale } = useTitleLines(title, lettering);

  return (
    <button
      ref={ref}
      type="button"
      className="closed-book"
      aria-label="Open the book"
      aria-describedby={title ? id : undefined}
      aria-busy={busy || undefined}
      onClick={() => {
        if (!busy) onOpen();
      }}
      style={
        {
          "--cover-ratio": CLOSED_BOOK.width / CLOSED_BOOK.height,
          "--height-share": CLOSED_BOOK.heightShare,
          "--width-share": CLOSED_BOOK.widthShare,
          "--title-size": LETTERING / CLOSED_BOOK.width,
          "--title-scale": scale,
        } as CSSProperties
      }
    >
      <span className="closed-book-cover" aria-hidden="true" />
      <span ref={lettering} id={id} className="closed-book-title">
        {lines.map((line, at) => (
          <span key={at} data-line>
            {line}
          </span>
        ))}
      </span>
      {busy && <span aria-hidden="true" className="busy-line" />}
    </button>
  );
}
