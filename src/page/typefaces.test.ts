import { describe, expect, it, vi } from "vitest";
import { fontOf, loadTypeface } from "./typefaces";

// As the build gives them: the typeface, and a stand-in built on a font of the device.
vi.mock("next/font/google", () => {
  const names = [
    "Bagel_Fat_One", "Caveat", "Chango", "Cinzel", "Courier_Prime", "Covered_By_Your_Grace", "Cutive_Mono",
    "Homemade_Apple", "IM_Fell_Double_Pica", "IM_Fell_English", "Instrument_Sans", "Kalam", "Lora", "Nunito",
    "Permanent_Marker", "Playfair_Display", "Reenie_Beanie", "Rock_Salt", "Shadows_Into_Light", "Shrikhand",
    "Special_Elite", "Young_Serif",
  ];
  return Object.fromEntries(
    names.map((name) => {
      const family = name.replaceAll("_", " ");
      return [name, () => ({ style: { fontFamily: `'${family}', '${family} Fallback'` } })];
    }),
  );
});

const box = { typeface: "caveat", size: 44, weight: 400, italic: false } as const;

describe("loading a typeface", () => {
  it("asks for the typeface alone: a device without the stand-in's font refuses the pair", async () => {
    const load = vi.fn(() => Promise.resolve([]));
    vi.stubGlobal("document", { fonts: { load } });
    await loadTypeface({ ...box, text: "Sea air" });
    expect(load).toHaveBeenCalledExactlyOnceWith("400 44px 'Caveat'", "Sea air");
    vi.unstubAllGlobals();
  });

  it("answers, not throws, when the typeface cannot be fetched: the page keeps the stand-in", async () => {
    vi.stubGlobal("document", { fonts: { load: () => Promise.reject(new Error("offline")) } });
    await expect(loadTypeface({ ...box, text: "Sea air" })).resolves.toBe(false);
    vi.unstubAllGlobals();
  });

  it("still names the stand-in where text is set, for the moment before the typeface is there", () => {
    expect(fontOf(box)).toBe("400 44px 'Caveat', 'Caveat Fallback'");
  });
});
