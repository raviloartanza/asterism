import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPictures } from "./pictures";

const asked: string[] = [];
const decoded: ImageBitmapOptions[] = [];
function answering(ok: (address: string) => boolean) {
  vi.stubGlobal("fetch", async (address: string) => {
    asked.push(address);
    return { ok: ok(address), blob: async () => address };
  });
  vi.stubGlobal("createImageBitmap", async (blob: string, options: ImageBitmapOptions) => {
    decoded.push(options);
    return { from: blob };
  });
}
afterEach(() => {
  asked.length = decoded.length = 0;
  vi.unstubAllGlobals();
});

describe("the painted pictures of the whirl", () => {
  it("are fetched in their order, whole on a large screen and at half size on a phone", async () => {
    answering(() => true);
    expect(await loadPictures(["near", "mid", "far", "detail"], false)).toHaveLength(4);
    expect(asked).toEqual(["/sky/near.avif", "/sky/mid.avif", "/sky/far.avif", "/sky/detail.avif"]);
    asked.length = 0;
    await loadPictures(["near", "mid", "far", "detail"], true);
    // The fine picture is small as it is.
    expect(asked).toEqual(["/sky/near-s.avif", "/sky/mid-s.avif", "/sky/far-s.avif", "/sky/detail.avif"]);
  });

  it("are decoded off the main thread with their numbers as they are", async () => {
    answering(() => true);
    await loadPictures(["near"], false);
    expect(decoded[0]).toEqual({ premultiplyAlpha: "none", colorSpaceConversion: "none" });
  });

  it("are none at all where one cannot be had", async () => {
    answering((address) => !address.includes("mid"));
    expect(await loadPictures(["near", "mid"], false)).toBeNull();
    vi.stubGlobal("fetch", async () => Promise.reject(new Error("offline")));
    expect(await loadPictures(["near"], false)).toBeNull();
  });
});
