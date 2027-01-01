"use client";

/** Any colour: found by its hue and its depth, or given as its code (DESIGN.md, Color). */
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { codeOf, figuresOf, hexOf, HUES } from "@/book/colour";
import { Slider } from "./slider";

/** Where the sliders stand for writing that is in a named colour: a red of middle depth. */
const BEGIN = { hue: 30, depth: 55 };

export function ColourPicker({
  colour,
  enter,
  onPick,
}: {
  colour: string;
  /** The keyboard goes into it as it opens. */
  enter: boolean;
  onPick: (code: string, hold: object) => void;
}) {
  const picker = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (enter) picker.current!.querySelector("input")!.focus();
  }, [enter]);
  const own = colour.startsWith("#") ? colour.toLowerCase() : null;
  // The two figures are kept as they were set: found again from a code, a rounding would
  // move the slider under the visitor's hand.
  const [figures, setFigures] = useState(() => (own ? figuresOf(own) : BEGIN));
  const [typed, setTyped] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const shown = own ?? hexOf(figures.hue, figures.depth);
  const set = (next: typeof figures, hold: object) => {
    setFigures(next);
    setWrong(false);
    setTyped(null);
    onPick(hexOf(next.hue, next.depth), hold);
  };
  const take = () => {
    if (typed === null) return;
    const code = codeOf(typed);
    setWrong(!code);
    if (!code) return;
    setTyped(null);
    setFigures(figuresOf(code));
    onPick(code, {});
  };
  return (
    <div ref={picker} className="picker" style={{ "--hues": HUES, "--hue": figures.hue, "--shown": shown, "--pale": hexOf(figures.hue, 0), "--full": hexOf(figures.hue, 55), "--deep": hexOf(figures.hue, 100) } as CSSProperties}>
      <Slider
        name="Hue"
        className="picker-hue"
        value={figures.hue}
        min={0}
        max={359}
        step={1}
        rest={BEGIN.hue}
        said={(hue) => `${hue}°`}
        onChange={(hue, hold) => set({ ...figures, hue }, hold)}
      />
      <Slider
        name="Depth"
        className="picker-depth"
        value={figures.depth}
        min={0}
        max={100}
        step={1}
        rest={BEGIN.depth}
        said={(depth) => `${depth}%`}
        onChange={(depth, hold) => set({ ...figures, depth }, hold)}
      />
      <label className="picker-code">
        <span aria-hidden="true" className="picker-drop" />
        <input
          type="text"
          aria-label="Colour code"
          aria-invalid={wrong || undefined}
          className="figure-field"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          maxLength={9}
          value={typed ?? shown}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setTyped(event.target.value);
            setWrong(false);
          }}
          onBlur={take}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              take();
            }
          }}
        />
      </label>
      {wrong && (
        <p role="alert" className="panel-note">
          A colour code is like #7a2e1d.
        </p>
      )}
    </div>
  );
}
