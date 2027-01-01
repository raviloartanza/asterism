/** Writes pictures anew off the main thread, one at a time, as they are sent. */
import { rewrite, type Written } from "./photo-rewrite";

export type Asked = { file: Blob; opaque: boolean };
/** Null where this thread could not do it. */
export type Answered = Written | null;

self.onmessage = async ({ data }: MessageEvent<Asked>) => {
  let written: Answered = null;
  try {
    written = await rewrite(data.file, data.opaque, (width, height) => new OffscreenCanvas(width, height));
  } catch {
    // Told as nothing: the page tries it itself, and says so where that fails too.
  }
  self.postMessage(written);
};
