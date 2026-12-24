/** What the page and the room's worker say to each other. */
import type { Engine, RoomInit } from "./engine";

/** The calls of the engine that are answered. */
export type Ask = "shelve" | "grab" | "lift" | "picture";
/** Those that are passed on as they are, and not answered. */
export type Call = Exclude<keyof Engine, "backend" | "dispose" | Ask>;

export type ToWorker =
  | { type: "init"; canvas: OffscreenCanvas; init: RoomInit }
  | { type: Call; values: unknown[] }
  | { type: "ask"; id: number; call: Ask; values: unknown[] };

export type FromWorker =
  | { type: "ready"; backend: Engine["backend"] }
  | { type: "failed" }
  | { type: "lost" }
  | { type: "answer"; id: number; value: unknown }
  | { type: "readout"; text: string };
