"use client";

/**
 * The paper tags that hang from the shelf's edge (DESIGN.md, Layout and Spacing). On a phone
 * they are behind one that unfolds.
 */
import { useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** Where the tags hang on the screen, taken from the drawing of the shelf. */
export type Places = { tags: { x: number; y: number; width: number } };

const at = (x: number, y: number, width?: number) =>
  ({ "--x": `${x}px`, "--y": `${y}px`, ...(width && { "--width": `${width}px` }) }) as CSSProperties;

export function Shelf({
  places,
  phone,
  children,
}: {
  places: Places | null;
  phone: boolean;
  /** The tags, each of them one thing to do. */
  children: ReactNode[];
}) {
  const more = useRef<HTMLButtonElement>(null);
  const [unfolded, setUnfolded] = useState(false);
  const panel = useId();

  return (
      <div
        className="shelf-tags"
        style={places ? at(places.tags.x, places.tags.y, places.tags.width) : undefined}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !unfolded) return;
          setUnfolded(false);
          // The focus may be on a tag that folds away with the panel.
          more.current?.focus();
        }}
      >
        {phone && (
          <div className="shelf-tag">
            <button
              ref={more}
              type="button"
              className="tag-face"
              aria-expanded={unfolded}
              aria-controls={panel}
              onClick={() => setUnfolded((was) => !was)}
            >
              More
            </button>
          </div>
        )}
        <ul id={panel} className={phone ? "shelf-panel" : "shelf-row"} hidden={phone && !unfolded}>
          {children.filter(Boolean).map((child, i) => (
            <li key={i} className={phone ? "shelf-entry" : "shelf-tag"}>
              {child}
            </li>
          ))}
        </ul>
      </div>
  );
}
