"use client";

/** *Lines*: alignment, letter spacing, line spacing (DESIGN.md, Layout). */
import { GoldTile } from "./gold-tile";
import * as icons from "./icons/editor-meanings";
import type { Meaning } from "./icons/editor-meanings";
import { TEXT_DEFAULTS } from "@/book/new";
import { LETTER_SPACING, LINE_SPACING, type TextBox } from "@/book/types";
import type { TextActions } from "./offers";
import { Act, Part } from "./panel-row";
import { Slider } from "./slider";

const ALIGNS: [TextBox["align"], string, Meaning][] = [
  ["left", "Align left", icons.alignLeft],
  ["centre", "Align centre", icons.alignCentre],
  ["right", "Align right", icons.alignRight],
];

export function LinesPart({ actions }: { actions: TextActions }) {
  const { item, paper, look } = actions;
  return (
    <Part id="lines" name="Lines">
      <div role="group" aria-label="Alignment" className="segments">
        <GoldTile />
        {ALIGNS.map(([align, name, icon]) => (
          <Act key={align} name={name} icon={icon} pressed={item.align === align} press={() => look({ align })} />
        ))}
      </div>
      <Slider
        name="Letter spacing"
        value={item.letterSpacing}
        {...LETTER_SPACING}
        step={0.01}
        rest={TEXT_DEFAULTS.letterSpacing}
        said={(share) => `${share > 0.004 ? "+" : ""}${Math.round(share * 100)}%`}
        onChange={(letterSpacing, hold) => look({ letterSpacing }, hold)}
      />
      <Slider
        name="Line spacing"
        value={item.lineSpacing}
        {...LINE_SPACING}
        step={0.05}
        rest={TEXT_DEFAULTS.lineSpacing}
        said={(times) => times.toFixed(2)}
        onChange={(lineSpacing, hold) => look({ lineSpacing }, hold)}
      />
      {(paper.kind === "lined" || paper.kind === "squared") && <p className="panel-note">Lines here keep the paper’s pace.</p>}
    </Part>
  );
}
