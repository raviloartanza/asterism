"use client";

/**
 * The rail of the editor (DESIGN.md, Layout and Spacing): at the left edge from the top of the
 * window to its foot, back to the closed book, the sections of the left panel, and at its foot
 * Sky, each an icon alone. It is one stop for the Tab key, and it never goes.
 */
import { useEffect, type ReactNode } from "react";
import { SECTION_NAMES, SECTIONS, type Section } from "@/app/regions";
import { Button } from "./button";
import { along } from "./dock";
import { GoldTile } from "./gold-tile";
import { useMore } from "./use-more";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import { rove } from "./rove";
import { SkyHoldControl } from "./sky-hold-control";

export function Rail({
  section,
  onSection,
  onBack,
  children,
}: {
  /** The section whose panel stands open, if one does. */
  section: Section | null;
  /** A press on another changes what the panel holds; on the same one, folds it. */
  onSection: (section: Section | null) => void;
  onBack: () => void;
  /** What stands under back while the panel is folded: undo, redo, and the saved sign. */
  children?: ReactNode;
}) {
  const rail = useMore<HTMLDivElement>(true);
  useEffect(() => rove(rail.current!), [rail]);
  return (
    <>
      <div
        ref={rail}
        role="toolbar"
        aria-label="Sections"
        aria-orientation="vertical"
        className="rail"
        data-rail
        data-chrome
        data-controls
        data-keep-clear
        data-solid
        onKeyDown={along}
      >
        <GoldTile />
        <Button variant="quiet" className="rail-piece" data-piece="back" aria-label="Close the book" data-tip="Close the book" onClick={onBack}>
          <Icon of={icons.back} size={20} />
        </Button>
        {children}
        <span className="rail-line" aria-hidden="true" />
        {SECTIONS.map((one) => (
          <button
            key={one}
            type="button"
            className="rail-piece"
            data-piece={one}
            data-tool={one}
            aria-label={SECTION_NAMES[one]}
            data-tip={SECTION_NAMES[one]}
            aria-pressed={section === one}
            onClick={() => onSection(section === one ? null : one)}
          >
            <Icon of={icons[one]} size={20} />
          </button>
        ))}
        <span className="rail-foot">
          <SkyHoldControl inRail />
        </span>
      </div>
      {/* The sign that more of the rail follows below (editor.css). */}
      <span className="rail-more" aria-hidden="true" />
    </>
  );
}
