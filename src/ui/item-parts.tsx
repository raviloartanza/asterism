"use client";

/** The parts of the properties panel for a selected item, as its kind offers them. */
import { ColourPart } from "./colour-part";
import { DrawingPart } from "./drawing-part";
import { LettersPart } from "./letters-part";
import { LinesPart } from "./lines-part";
import { MountPart } from "./mount-part";
import { OFFERS, type ItemActions, type PanelPart } from "./offers";
import { PhotoPart } from "./photo-part";
import { PlacePart } from "./place-part";
import { StickerPart } from "./sticker-part";
import { StylePart } from "./style-part";
import type { Item } from "@/book/types";

/** Each part takes the actions of the kind that offers it (offers.ts). */
const PARTS: Record<PanelPart, (props: { actions: never }) => React.ReactNode> = {
  style: StylePart,
  letters: LettersPart,
  colour: ColourPart,
  lines: LinesPart,
  mount: MountPart,
  photo: PhotoPart,
  sticker: StickerPart,
  line: DrawingPart,
  place: PlacePart,
};

export function ItemParts({ kind, actions }: { kind: Item["kind"]; actions: ItemActions }) {
  return OFFERS[kind].parts.map((part) => {
    const Part = PARTS[part];
    // Another item's parts are its own: what was opened for one does not stand open for the next.
    return <Part key={`${actions.item.id} ${part}`} actions={actions as never} />;
  });
}
