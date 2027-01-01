"use client";

/** What the item bar's small plate holds: the typefaces, or the inks and finishes. */
import type { Plate } from "./bar-plate";
import type { ItemActions } from "./offers";
import { Finishes, Inks } from "./swatches";
import { TypefaceList } from "./typeface-list";

export function PlateContent({ kind, actions }: { kind: Plate; actions: ItemActions }) {
  const { item, paper } = actions;
  if (kind === "typeface") {
    return <TypefaceList chosen={item.typeface} recent={actions.recent} onChoose={(typeface) => void actions.wear({ typeface })} />;
  }
  return (
    <>
      <Inks item={item} paper={paper} onPick={(colour) => actions.look({ colour, finish: "ink" })} />
      <Finishes item={item} paper={paper} onPick={(finish) => actions.look({ finish })} />
    </>
  );
}
