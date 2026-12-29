/**
 * What the item bar and the properties panel offer, by the kind of the item
 * (docs/ARCHITECTURE.md, Panels): one list for both places, in the order they stand in.
 * A new kind of item brings its line here, with whatever new pieces it names.
 */
import type { Item, Look, Paper, TextBox } from "@/book/types";
import type { How, Step } from "@/page/use-editing";

export type BarPiece = "typeface" | "size" | "colour" | "bold" | "italic" | "remove" | "details";
/** The named parts of the properties panel, the most used first. */
export type PanelPart = "style" | "letters" | "colour" | "lines" | "place";

type Offer = { name: string; bar: readonly BarPiece[]; parts: readonly PanelPart[] };

export const OFFERS: Record<Item["kind"], Offer> = {
  text: {
    name: "Writing",
    bar: ["typeface", "size", "colour", "bold", "italic", "remove", "details"],
    parts: ["style", "letters", "colour", "lines", "place"],
  },
};

/** What can be done with the selected item from either place, each a command for undo. */
export type ItemActions = {
  /** The item as it stands. */
  item: TextBox;
  /** The typefaces last used, the latest first. */
  recent: readonly TextBox["typeface"][];
  /** The paper it lies on: its ink, and whether its lines set the pace. */
  paper: Paper;
  /** Another look, in one step; those of one `hold` are one step together. */
  look: (patch: Partial<Look>, hold?: object) => void;
  /** Another look whose typeface may have to be fetched first; false where it cannot be. */
  wear: (look: Partial<Look>) => Promise<boolean>;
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
