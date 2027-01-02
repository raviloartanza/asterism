"use client";

/**
 * *Place*, the part every item has in the properties panel (DESIGN.md, Layout): its size and
 * tilt as figures, its movements, its order, a copy, and its removal, every one by a press,
 * so that nothing needs a drag (WCAG 2.2, 2.5.7).
 */
import { PAGE_WIDTH } from "@/book/types";
import { Button } from "./button";
import { FigureField } from "./figure-field";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";
import type { ItemActions } from "./offers";
import { Act, Part, Row, Stepper } from "./panel-row";
import type { Held } from "./use-hold";

/** A step of a size or a place, in page units; Alt takes the fine one. */
const STEP = 8;

export function PlacePart({ actions }: { actions: ItemActions }) {
  const { item, step, order, size, set } = actions;
  /** A picture's size is said as its width on the page; writing's stands among its letters. */
  const picture = item.kind === "text" ? null : item;
  const move = (way: "left" | "right" | "up" | "down" | "narrower" | "wider"): Held => (hold, fine) =>
    step(way, { fine, hold });
  const tilt = (way: "tilt-left" | "tilt-right"): Held => (hold, fine, held) => step(way, { fine, held, hold });
  return (
    <Part id="place" name="Place">
      {/* Writing has its size among its letters: a setting stands in one place only. */}
      {picture && (
        <Row name="Size">
          <Stepper name="Smaller" icon={icons.minus} step={(hold, fine) => size(fine ? -1 : -STEP, hold)} />
          <FigureField name="Size" value={Math.round((picture.width / PAGE_WIDTH) * 100)} unit="%" take={(figure) => set({ size: figure })} />
          <Stepper name="Larger" icon={icons.add} step={(hold, fine) => size(fine ? 1 : STEP, hold)} />
        </Row>
      )}
      <Row name="Tilt">
        <Stepper name="Tilt left" icon={icons.tiltLeft} step={tilt("tilt-left")} />
        <FigureField name="Tilt" value={item.tilt} unit="°" take={(figure) => set({ tilt: figure })} />
        <Stepper name="Tilt right" icon={icons.tiltRight} step={tilt("tilt-right")} />
      </Row>
      <Row name="Move">
        <Stepper name="Move left" icon={icons.moveLeft} step={move("left")} />
        <Stepper name="Move up" icon={icons.moveUp} step={move("up")} />
        <Stepper name="Move down" icon={icons.moveDown} step={move("down")} />
        <Stepper name="Move right" icon={icons.moveRight} step={move("right")} />
      </Row>
      {!picture && (
        <Row name="Width">
          <Stepper name="Narrower" icon={icons.narrower} step={move("narrower")} />
          <Stepper name="Wider" icon={icons.wider} step={move("wider")} />
        </Row>
      )}
      <Row name="Order">
        <Act name="Bring forward" icon={icons.bringForward} off={actions.last} press={() => order(1)} />
        <Act name="Send back" icon={icons.sendBack} off={actions.first} press={() => order(-1)} />
      </Row>
      <div className="place-row place-last">
        <Button
          className="px-3"
          onPointerDown={(event) => event.preventDefault()}
          onClick={actions.duplicate}
        >
          <Icon of={icons.duplicate} />
          Duplicate
        </Button>
        <Button className="px-3" onPointerDown={(event) => event.preventDefault()} onClick={actions.remove}>
          <Icon of={icons.remove} />
          Remove
        </Button>
      </div>
    </Part>
  );
}
