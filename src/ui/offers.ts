/**
 * What the item bar and the properties panel offer, by the kind of the item
 * (docs/ARCHITECTURE.md, Panels): one list for both places, in the order they stand in.
 * A new kind of item brings its line here, with whatever new pieces it names.
 */
import type { Item } from "@/book/types";
import type { Step } from "@/page/use-editing";

export type PanelPart = "place";

export const OFFERS: Record<Item["kind"], { name: string; parts: readonly PanelPart[] }> = {
  text: { name: "Writing", parts: ["place"] },
};

/** What can be done with the selected item from either place, each a command for undo. */
export type ItemActions = {
  /** It lies under every other item, or over every other. */
  first: boolean;
  last: boolean;
  step: (step: Step) => void;
  order: (by: 1 | -1) => void;
  duplicate: () => void;
  remove: () => void;
};
