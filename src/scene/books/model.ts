/**
 * A book of any model, as the movements know it (DESIGN.md, Book Models): a closed thing
 * that leans, is pulled, and opens. Nothing that moves it knows which model it is.
 *
 * It is drawn in book space: one unit a page's width, the spine along x = 0, the head up
 * (+y), and the front cover toward +z. Lying open, its pages are at z = 0.
 */
import type { Group, Object3D, Texture } from "three/webgpu";
import { BINDING } from "@/book/open-book";
import { PAGE_HEIGHT, PAGE_WIDTH } from "@/book/types";
import type { BookLight } from "../materials";
import type { Colour } from "./kit";

export const HEIGHT = PAGE_HEIGHT / PAGE_WIDTH;
export const BLOCK = BINDING.block / PAGE_WIDTH;
export const COVER = BINDING.cover / PAGE_WIDTH;
/** From the spine's middle of height to the head of the boards. */
export const TOP = HEIGHT / 2 + BLOCK + COVER;
/** The far face of the back board, and the fore edge of the boards, of a closed book. */
export const BACK = -0.065;
export const REACH = BINDING.gutter / PAGE_WIDTH + 1 + BLOCK + COVER;
/** A board's own thickness: two of them and the block make a closed book. */
export const BOARD = 0.04;

/**
 * What holds a closed book shut, posed by how far it is undone: 0 fastened, 1 off and out of
 * the cover's way. A model that nothing holds has none.
 */
export type Fastening = (undone: number) => void;

export type BookKit = {
  colour: Colour;
  fibres: Texture;
  light: BookLight;
  /** Whether the scene's own lights may fall on it (materials.ts, `bound`). */
  lit: boolean;
};

export type BookBody = {
  group: Group;
  /** Closed: how far the spine's face stands from x = 0, and the middle of the book's depth. */
  spineAt: number;
  middle: number;
  /** Closed: its cover's width, spine's face to fore edge. */
  wide: number;
  /**
   * Where each leaf is punched for a wire: how wide the strip beside its page is, in page
   * widths, and the picture of it. It goes wherever its leaf goes.
   */
  punch?: { width: number; picture: Texture };
  /** Where the open book's pictured pages lie, for the scene to hang them on. */
  leaves: { left: Object3D; right: Object3D };
  /** `k` 0 closed, 1 lying open and flat. `read` is the share of the pages under the cover. */
  open(k: number, read: number): void;
  /** Open and at rest: half the channel between the pages, and how far through the book. */
  shape(gutter: number, read: number): void;
  /** The pictures of its labels: on the spine, and on the front cover. */
  labels(spine: Texture | null, cover: Texture | null): void;
  /** The soft dark it leaves on what it lies on, 0 to 1. */
  grounded(amount: number): void;
  dispose(): void;
};

/**
 * A model made ready in one renderer: its cloth, paper, and thread are made once, and every
 * book of it shares them.
 */
export type BookModel = (kit: BookKit) => {
  /** One book, `depth` deep from the back board's face to the cover's, closed. */
  make(depth: number): BookBody;
  dispose(): void;
};
