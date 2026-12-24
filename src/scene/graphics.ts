/** A renderer on a canvas of its own, or NoGraphics where the device cannot draw. */
import { PCFShadowMap, NoToneMapping, SRGBColorSpace, WebGPURenderer } from "three/webgpu";
import { NoGraphics } from "./errors";

async function graphicsAvailable() {
  const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (gpu && (await gpu.requestAdapter().catch(() => null))) return true;
  // In a worker there is no document.
  const probe = typeof document === "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
  return !!probe.getContext("webgl2");
}

/** A canvas to draw on in the page: over its host's corner, and not read aloud. */
export function createCanvas() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;top:0;left:0;display:block";
  return canvas;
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
  /** Three starts a loop of its own with its first frame; at rest nothing may run. */
  const rest = () => loop._animation?.stop();
  /** Before the renderer is disposed of, so that its own end is not taken for a loss. */
  const unlisten = () => canvas.removeEventListener("webglcontextlost", lost);
  return { renderer, canvas, backend: backend as "webgpu" | "webgl2", rest, unlisten };
}

/** The frame rate and the quality step, where the PO judges them (workspace STACK.md). */
export function stagingReadout(host: HTMLElement) {
  if (!window.location.hostname.startsWith("staging-")) return null;
  const readout = document.createElement("div");
  readout.style.cssText =
    "position:absolute;right:6px;bottom:6px;z-index:10;padding:2px 6px;border-radius:4px;font:600 12px/16px monospace;background:var(--color-surface-raised);color:var(--color-text);pointer-events:none";
  host.append(readout);
  return readout;
}
