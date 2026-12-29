/**
 * What the item bar and the properties panel offer, by the kind of the item
 * (docs/ARCHITECTURE.md, Panels): one list for both places, in the order they stand in.
 * A new kind of item brings its line here, with whatever new pieces it names.
 */
import type { Item, TextBox } from "@/book/types";
import type { How, Step } from "@/page/use-editing";

/** The pieces of the item bar; "typeface" and "colour" come before "size" and after it. */
export type BarPiece = "size" | "bold" | "italic" | "remove" | "details";
export type PanelPart = "place";

type Offer = { name: string; bar: readonly BarPiece[]; parts: readonly PanelPart[] };

export const OFFERS: Record<Item["kind"], Offer> = {
  text: { name: "Writing", bar: ["size", "bold", "italic", "remove", "details"], parts: ["place"] },
};

/** What can be done with the selected item from either place, each a command for undo. */
export type ItemActions = {
  /** The item as it stands. */
  item: TextBox;
  /** Larger or smaller letters, by so many units. */
  size: (by: number, hold?: object) => void;
  bold: () => void;
  italic: () => void;
  /** It lies under every other item, or over every other. */
  first: boolean;
  last: boolean;
  step: (step: Step, how?: How) => void;
  /** A size or a tilt given as a figure. */
  set: (figures: { size?: number; tilt?: number }) => void;
  order: (by: 1 | -1) => void;
  duplicate: () => void;
  remove: () => void;
};
