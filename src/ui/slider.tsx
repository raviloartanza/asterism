"use client";

/**
 * A slider that shows its value and goes back to where it began by a double click or
 * Backspace (DESIGN.md, Interface Components: Slider). One drag, or one press of a key, is
 * one step to undo.
 */
import { useRef, type CSSProperties } from "react";

export function Slider({
  name,
  value,
  min,
  max,
  step,
  rest,
  said,
  onChange,
  className = "",
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Where it goes back to. */
  rest: number;
  /** The value as it is shown and said. */
  said: (value: number) => string;
  onChange: (value: number, hold: object) => void;
  className?: string;
}) {
  const hold = useRef<object | null>(null);
  const back = () => onChange(rest, (hold.current ??= {}));
  return (
    <label className={`slider ${className}`}>
      <span className="slider-name">{name}</span>
      <output aria-hidden="true">{said(value)}</output>
      <input
        type="range"
        aria-label={name}
        aria-valuetext={said(value)}
        min={min}
        max={max}
        step={step}
        value={value}
        // How far along the track is filled.
        style={{ "--at": `${max > min ? ((value - min) / (max - min)) * 100 : 0}%` } as CSSProperties}
        onPointerDown={() => (hold.current = {})}
        onKeyDown={(event) => {
          if (!event.repeat) hold.current = {};
          if (event.key !== "Backspace" && event.key !== "Delete") return;
          event.preventDefault();
          back();
        }}
        onChange={(event) => onChange(Number(event.target.value), (hold.current ??= {}))}
        onDoubleClick={back}
      />
    </label>
  );
}
