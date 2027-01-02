/*
 * What each piece of the interface means, and the drawing of Lucide's that says it (DESIGN.md,
 * Interface Components: Icons), used as Lucide draws it; where the set does not know the thing,
 * the nearest one, and the piece's name says the rest. `move` is how the drawing moves, once,
 * when its piece is pressed (press.ts): it dips where none is said. Each meaning is a constant
 * of its own, so that a screen takes only the drawings it shows.
 *
 * Here are the drawings the first load shows: those of the closed book and its dock, and of the
 * views in its place. The editor's are in editor-meanings.ts, which comes with the open book.
 */
import {
  BookOpen,
  BookPlus,
  Check,
  Flag,
  Monitor,
  Moon,
  Pause,
  Play,
  Sun,
  SunMoon,
  TriangleAlert,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";

export type Move = "dip" | "tilt" | "tilt-back" | "left" | "right" | "up" | "down";
export type Meaning = { drawn: LucideIcon; move?: Move };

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
export const failed: Meaning = { drawn: TriangleAlert };
export const cross: Meaning = { drawn: X };
