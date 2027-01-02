"use client";

/** *Colour*: the inks, any colour, and the finishes (DESIGN.md, Color and Foil). */
import { HUES } from "@/book/colour";
import { ColourPicker } from "./colour-picker";
import type { TextActions } from "./offers";
import { Part } from "./panel-row";
import { Finishes, Inks } from "./swatches";
import { useOpening } from "./use-opening";

export function ColourPart({ actions }: { actions: TextActions }) {
  // Opened by a key, the picker takes the keyboard: the swatches stand between them.
  const [picking, setPicking, picker] = useOpening<"key" | "pointer">();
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
            aria-expanded={picking !== null}

            aria-pressed={item.finish === "ink" && any}
            className="swatch swatch-any"
            style={{ "--hues": HUES, ...(any && { "--ink": item.colour }) } as React.CSSProperties}
            onPointerDown={(event) => event.preventDefault()}
            onClick={(event) => setPicking(picking ? null : event.detail === 0 ? "key" : "pointer")}
          />
        </Inks>
        {picking && (
          <div ref={picker} className="opens">
            {/* Another box has its own colour to begin from. */}
            <ColourPicker key={item.id} enter={picking === "key"} colour={item.colour} onPick={(colour, hold) => look({ colour: colour as `#${string}`, finish: "ink" }, hold)} />
          </div>
        )}
      </div>
      <Finishes item={item} paper={paper} onPick={(finish) => look({ finish })} />
    </Part>
  );
}
