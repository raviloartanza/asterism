/** A renderer on a canvas of its own, or NoGraphics where the device cannot draw. */
import { PCFShadowMap, NoToneMapping, SRGBColorSpace, WebGPURenderer } from "three/webgpu";
import { createCanvas } from "./canvas";
import { NoGraphics } from "./errors";

async function graphicsAvailable() {
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (gpu && (await gpu.requestAdapter().catch(() => null))) return true;
  // In a worker there is no document.
  const probe = typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
  return !!probe.getContext("webgl2");
}

/** How long a renderer is quiet before it lets go of what it draws into, in milliseconds. */
export const QUIET = 1000;

/**
 * Lets go of what a renderer draws into once nothing has been drawn for a while: at three
 * device pixels a phone holds well over 100 MB of multisampled buffers for it. The frame last
 * drawn stays on the canvas, and the next one makes them again, as fine as before.
 */
export function lettingGo(renderer: object) {
  // Three keeps the target it draws into, for each canvas, and makes its buffers as it draws.
  const drawer = renderer as {
    render: (...values: unknown[]) => unknown;
    _frameBufferTargets?: Map<unknown, { dispose(): void }>;
  };
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let drawn = 0;
  // One timer at a time: it looks again if a frame has come since it was set.
  const look = () => {
    const left = drawn + QUIET - Date.now();
    waiting = left > 0 ? setTimeout(look, left) : undefined;
    if (left <= 0) drawer._frameBufferTargets?.forEach((target) => target.dispose());
  };
  const render = drawer.render;
  drawer.render = (...values) => {
    drawn = Date.now();
    waiting ??= setTimeout(look, QUIET);
    return render.apply(drawer, values);
  };
  return {
    stop() {
      clearTimeout(waiting);
      waiting = undefined;
    },
  };
}

/** Draws on `given`, a canvas of the page's or one handed to a worker, or on a new one. */
export async function createRenderer<C extends HTMLCanvasElement | OffscreenCanvas = HTMLCanvasElement>(
  onLost: () => void,
  given?: C,
) {
  if (!(await graphicsAvailable())) throw new NoGraphics();
  const canvas = given ?? (createCanvas() as C);
  const renderer = new WebGPURenderer({ canvas: canvas as HTMLCanvasElement, antialias: true });
  try {
    await renderer.init();
  } catch {
    renderer.dispose();
    throw new NoGraphics();
  }
  const backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "webgpu" : "webgl2";
  // Each material tone maps itself, so that a page or a picture can keep its exact colours.
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.dithering = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.onDeviceLost = () => onLost();
  const lost = () => onLost();
  canvas.addEventListener("webglcontextlost", lost);
  const loop = renderer as unknown as { _animation?: { stop(): void } };
  const held = lettingGo(renderer);
  /** Three starts a loop of its own with its first frame; at rest nothing may run. */
  const rest = () => loop._animation?.stop();
  /** Before the renderer is disposed of, so that its own end is not taken for a loss. */
  const unlisten = () => {
    held.stop();
    canvas.removeEventListener("webglcontextlost", lost);
  };
  return { renderer, canvas, backend: backend as "webgpu" | "webgl2", rest, unlisten };
}
