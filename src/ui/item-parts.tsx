"use client";

/** The parts of the properties panel for a selected item, as its kind offers them. */
import { OFFERS, type ItemActions, type PanelPart } from "./offers";
import { PlacePart } from "./place-part";
import type { Item } from "@/book/types";

const PARTS: Record<PanelPart, (props: { actions: ItemActions }) => React.ReactNode> = { place: PlacePart };

export function ItemParts({ kind, actions }: { kind: Item["kind"]; actions: ItemActions }) {
  return OFFERS[kind].parts.map((part) => {
    const Part = PARTS[part];
    return <Part key={part} actions={actions} />;
  });
}
