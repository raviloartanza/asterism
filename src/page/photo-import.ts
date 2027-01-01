/**
 * A chosen, dropped, or pasted file made into a picture that can be kept. Several are read one
 * after another, whoever asks, so that a phone holds one large picture at a time.
 */
import { checked, type Rejected } from "./photo-file";
import { rewrite, type Written } from "./photo-rewrite";
import type { Answered, Asked } from "./photo.worker";

export type { Written } from "./photo-rewrite";
export type { Rejected } from "./photo-file";
export type Imported = { ok: true; value: Written } | { ok: false; failure: Rejected };

let worker: Worker | null | undefined;

const started = () => {
  if (worker !== undefined) return worker;
  worker =
    typeof Worker === "function" && typeof OffscreenCanvas === "function"
      ? new Worker(new URL("./photo.worker.ts", import.meta.url), { type: "module" })
      : null;
  return worker;
};

/** What the worker makes of it; null where there is none, or it could not. */
function elsewhere(asked: Asked): Promise<Answered> {
  const its = started();
  if (!its) return Promise.resolve(null);
  return new Promise((resolve) => {
    its.onmessage = ({ data }: MessageEvent<Answered>) => resolve(data);
    its.onerror = () => {
      worker = null;
      resolve(null);
    };
    its.postMessage(asked);
  });
}

const surface = (width: number, height: number) => Object.assign(document.createElement("canvas"), { width, height });

async function read(file: Blob): Promise<Imported> {
  const header = await checked(file);
  if (!header.ok) return header;
  // By what it is, not by what it is called: the decoder is told the same.
  const typed = file.slice(0, file.size, header.value.type);
  const opaque = header.value.type === "image/jpeg";
  try {
    return { ok: true, value: (await elsewhere({ file: typed, opaque })) ?? (await rewrite(typed, opaque, surface)) };
  } catch {
    return { ok: false, failure: "unreadable" };
  }
}

let before: Promise<unknown> = Promise.resolve();

export function importPicture(file: Blob): Promise<Imported> {
  const next = before.then(() => read(file));
  before = next.catch(() => {});
  return next;
}
