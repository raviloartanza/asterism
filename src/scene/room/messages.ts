/** What the page and the room's worker say to each other. */
import type { Engine, RoomInit } from "./engine";

/** The calls of the engine that are passed on as they are. */
export type Call = Exclude<keyof Engine, "backend" | "dispose">;

export type ToWorker =
  | { type: "init"; canvas: OffscreenCanvas; init: RoomInit }
  | { type: Call; values: unknown[] };

export type FromWorker =
  | { type: "ready"; backend: Engine["backend"] }
  | { type: "failed" }
  | { type: "lost" }
  | { type: "readout"; text: string };
