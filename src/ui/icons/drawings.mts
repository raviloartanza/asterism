/**
 * The drawings of Asterism's icons (DESIGN.md, Icons), on a grid of 24: the middle of every
 * line, the stars, and the one stroke of each that is drawn anew as it is pressed. They are
 * cut into outlines by `npm run cut-icons` (burin.mts) into closed.ts and open.ts, which are
 * what ships. Drawn for this application; none is taken from another set.
 */
import type { Stroke } from "./burin.mts";

/** What the closed book shows: it comes with the page. */
export const CLOSED = {
  /** "Take back": the last star is drawn back. */
  takeBack: [
    { d: "M18 11.6 C18.2 15.9 15.6 18.7 12 18.7 C8.6 18.7 6.2 16.4 6.1 13 L6 8.2", anew: true },
    { d: "M2.8 11.4 L6 7.8 L9.6 11.2" },
    { star: [17.9, 6.2, 3.4] },
  ],
  /** "Open": the book lies open, a star on its page. */
  openBook: [
    { d: "M12 7.4 C10 5.7 6.8 5.1 3.3 5.9 L3.4 17.8 C6.9 17.1 10 17.6 12 19.4" },
    { d: "M12 7.4 C14.1 5.6 17.2 5.1 20.7 5.8 L20.6 17.7 C17.1 17.1 14 17.6 12 19.4", anew: true },
    { d: "M12 7.9 L12 18.7" },
    { star: [16.4, 11.3, 2.7] },
  ],
  /** "New book": a shut book, and one more. */
  newBook: [
    { d: "M5 18.2 L5 5.6 C5 4.4 5.9 3.6 7.1 3.6 L17.4 3.5 L17.5 11.2" },
    { d: "M5 18.2 C5 19.6 6 20.5 7.3 20.5 L11.6 20.4" },
    { d: "M5 18.2 C5.1 17.1 6 16.5 7.3 16.5 L11.4 16.5" },
    { d: "M8.4 4 L8.4 16" },
    { d: "M17.6 13.6 L17.5 21.2", anew: true },
    { d: "M13.8 17.5 L21.3 17.4" },
  ],
  /** "Sky", while it runs: hold it. */
  skyStill: [
    { solid: "M5.6 6.6 L8.4 5.9 L8.3 18.3 L5.5 19 Z" },
    { solid: "M11.8 6.6 L14.6 5.9 L14.5 18.3 L11.7 19 Z", anew: true },
    { star: [19, 5.6, 2.9] },
  ],
  /** "Sky", while it stands: let it go. */
  skyMove: [
    { d: "M6.2 7.2 C9.6 8.8 12.8 10.8 16 13 C12.8 15.1 9.6 17 6.2 19 C6.4 15.1 6.3 11 6.2 7.2 Z", anew: true },
    { star: [18, 5.8, 3.3] },
  ],
  /** "Theme": one half in the light, one engraved. */
  theme: [
    { d: "M12 4 C16.6 4 20.1 7.6 20 12.1 C19.9 16.6 16.4 20.1 11.9 20 C7.4 19.9 3.9 16.4 4 11.9 C4.1 7.5 7.6 4 12 4 Z" },
    { d: "M12 4.3 L12 19.7" },
    { d: "M14.8 6 L14.8 18.2", weight: 0.8, anew: true },
    { d: "M17.4 8.4 L17.4 15.8", weight: 0.8 },
  ],
  light: [
    { d: "M12 7.7 C14.4 7.7 16.3 9.7 16.3 12 C16.3 14.4 14.3 16.3 12 16.3 C9.6 16.3 7.7 14.4 7.7 12 C7.7 9.6 9.6 7.7 12 7.7 Z", anew: true },
    { d: "M12 4.9 L12 2.4" },
    { d: "M12.1 19.1 L12 21.6" },
    { d: "M4.9 12.1 L2.4 12" },
    { d: "M19.1 12 L21.6 12" },
    { d: "M7.1 7.1 L5.7 5.6" },
    { d: "M17 16.9 L18.3 18.4" },
    { d: "M16.9 7 L18.4 5.7" },
    { d: "M7 17 L5.6 18.3" },
  ],
  dark: [
    { d: "M14.6 3.6 C8.6 3.8 4.2 7.9 4.2 12.6 C4.2 17.3 8.3 20.6 12.8 20.5 C16.6 20.4 19.5 18.4 20.7 15.4" },
    { d: "M20.7 15.4 C15.4 17 10.6 13.9 10.3 9.4 C10.2 6.9 11.8 4.8 14.6 3.6", anew: true },
    { star: [17.9, 7.8, 3] },
  ],
  system: [
    { d: "M3.6 5.4 C9.2 5.2 14.8 5.2 20.4 5.3 L20.5 15.6 C14.8 15.8 9.2 15.8 3.5 15.7 Z" },
    { d: "M12 16 L12 19" },
    { d: "M7.8 19.6 C10.6 19 13.4 19 16.2 19.5", anew: true },
    { d: "M13.4 12.6 L17 8.4", weight: 0.8 },
  ],
  /** "Report": a pennant put up. */
  report: [
    { d: "M5.8 4.6 L5.7 21.2" },
    { d: "M6 5.2 C8.8 3.8 11.2 4.6 13.4 5.8 C15.6 7 17.7 7 20 5.9 L17.6 10 L19.8 14.1 C17.6 15.1 15.6 15 13.4 13.9 C11.2 12.8 8.8 12.1 6 13.2", anew: true },
  ],
  /** "Done", and "Saved". */
  done: [{ d: "M4.2 12.6 C6.3 14.1 8 16 9.5 18.2 C12.2 13.2 15.6 9 20 5.8", weight: 1.12, anew: true }],
} satisfies Record<string, Stroke[]>;

/** What the open book shows, and what comes with it. */
export const OPEN = {
  /** "Write": a quill. */
  write: [
    { d: "M8.6 15.4 C7.8 10 11.8 4.3 20.6 3.4 C20.3 8.1 18 11.1 14.6 12.2 L16.7 12.7 C14.8 14.7 12 15.7 8.6 15.4" },
    { d: "M3.4 20.8 C6.6 17.2 11.2 12.4 17.2 7", anew: true },
  ],
  /* Draw and its tools: plain signs of one line each, on the grid. */
  draw: [{ d: "M3.5 16.5 C6 8.5 9.5 6.5 11 9.5 C12.5 12.5 9.5 17.5 13 18 C16 18.4 18 13 20.5 7.5", anew: true }],
  pen: [
    { d: "M12 3.5 L17 13 L14.6 17.5 L9.4 17.5 L7 13 Z" },
    { d: "M12 5 L12 12", anew: true },
    { d: "M9.4 20.5 L14.6 20.4" },
  ],
  marker: [
    { d: "M5 14 L14.5 4.5 L19.5 9.5 L10 19 Z" },
    { d: "M4 21 L11 20.9", anew: true, weight: 1.6 },
  ],
  gold: [{ star: [12, 12, 8.5], anew: true }],
  eraser: [
    { d: "M4 15.5 L13.5 6 L19.5 12 L11.5 20 L8.5 20 Z" },
    { d: "M8.5 11 L14.5 17", anew: true },
    { d: "M12 20.3 L20 20.2" },
  ],
  widths: [
    { d: "M4 6 L20 5.9", weight: 0.7 },
    { d: "M4 11.5 L20 11.4", weight: 1.2 },
    { d: "M4 18 L20 17.9", weight: 2, anew: true },
  ],
  /** "Paper": a leaf with its corner turned. */
  paper: [
    { d: "M14.4 3.5 L5.6 3.6 L5.7 20.5 L18.5 20.4 L18.4 7.5 Z" },
    { d: "M14.4 4 L14.5 7.5 L18 7.6", anew: true },
    { d: "M8.8 12 L15.4 11.8", weight: 0.8 },
    { d: "M8.8 15.8 L15.4 15.6", weight: 0.8 },
  ],
  /** "Pages": leaf upon leaf. */
  pages: [
    { d: "M3.9 7 L14.7 6.9 L14.8 20.5 L4 20.6 Z" },
    { d: "M8.4 6.6 L8.5 3.5 L19.9 3.4 L19.8 17.2 L15.2 17.2", anew: true },
    { star: [9.4, 13.7, 2.8] },
  ],
  /** "Close the book": back to the cover. */
  closeBook: [
    { d: "M17 12 L4.6 12.1", anew: true },
    { d: "M10.2 6.2 L4.4 12.1 L10.5 17.8" },
    { star: [19.6, 12, 2.8] },
  ],
  undo: [
    { d: "M8.9 4.4 L4.4 9 L9.2 13.4" },
    { d: "M5 9 C9 9 12.6 8.6 15.6 9.4 C18.7 10.4 20.1 12.6 19.7 15.2 C19.3 17.9 16.8 19.4 13.6 19.3", anew: true },
  ],
  redo: [
    { d: "M15.1 4.4 L19.6 9 L14.8 13.4" },
    { d: "M19 9 C15 9 11.4 8.6 8.4 9.4 C5.3 10.4 3.9 12.6 4.3 15.2 C4.7 17.9 7.2 19.4 10.4 19.3", anew: true },
  ],
  previousPage: [{ d: "M14.8 4.8 C12.8 7.4 10.6 9.8 8.3 11.9 C10.7 14.1 13 16.6 15 19.3", weight: 1.12, anew: true }],
  nextPage: [{ d: "M9.2 4.8 C11.2 7.4 13.4 9.8 15.7 11.9 C13.3 14.1 11 16.6 9 19.3", weight: 1.12, anew: true }],
  moveLeft: [
    { d: "M19.6 12 L4.8 12", weight: 1.12, anew: true },
    { d: "M10.2 6.4 L4.6 12 L10.4 17.6", weight: 1.12 },
  ],
  moveRight: [
    { d: "M4.4 12 L19.2 12", weight: 1.12, anew: true },
    { d: "M13.8 6.4 L19.4 12 L13.6 17.6", weight: 1.12 },
  ],
  moveUp: [
    { d: "M12 19.6 L12 4.8", weight: 1.12, anew: true },
    { d: "M6.4 10.2 L12 4.6 L17.6 10.4", weight: 1.12 },
  ],
  moveDown: [
    { d: "M12 4.4 L12 19.2", weight: 1.12, anew: true },
    { d: "M6.4 13.8 L12 19.4 L17.6 13.6", weight: 1.12 },
  ],
  narrower: [
    { d: "M12 4.4 L12 19.6" },
    { d: "M2.6 12 L8.6 12", anew: true },
    { d: "M5.8 8.6 L9 12 L5.8 15.4" },
    { d: "M21.4 12 L15.4 12" },
    { d: "M18.2 8.6 L15 12 L18.2 15.4" },
  ],
  wider: [
    { d: "M12 4.4 L12 19.6" },
    { d: "M9 12 L3 12", anew: true },
    { d: "M6 8.6 L2.8 12 L6 15.4" },
    { d: "M15 12 L21 12" },
    { d: "M18 8.6 L21.2 12 L18 15.4" },
  ],
  tiltLeft: [
    { d: "M6.4 13.6 L17 11.2 L19 18.9 L8.4 21.4 Z" },
    { d: "M18.6 7.4 C15.9 3.6 10.4 3.1 6.4 6.3", anew: true },
    { d: "M6.4 2.3 L6 6.6 L10.4 6.9" },
  ],
  tiltRight: [
    { d: "M7 11.2 L17.6 13.6 L15.6 21.4 L5 18.9 Z" },
    { d: "M5.4 7.4 C8.1 3.6 13.6 3.1 17.6 6.3", anew: true },
    { d: "M17.6 2.3 L18 6.6 L13.6 6.9" },
  ],
  bringForward: [
    { d: "M14.4 8 L14.4 3.8 L3.8 3.8 L3.9 14.4 L8 14.4", anew: true },
    { solid: "M9.4 9.4 L20.4 9.3 L20.5 20.5 L9.5 20.4 Z" },
  ],
  sendBack: [
    { solid: "M3.6 3.6 L14.6 3.5 L14.6 8.4 L8.4 8.4 L8.4 14.6 L3.5 14.6 Z" },
    { d: "M9.8 9.8 L20 9.7 L20.1 20.1 L9.9 20.1 Z", anew: true },
  ],
  duplicate: [
    { d: "M7.8 15.2 L3.9 15.2 L3.8 3.8 L15.2 3.8 L15.2 7.8" },
    { d: "M8.6 8.6 L20.3 8.5 L20.4 20.4 L8.7 20.3 Z" },
    { d: "M14.5 11.4 L14.5 17.6", anew: true },
    { d: "M11.4 14.5 L17.6 14.5" },
  ],
  remove: [
    { d: "M3.8 6.7 C9.2 6 14.8 6 20.2 6.6", anew: true },
    { d: "M9 6 C8.9 2.8 15.1 2.8 15 6" },
    { d: "M6 7.2 C6.4 12 6.9 16.4 7.5 20.5 L16.5 20.4 C17.2 16.3 17.6 11.9 18 7.1" },
    { d: "M10 10.2 L10.4 17.2", weight: 0.8 },
    { d: "M14 10.2 L13.6 17.2", weight: 0.8 },
  ],
  /** "Photos": a print of a far hill, a star over it. */
  photos: [
    { d: "M3.6 5.2 L20.4 5 L20.5 18.8 L3.7 19 Z" },
    { d: "M5.8 17.2 L10 11.6 L13 15.2 L14.8 13.4 L18.4 17", anew: true },
    { star: [15.8, 8.9, 2.4] },
  ],
  /** "Stickers": one cut round, a corner of it lifting. */
  stickers: [
    { d: "M12 3.6 C16.9 3.5 20.5 7.1 20.4 11.9 C20.4 12.7 20.3 13.4 20.1 14.1 L14.1 20.1 C13.4 20.3 12.6 20.4 11.8 20.4 C7.1 20.3 3.6 16.8 3.6 12.1 C3.6 7.3 7.2 3.7 12 3.6 Z" },
    { d: "M20.1 14.1 C16.6 13.3 13.3 16.5 14.1 20.1", anew: true },
    { star: [10.3, 10.6, 3.2] },
  ],
  /** "Cut out": the scissors. */
  cutOut: [
    { d: "M6.5 15.3 C8.2 15.3 9.4 16.5 9.4 18 C9.4 19.5 8.1 20.6 6.4 20.6 C4.8 20.6 3.6 19.4 3.7 17.9 C3.7 16.4 4.9 15.4 6.5 15.3 Z" },
    { d: "M17.6 15.3 C19.2 15.4 20.3 16.5 20.3 18 C20.3 19.5 19 20.6 17.4 20.6 C15.8 20.6 14.6 19.5 14.6 18 C14.6 16.5 15.9 15.3 17.6 15.3 Z" },
    { d: "M8.6 15.8 C12 11.8 15.2 7.6 18 3.4", anew: true },
    { d: "M15.4 15.8 C12 11.8 8.8 7.6 6 3.4" },
  ],
  /** "Crop": two set squares that cross. */
  crop: [
    { d: "M7 2.6 L7.1 16.9 L21.4 17", anew: true },
    { d: "M2.6 7 L16.9 7.1 L17 21.4" },
  ],
  /** "Mount": a print held in its four corners. */
  mount: [
    { d: "M5 6 L19 5.9 L19.1 18 L5.1 18.1 Z", weight: 0.8 },
    { solid: "M2.8 3.6 L9.6 3.6 L2.8 10.4 Z", anew: true },
    { solid: "M21.2 3.6 L21.2 10.4 L14.4 3.6 Z" },
    { solid: "M2.8 20.4 L2.8 13.6 L9.6 20.4 Z" },
    { solid: "M21.2 20.4 L14.4 20.4 L21.2 13.6 Z" },
  ],
  /** "Replace": one comes where another was. */
  replace: [
    { d: "M4.8 9.6 C6 6.2 8.9 4.2 12.2 4.3 C14.9 4.4 17.1 5.7 18.6 8", anew: true },
    { d: "M19.2 3.4 L18.9 8.4 L13.9 8.3" },
    { d: "M19.2 14.4 C18 17.8 15.1 19.8 11.8 19.7 C9.1 19.6 6.9 18.3 5.4 16" },
    { d: "M4.8 20.6 L5.1 15.6 L10.1 15.7" },
  ],
  add: [
    { d: "M12 4.2 L12 19.8", weight: 1.12, anew: true },
    { d: "M4.2 12.1 L19.8 12", weight: 1.12 },
  ],
  /** "Smaller": what is taken away. */
  minus: [{ d: "M4.2 12.1 L19.8 12", weight: 1.12, anew: true }],
  bold: [
    { d: "M7.2 4.2 L7.3 19.8", weight: 1.7 },
    { d: "M7.3 4.4 L12.4 4.4 C15 4.4 16.4 6 16.4 7.9 C16.4 10 14.8 11.5 12.4 11.5 L7.4 11.6" },
    { d: "M7.4 11.6 L13.2 11.5 C16.2 11.5 17.9 13.3 17.9 15.5 C17.9 18 16.1 19.6 13.1 19.6 L7.3 19.7", weight: 1.5, anew: true },
  ],
  italic: [
    { d: "M10.8 4.5 L18 4.3" },
    { d: "M14.6 4.6 L9.6 19.6", weight: 1.35, anew: true },
    { d: "M6 19.8 L13.2 19.6" },
  ],
  underline: [
    { d: "M7 4.2 L7.1 11.4 C7.1 14.9 9 16.8 12 16.8 C15 16.8 16.9 14.9 16.9 11.4 L16.8 4.2", weight: 1.12, anew: true },
    { d: "M5.2 20.3 L18.8 20.1" },
  ],
  /** The alignments: four lines of writing, set against one side or about their middle. */
  alignLeft: [
    { d: "M4 5.2 L20 5.1" },
    { d: "M4 9.8 L14.2 9.7", weight: 1.12, anew: true },
    { d: "M4 14.4 L20 14.3" },
    { d: "M4 19 L12.6 18.9" },
  ],
  alignCentre: [
    { d: "M4 5.2 L20 5.1" },
    { d: "M7 9.8 L17.2 9.7", weight: 1.12, anew: true },
    { d: "M4 14.4 L20 14.3" },
    { d: "M7.8 19 L16.4 18.9" },
  ],
  alignRight: [
    { d: "M4 5.2 L20 5.1" },
    { d: "M9.8 9.8 L20 9.7", weight: 1.12, anew: true },
    { d: "M4 14.4 L20 14.3" },
    { d: "M11.4 19 L20 18.9" },
  ],
  /** "Details": three rules with a mark set on each. */
  details: [
    { d: "M3.6 5.8 L20.4 5.7" },
    { d: "M3.6 12.1 L20.4 12", anew: true },
    { d: "M3.6 18.4 L20.4 18.3" },
    { star: [15.2, 5.8, 2.8] },
    { star: [8.6, 12, 2.8] },
    { star: [13.4, 18.3, 2.8] },
  ],
  cross: [
    { d: "M5.8 5.8 L18.2 18.2", weight: 1.12, anew: true },
    { d: "M18.2 6 L6 18.2", weight: 1.12 },
  ],
  /** "Saving": sand that runs. */
  saving: [
    { d: "M5.8 3.6 C9.9 3.3 14.1 3.3 18.2 3.5" },
    { d: "M5.8 20.5 C9.9 20.2 14.1 20.2 18.2 20.4" },
    { d: "M7.4 4.2 C7.3 8.6 11.9 9.9 12 12 C12.1 14.2 7.4 15.4 7.5 19.8" },
    { d: "M16.6 4.2 C16.7 8.6 12.1 9.9 12 12 C11.9 14.2 16.6 15.4 16.5 19.8", anew: true },
    { star: [12, 17, 2] },
  ],
  /** What has gone wrong: a star with a broken ray. */
  failed: [
    { solid: "M12 2.6 Q13.4 10.6 21.4 12 Q13.4 13.4 12 21.4 Q10.8 14.4 7 13 L8.6 12.1 L6.8 11.1 Q10.8 9.6 12 2.6 Z" },
    { solid: "M1.8 15.4 Q4.8 14 6.3 12.5 L6 14 L7.2 15.1 Q4.8 15 1.8 15.4 Z", anew: true },
  ],
} satisfies Record<string, Stroke[]>;
