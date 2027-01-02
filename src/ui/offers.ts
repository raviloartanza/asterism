/**
 * What the item bar and the properties panel offer, by the kind of the item
 * (docs/ARCHITECTURE.md, Panels): one list for both places, in the order they stand in.
 * A new kind of item brings its line here, with whatever new pieces it names.
 */
import type { Colour, Drawing, Finish, Item, Look, Mount, Paper, Photo, Sticker, TextBox } from "@/book/types";
import type { How, Step } from "@/page/use-editing";

export type BarPiece =
  | "typeface"
  | "size"
  | "colour"
  | "width"
  | "bold"
  | "italic"
  | "crop"
  | "mount"
  | "cut"
  | "forward"
  | "back"
  | "copy"
  | "remove"
  | "details";
/** The named parts of the properties panel, the most used first. */
export type PanelPart = "style" | "letters" | "colour" | "lines" | "mount" | "photo" | "sticker" | "line" | "place";

type Offer = { name: string; bar: readonly (readonly BarPiece[])[]; parts: readonly PanelPart[] };

export const OFFERS: Record<Item["kind"], Offer> = {
  text: {
    name: "Writing",
    bar: [["typeface", "size"], ["colour", "bold", "italic"], ["remove"], ["details"]],
    parts: ["style", "letters", "colour", "lines", "place"],
  },
  photo: {
    name: "Photo",
    bar: [["crop", "mount", "cut"], ["copy", "remove"], ["details"]],
    parts: ["mount", "photo", "place"],
  },
  sticker: {
    name: "Sticker",
    bar: [["forward", "back"], ["copy", "remove"], ["details"]],
    parts: ["sticker", "place"],
  },
  drawing: {
    name: "Drawing",
    bar: [["colour", "width"], ["copy", "remove"], ["details"]],
    parts: ["line", "place"],
  },
};

/** What can be done with any selected item from either place, each a command for undo. */
type AnyActions = {
  /** The paper it lies on. */
  paper: Paper;
  /** Larger or smaller, by so many units: writing in its letters, a picture on its longer side. */
  size: (by: number, hold?: object) => void;
  /** It lies under every other item, or over every other. */
  first: boolean;
  last: boolean;
  step: (step: Step, how?: How) => void;
  /** A size or a tilt given as a figure: letters' size, or a picture's width in hundredths of the page. */
  set: (figures: { size?: number; tilt?: number }) => void;
  order: (by: 1 | -1) => void;
  duplicate: () => void;
  remove: () => void;
};

export type TextActions = AnyActions & {
  /** The item as it stands. */
  item: TextBox;
  /** The typefaces last used, the latest first. */
  recent: readonly TextBox["typeface"][];
  /** Another look, in one step; those of one `hold` are one step together. */
  look: (patch: Partial<Look>, hold?: object) => void;
  /** Another look whose typeface may have to be fetched first; false where it cannot be. */
  wear: (look: Partial<Look>) => Promise<boolean>;
  bold: () => void;
  italic: () => void;
};

export type PhotoActions = AnyActions & {
  item: Photo;
  crop: () => void;
  /** Takes it to the cutting table. */
  cut: () => void;
  mount: (mount: Mount) => void;
  /** Takes a file chosen in its place; the print stays as it is. */
  replace: (file: File) => void;
  /** Whether a chosen file is being read, and what is to be said where it could not be. */
  replacing: boolean;
  trouble: string | null;
  /** What it shows, in the visitor's words; those of one `hold` are one step together. */
  describe: (description: string, hold?: object) => void;
};

export type StickerActions = AnyActions & {
  item: Sticker;
  /** Its cut-out's name, and whether "My stickers" keeps it. */
  name: string;
  kept: boolean;
  rename: (name: string, hold?: object) => void;
  keep: (kept: boolean) => void;
};

export type DrawingActions = AnyActions & {
  item: Drawing;
  /** Its pen and marker lines in another colour; a pen line in foil is ink again. */
  colour: (colour: Colour, hold?: object) => void;
  /** Its pen lines in foil, or in ink. */
  finish: (finish: Finish) => void;
  /** Every line wider or narrower by the same share: above 1 or below it. */
  weigh: (share: number, hold?: object) => void;
  /** Takes up Draw again in it. */
  drawOn: () => void;
  describe: (description: string, hold?: object) => void;
};

export type ItemActions = TextActions | PhotoActions | StickerActions | DrawingActions;
