/**
 * The scene's one way in (docs/ARCHITECTURE.md, Components). What is plain arithmetic is
 * handed on as it is; whatever draws is fetched only when it is asked for, so that the
 * page can use the first without waiting for Three.js.
 */
import type { RoomOptions, RoomScene } from "./room/client";
import type { Scene } from "./engine";

export { NoGraphics } from "./errors";
export { drawRoom, type Card, type Hinge, type Paint, type Room } from "./room/drawing";
export { framingFor, project, shelfPose, type Rect, type View as ViewSize } from "./room/framing";
export { NOMINAL, STEPS } from "./room/opening";
export type { Scene, SheetSpec, Sides, TurnHandle, View } from "./engine";
export type { RoomOptions, RoomScene };

/** The open book's scene. */
export const createScene = async (host: HTMLElement, onLost: () => void): Promise<Scene> =>
  (await import("./engine")).createScene(host, onLost);

/** The room and its opening. */
export const createRoom = async (host: HTMLElement, options: RoomOptions): Promise<RoomScene> =>
  (await import("./room/client")).createRoom(host, options);
