"use client";

/**
 * A figure that can be read and typed (DESIGN.md, Place): Enter or leaving the field takes
 * it, Escape puts back what stood there. What is no figure is dropped.
 */
import { useState, type KeyboardEvent } from "react";

export function FigureField({
  name,
  value,
  unit = "",
  take,
}: {
  name: string;
  value: number;
  /** What follows the figure, as degrees do. */
  unit?: string;
  /** The figure typed; what it may be is for whoever takes it to say. */
  take: (figure: number) => void;
}) {
  /** What is being typed; null while the field says the figure as it is. */
  const [typed, setTyped] = useState<string | null>(null);
  const shown = `${Math.round(value)}${unit}`;

  const done = () => {
    if (typed === null) return;
    setTyped(null);
    const figure = Number(typed.replace("°", "").replace(",", ".").trim() || NaN);
    if (Number.isFinite(figure) && figure !== Math.round(value)) take(figure);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      done();
    }
    // With something typed, Escape is the field's; else it goes on to the panel.
    if (event.key === "Escape" && typed !== null) {
      event.preventDefault();
      event.stopPropagation();
      setTyped(null);
    }
  };

  return (
    <input
      type="text"
      // A tilt has a minus sign, which the keyboard of bare digits does not.
      inputMode={unit ? "text" : "numeric"}
      autoComplete="off"
      aria-label={name}
      className="figure-field"
      value={typed ?? shown}
      onFocus={(event) => event.target.select()}
      onChange={(event) => setTyped(event.target.value)}
      onBlur={done}
      onKeyDown={onKeyDown}
    />
  );
}
