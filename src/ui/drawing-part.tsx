"use client";

/** *Line* in the properties panel: the colour, width, and finish of a drawing's lines. */
import * as icons from "./icons/editor-meanings";
import { useState } from "react";
import { HUES } from "@/book/colour";
import { inkOf } from "@/book/drawing";
import { Button } from "./button";
import { ColourPicker } from "./colour-picker";
import { DescriptionField } from "./description-field";
import type { DrawingActions } from "./offers";
import { Part, Row, Stepper } from "./panel-row";
import { Finishes, Inks } from "./swatches";
import type { Held } from "./use-hold";

/** A step of the width: an eighth, and a fine one that Alt takes. */
const SHARE = 1.125;
const FINE = 1.02;

export const weighing = (weigh: DrawingActions["weigh"], by: 1 | -1): Held => (hold, fine) =>
  weigh((fine ? FINE : SHARE) ** by, hold);

export function DrawingPart({ actions }: { actions: DrawingActions }) {
  const { item, paper, colour, finish, weigh } = actions;
  // Opened by a key, the picker takes the keyboard: the swatches stand between them.
  const [picking, setPicking] = useState<"key" | "pointer" | null>(null);
  const ink = inkOf(item);
  const any = ink?.colour.startsWith("#");
  return (
    <Part id="line" name="Line">
      {ink && (
        <div className="wide">
          <Inks item={ink} paper={paper} onPick={(picked) => colour(picked)}>
            <button
              type="button"
              aria-label="Any colour"
              data-tip="Any colour"
              aria-expanded={picking !== null}
              aria-pressed={ink.finish === "ink" && any}
              className="swatch swatch-any"
              style={{ "--hues": HUES, ...(any && { "--ink": ink.colour }) } as React.CSSProperties}
              onClick={(event) => setPicking(picking ? null : event.detail === 0 ? "key" : "pointer")}
            />
          </Inks>
          {picking && (
            <ColourPicker
              key={item.id}
              enter={picking === "key"}
              colour={ink.colour}
              onPick={(picked, hold) => colour(picked as `#${string}`, hold)}
            />
          )}
        </div>
      )}
      <Row name="Width">
        <Stepper name="Thinner lines" icon={icons.minus} step={weighing(weigh, -1)} />
        <Stepper name="Thicker lines" icon={icons.add} step={weighing(weigh, 1)} />
      </Row>
      {ink?.pen && <Finishes item={ink} paper={paper} onPick={finish} />}
      <div className="place-row">
        <Button className="px-3" onClick={actions.drawOn}>
          Draw on
        </Button>
      </div>
      <DescriptionField value={item.description} describe={actions.describe} />
    </Part>
  );
}
