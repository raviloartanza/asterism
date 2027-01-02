"use client";

/** What the item bar's small plate holds: the typefaces, the inks and finishes, or the mounts. */
import { inkOf } from "@/book/drawing";
import type { Plate } from "./bar-plate";
import { MountChoice } from "./mount-choice";
import type { DrawingActions, ItemActions, PhotoActions, TextActions } from "./offers";
import { Finishes, Inks } from "./swatches";
import { TypefaceList } from "./typeface-list";

export function PlateContent({ kind, actions }: { kind: Plate; actions: ItemActions }) {
  if (actions.item.kind === "photo") return <MountChoice actions={actions as PhotoActions} />;
  if (actions.item.kind === "drawing") {
    const drawing = actions as DrawingActions;
    // Opened only where the drawing has a line of ink.
    return <Inks item={inkOf(drawing.item)!} paper={drawing.paper} onPick={(colour) => drawing.colour(colour)} />;
  }
  const text = actions as TextActions;
  const { item, paper } = text;
  if (kind === "typeface") {
    return <TypefaceList chosen={item.typeface} recent={text.recent} onChoose={(typeface) => void text.wear({ typeface })} />;
  }
  return (
    <>
      <Inks item={item} paper={paper} onPick={(colour) => text.look({ colour, finish: "ink" })} />
      <Finishes item={item} paper={paper} onPick={(finish) => text.look({ finish })} />
    </>
  );
}
