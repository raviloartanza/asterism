/** The room on a thread of its own: it is told what the page knows, and tells it what happened. */
// First: what follows loads Three.js.
import "./worker-window";
import { createEngine, type Engine } from "./engine";
import type { FromWorker, ToWorker } from "./messages";

const scope = self as unknown as {
  postMessage(message: FromWorker, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
};
const tell = (message: FromWorker, transfer?: Transferable[]) => scope.postMessage(message, transfer);
let engine: Engine | null = null;

scope.onmessage = ({ data }) => {
  if (data.type === "ask") {
    const call = engine?.[data.call] as ((...values: unknown[]) => unknown) | undefined;
    // A picture is handed over, not copied.
    void Promise.resolve(call?.(...data.values)).then((value) =>
      tell({ type: "answer", id: data.id, value }, value instanceof ImageBitmap ? [value] : []),
    );
    return;
  }
  if (data.type !== "init") {
    if (engine) (engine[data.type] as (...values: unknown[]) => void)(...data.values);
    return;
  }
  createEngine(data.canvas, data.init, {
    onLost: () => tell({ type: "lost" }),
    onReadout: (text) => tell({ type: "readout", text }),
  }).then(
    (made) => {
      engine = made;
      // Two frames on, the first one has reached the screen.
      requestAnimationFrame(() => requestAnimationFrame(() => tell({ type: "ready", backend: made.backend })));
    },
    () => tell({ type: "failed" }),
  );
};
