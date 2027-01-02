/*
 * The drawings of the editor of an open book: its rail, panels, dock, and item bar. They come
 * with the open book, so that the first load carries none of them; meanings.ts holds the others,
 * which the editor takes from here too.
 */
import {
  ArrowLeft,
  Bold,
  BringToFront,
  CaseSensitive,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Copy,
  Crop,
  Eraser,
  FoldHorizontal,
  Frame,
  Highlighter,
  Image,
  ImageUp,
  Italic,
  LayoutGrid,
  Minus,
  MousePointer2,
  MoveDown,
  MoveLeft,
  MoveRight,
  MoveUp,
  PanelLeftClose,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Scissors,
  ScrollText,
  SendToBack,
  SlidersHorizontal,
  Sparkle,
  Sticker,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Trash2,
  Type,
  Underline,
  Undo2,
  UnfoldHorizontal,
} from "lucide-react";
import type { Meaning } from "./meanings";

export * from "./meanings";

/* The editor: rail, panels, and dock. */
export const back: Meaning = { drawn: ArrowLeft, move: "left" };
export const select: Meaning = { drawn: MousePointer2, move: "tilt-back" };
export const write: Meaning = { drawn: Type };
export const draw: Meaning = { drawn: Pencil, move: "tilt" };
export const pen: Meaning = { drawn: PenTool, move: "tilt" };
export const marker: Meaning = { drawn: Highlighter, move: "tilt" };
export const goldPen: Meaning = { drawn: Sparkle, move: "tilt" };
export const eraser: Meaning = { drawn: Eraser, move: "tilt-back" };
export const lineWidth: Meaning = { drawn: Ruler, move: "tilt-back" };
export const styles: Meaning = { drawn: CaseSensitive };
export const paper: Meaning = { drawn: ScrollText };
export const pages: Meaning = { drawn: LayoutGrid };
export const photos: Meaning = { drawn: Image };
export const stickers: Meaning = { drawn: Sticker, move: "tilt" };
export const undo: Meaning = { drawn: Undo2, move: "left" };
export const redo: Meaning = { drawn: Redo2, move: "right" };
export const previousPage: Meaning = { drawn: ChevronLeft, move: "left" };
export const nextPage: Meaning = { drawn: ChevronRight, move: "right" };
export const foldLeft: Meaning = { drawn: PanelLeftClose, move: "left" };
export const foldRight: Meaning = { drawn: PanelRightClose, move: "right" };
export const openRight: Meaning = { drawn: PanelRightOpen, move: "left" };
/** That a field opens a list of choices. */
export const menu: Meaning = { drawn: ChevronDown };
export const saving: Meaning = { drawn: CircleDashed };

/* What is done to an item. */
export const moveLeft: Meaning = { drawn: MoveLeft, move: "left" };
export const moveRight: Meaning = { drawn: MoveRight, move: "right" };
export const moveUp: Meaning = { drawn: MoveUp, move: "up" };
export const moveDown: Meaning = { drawn: MoveDown, move: "down" };
export const narrower: Meaning = { drawn: FoldHorizontal };
export const wider: Meaning = { drawn: UnfoldHorizontal };
export const tiltLeft: Meaning = { drawn: RotateCcw, move: "tilt-back" };
export const tiltRight: Meaning = { drawn: RotateCw, move: "tilt" };
export const bringForward: Meaning = { drawn: BringToFront, move: "up" };
export const sendBack: Meaning = { drawn: SendToBack, move: "down" };
export const duplicate: Meaning = { drawn: Copy, move: "right" };
export const remove: Meaning = { drawn: Trash2 };
export const cutOut: Meaning = { drawn: Scissors, move: "tilt" };
export const crop: Meaning = { drawn: Crop };
export const mount: Meaning = { drawn: Frame };
export const replace: Meaning = { drawn: ImageUp, move: "up" };
export const add: Meaning = { drawn: Plus };
export const minus: Meaning = { drawn: Minus };
export const bold: Meaning = { drawn: Bold };
export const italic: Meaning = { drawn: Italic };
export const underline: Meaning = { drawn: Underline };
export const alignLeft: Meaning = { drawn: TextAlignStart, move: "left" };
export const alignCentre: Meaning = { drawn: TextAlignCenter };
export const alignRight: Meaning = { drawn: TextAlignEnd, move: "right" };
export const details: Meaning = { drawn: SlidersHorizontal, move: "right" };
