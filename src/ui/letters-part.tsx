"use client";

/** *Letters*: typeface, weight, size, bold, italic, underline (DESIGN.md, Layout). */
import * as icons from "./icons/editor-meanings";
import { useState } from "react";
import { facesOf, TYPEFACES, type TypefaceId } from "@/book/typefaces";
import { SIZE } from "@/book/types";
import { Button } from "./button";
import { FigureField } from "./figure-field";
import { Icon } from "./icons/icon";
import type { TextActions } from "./offers";
import { Act, Part, Row, Stepper } from "./panel-row";
import { Slider } from "./slider";
import { TypeName } from "./type-name";
import { TypefaceList } from "./typeface-list";
import { useOpening } from "./use-opening";

/** A step of the letters, in page units; Alt takes the fine one. */
const STEP = 8;

const WEIGHTS: Record<number, string> = {
  200: "Extra light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semibold",
  700: "Bold",
  800: "Extra bold",
  900: "Black",
};

export function LettersPart({ actions }: { actions: TextActions }) {
  const [listed, setListed, list] = useOpening<true>();
  const [missing, setMissing] = useState<string | null>(null);
  const { item, size, set, look } = actions;
  const faces = facesOf(item.typeface);
  const { name } = TYPEFACES.find((typeface) => typeface.id === item.typeface)!;
  const choose = async (typeface: TypefaceId) => {
    const there = await actions.wear({ typeface });
    setMissing(there ? null : TYPEFACES.find((other) => other.id === typeface)!.name);
  };
  return (
    <Part id="letters" name="Letters">
      <div className="wide">
        <Button
          className="typeface-open"
          aria-label={`Typeface: ${name}`}
          aria-expanded={listed !== null}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => setListed(listed ? null : true)}
        >
          <TypeName id={item.typeface} />
          <Icon of={icons.menu} />
        </Button>
        {missing && (
          <p role="alert" className="panel-note">
            Couldn’t fetch {missing}. Check the connection and try again.
          </p>
        )}
        {listed && (
          <div ref={list} className="opens">
            <TypefaceList chosen={item.typeface} onChoose={(id) => void choose(id)} />
          </div>
        )}
      </div>
      <Row name="Size">
        <Stepper name="Smaller" icon={icons.minus} off={item.size <= SIZE.min} step={(hold, fine) => size(fine ? -1 : -STEP, hold)} />
        <FigureField name="Size" value={item.size} take={(figure) => set({ size: figure })} />
        <Stepper name="Larger" icon={icons.add} off={item.size >= SIZE.max} step={(hold, fine) => size(fine ? 1 : STEP, hold)} />
      </Row>
      <div role="group" aria-label="Face" className="segments">
        {faces.bold && <Act name="Bold" icon={icons.bold} pressed={item.weight >= 600} press={actions.bold} />}
        {faces.italic && <Act name="Italic" icon={icons.italic} pressed={item.italic} press={actions.italic} />}
        <Act name="Underline" icon={icons.underline} pressed={item.underline} press={() => look({ underline: !item.underline })} />
      </div>
      {faces.weights.length > 1 && (
        <Slider
          name="Weight"
          value={Math.max(0, faces.weights.indexOf(item.weight))}
          min={0}
          max={faces.weights.length - 1}
          step={1}
          rest={Math.max(0, faces.weights.indexOf(400))}
          said={(at) => WEIGHTS[faces.weights[at]]}
          onChange={(at, hold) => look({ weight: faces.weights[at] }, hold)}
        />
      )}
    </Part>
  );
}
