"use client";

/** *Colour*: the inks, any colour, and the finishes (DESIGN.md, Color and Foil). */
import { useState } from "react";
import { ColourPicker } from "./colour-picker";
import type { ItemActions } from "./offers";
import { Part } from "./panel-row";
import { Finishes, Inks } from "./swatches";

export function ColourPart({ actions }: { actions: ItemActions }) {
  const [picking, setPicking] = useState(false);
  const { item, paper, look } = actions;
  const any = item.colour.startsWith("#");
  return (
    <Part id="colour" name="Colour">
      <div className="wide">
        {/* Picking an ink leaves the foil: what is picked is what is seen. */}
        <Inks item={item} paper={paper} onPick={(colour) => look({ colour, finish: "ink" })}>
          <button
            type="button"
            aria-label="Any colour"
            data-tip="Any colour"
            aria-expanded={picking}
            aria-pressed={item.finish === "ink" && any}
            className="swatch swatch-any"
            style={any ? ({ "--ink": item.colour } as React.CSSProperties) : undefined}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setPicking(!picking)}
          />
        </Inks>
        {picking && (
          // Another box has its own colour to begin from.
          <ColourPicker key={item.id} colour={item.colour} onPick={(colour, hold) => look({ colour: colour as `#${string}`, finish: "ink" }, hold)} />
        )}
      </div>
      <Finishes item={item} paper={paper} onPick={(finish) => look({ finish })} />
    </Part>
  );
}
