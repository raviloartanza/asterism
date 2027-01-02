"use client";

/**
 * What the dock holds while Draw is in use (DESIGN.md, Drawing: "Draw in use"): the four
 * tools, width and colour, the page buttons where they stand, and "Done". Width and colour
 * open a small plate, whose code comes with the panels'.
 */
import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import type { Draw } from "@/app/use-draw";
import { inkOn, type DrawTool, type Paper } from "@/book/types";
import { readyFoil } from "@/page/foil";
import { whenIdle } from "@/page/when-idle";
import { BarPlate } from "./bar-plate";
import { Piece } from "./dock";
import { done } from "./icons/closed";
import type { Cut } from "./icons/burin.mts";
import { eraser, gold, marker, pen, widths } from "./icons/open";
import { swatchName } from "./swatches";

const TOOLS: { tool: DrawTool; name: string; cut: Cut }[] = [
  { tool: "pen", name: "Pen", cut: pen },
  { tool: "marker", name: "Marker", cut: marker },
  { tool: "gold", name: "Gold", cut: gold },
  { tool: "eraser", name: "Eraser", cut: eraser },
];

export type DrawPlate = "width" | "colour";
export type DrawPlateProps = {
  kind: DrawPlate;
  draw: Draw;
  paper: Paper;
  /** CSS pixels to a page unit, as the page is shown. */
  scale: number;
  /** "More colours": the panel with the free picker. */
  onMore: () => void;
};

export function DrawTools({
  draw,
  paper,
  scale,
  nav,
  Content,
  unreached,
  onPlate,
  onMore,
  onDone,
}: {
  draw: Draw;
  /** Of the page the tools act on: the colours are shown as on it. */
  paper: Paper;
  scale: number;
  /** The page buttons, where there is room for them in the dock. */
  nav: ReactNode;
  /** What the plates hold, once its code is here: `onPlate` asks for it. */
  Content?: ComponentType<DrawPlateProps>;
  unreached?: ReactNode;
  onPlate: () => void;
  onMore: () => void;
  onDone: (byKeys: boolean) => void;
}) {
  const { settings } = draw;
  const [open, setOpen] = useState<{ kind: DrawPlate; byKey: boolean } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  // Gold in hand: the leaf is made ready before the first line asks for it.
  useEffect(() => (settings.tool === "gold" ? whenIdle(readyFoil) : undefined), [settings.tool]);
  // Opened by a pointer, the keyboard stays in the dock: Escape puts the plate away, and no
  // more, before anything else takes it for "Done".
  useEffect(() => {
    if (!open) return;
    const away = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(null);
    };
    window.addEventListener("keydown", away, true);
    return () => window.removeEventListener("keydown", away, true);
  }, [open]);
  const width = useRef<HTMLButtonElement>(null);
  const colour = useRef<HTMLButtonElement>(null);
  const press = (kind: DrawPlate) => (event: { detail: number }) => {
    onPlate();
    setOpen(open?.kind === kind ? null : { kind, byKey: event.detail === 0 });
  };
  const ink = settings.tool === "pen" ? settings.pen : settings.tool === "marker" ? settings.marker : null;
  const colourName =
    settings.tool === "gold" ? `${settings.metal === "gold" ? "Gold" : "Silver"} foil` : ink && swatchName(ink);
  return (
    <>
      {TOOLS.map(({ tool, name, cut }) => (
        <Piece
          key={tool}
          id={`tool-${tool}`}
          cut={cut}
          name={name}
          aria-pressed={settings.tool === tool}
          onClick={() => {
            close();
            draw.pick(tool);
          }}
        />
      ))}
      <span className="groove dock-groove-nav" data-piece="groove-tools" aria-hidden="true" />
      <Piece
        ref={width}
        id="width"
        cut={widths}
        name="Width"
        aria-haspopup="dialog"
        aria-expanded={open?.kind === "width"}
        onClick={press("width")}
      />
      <Piece
        ref={colour}
        id="colour"
        name="Colour"
        aria-label={colourName ? `Colour: ${colourName}` : "Colour"}
        aria-haspopup="dialog"
        aria-expanded={open?.kind === "colour"}
        disabled={settings.tool === "eraser"}
        onClick={press("colour")}
      >
        <span
          className="bar-dab piece-dab"
          data-finish={settings.tool === "gold" ? settings.metal : "ink"}
          style={ink ? { background: ink.startsWith("#") ? ink : `var(--color-${inkOn(ink, paper.tone)})` } : undefined}
        />
      </Piece>
      {nav && (
        <>
          <span className="groove dock-groove-nav" data-piece="groove-nav" aria-hidden="true" />
          {nav}
        </>
      )}
      <span className="groove dock-groove-nav" data-piece="groove-done" aria-hidden="true" />
      <Piece id="done" data-draw-tools cut={done} name="Done" variant="primary" onClick={(event) => onDone(event.detail === 0)} />
      {open && (
        <BarPlate kind={open.kind} byKey={open.byKey} item="" piece={open.kind === "width" ? width : colour} onClose={close}>
          {unreached ||
            (Content && (
              <Content
                kind={open.kind}
                draw={draw}
                paper={paper}
                scale={scale}
                onMore={() => {
                  close();
                  onMore();
                }}
              />
            ))}
        </BarPlate>
      )}
    </>
  );
}
