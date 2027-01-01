"use client";

/** What the item bar's small plate holds: the typefaces, the inks and finishes, or the mounts. */
import type { Plate } from "./bar-plate";
import { MountChoice } from "./mount-choice";
import type { ItemActions, PhotoActions, TextActions } from "./offers";
import { Finishes, Inks } from "./swatches";
import { TypefaceList } from "./typeface-list";

export function PlateContent({ kind, actions }: { kind: Plate; actions: ItemActions }) {
  if (actions.item.kind === "photo") return <MountChoice actions={actions as PhotoActions} />;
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
