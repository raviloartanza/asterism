/**
 * The scene's one way in (docs/ARCHITECTURE.md, Components). What draws is fetched only when it
 * is asked for, so that nothing of Three.js is in the first load.
 */
import type { Scene } from "./engine";

export type { Scene, SheetSpec, Sides, TurnHandle, View } from "./engine";

/** The open book's scene. */
export const createScene = async (host: HTMLElement, onLost: () => void): Promise<Scene> =>
  (await import("./engine")).createScene(host, onLost);
