/**
 * The painted pictures of the day's whirl (scripts/draw-clouds.mts), fetched after the first
 * paint and decoded off the main thread, their numbers as they are: they are not colours to
 * the browser but the measure of the clouds (day-shaders.ts).
 */
export async function loadPictures(names: readonly string[], small: boolean): Promise<ImageBitmap[] | null> {
  try {
    return await Promise.all(
      names.map(async (name) => {
        // The fine picture is small as it is; the rings' pictures have a phone's size too.
        const answer = await fetch(`/sky/${name}${small && name !== "detail" ? "-s" : ""}.avif`);
        if (!answer.ok) throw new Error(`no ${name}`);
        return createImageBitmap(await answer.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      }),
    );
  } catch {
    // The still picture of the clouds stands in their place (canvas.ts).
    return null;
  }
}
