/*
 * What each piece of the interface means, and the drawing of Lucide's that says it (DESIGN.md,
 * Interface Components: Icons), used as Lucide draws it; where the set does not know the thing,
 * the nearest one, and the piece's name says the rest. `move` is how the drawing moves, once,
 * when its piece is pressed (press.ts): it dips where none is said. Each meaning is a constant
 * of its own, so that a screen takes only the drawings it shows.
 */
import {
  ArrowLeft,
  BookOpen,
  BookPlus,
  Bold,
  BringToFront,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Copy,
  Crop,
  Eraser,
  Flag,
  FoldHorizontal,
  Frame,
  Highlighter,
  Image,
  ImageUp,
  Italic,
  LayoutGrid,
  Minus,
  Monitor,
  Moon,
  MousePointer2,
  MoveDown,
  MoveLeft,
  MoveRight,
  MoveUp,
  PanelLeftClose,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Pencil,
  PenTool,
  Play,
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
  Sun,
  SunMoon,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Trash2,
  TriangleAlert,
  Type,
  Underline,
  Undo2,
  UnfoldHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";

export type Move = "dip" | "tilt" | "tilt-back" | "left" | "right" | "up" | "down";
export type Meaning = { drawn: LucideIcon; move?: Move };

/* The closed book and what stands with it. */
export const takeBack: Meaning = { drawn: Undo2, move: "left" };
export const openBook: Meaning = { drawn: BookOpen, move: "tilt" };
export const newBook: Meaning = { drawn: BookPlus };
export const skyHold: Meaning = { drawn: Pause };
export const skyMove: Meaning = { drawn: Play, move: "right" };
export const theme: Meaning = { drawn: SunMoon, move: "tilt" };
export const lightMode: Meaning = { drawn: Sun, move: "tilt" };
export const darkMode: Meaning = { drawn: Moon, move: "tilt" };
export const systemMode: Meaning = { drawn: Monitor };
export const report: Meaning = { drawn: Flag, move: "tilt" };
export const done: Meaning = { drawn: Check };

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
export const cross: Meaning = { drawn: X };
export const saving: Meaning = { drawn: CircleDashed };
export const failed: Meaning = { drawn: TriangleAlert };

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
