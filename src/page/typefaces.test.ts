// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { TYPEFACES } from "@/book/typefaces";
import { fontOf } from "./typefaces";

type Asked = { weight?: string | string[]; style?: string | string[]; preload?: boolean };
/** What each family was asked of the build with, by its name. */
const asked = vi.hoisted(() => new Map<string, Asked>());
vi.mock("next/font/google", async () => {
  const { TYPEFACES } = await import("@/book/typefaces");
  return Object.fromEntries(
    TYPEFACES.map(({ name }) => [
      name.replaceAll(" ", "_"),
      (options: Asked) => (asked.set(name, options), { style: { fontFamily: `'${name}'` } }),
    ]),
  );
});

/** Every weight and style of every family, as Google Fonts has them. */
const real = JSON.parse(
  readFileSync(join(process.cwd(), "node_modules/next/dist/compiled/@next/font/dist/google/font-data.json"), "utf8"),
) as Record<string, { weights: string[]; styles: string[] }>;

describe("the typefaces the build brings", () => {
  it.each(TYPEFACES.map((face) => [face.name, face] as const))("%s: each face that is offered, and none is fetched ahead", (name, face) => {
    const { weight, style, preload } = asked.get(name)!;
    const italic = "italic" in face;
    expect(preload).toBe(false);
    for (const offered of face.weights) expect(real[name].weights).toContain(String(offered));
    expect(italic).toBe(real[name].styles.includes("italic"));
    // Asked for by name, or, where no weight is named, the whole range of a variable family.
    if (weight) expect([weight].flat()).toEqual(face.weights.map(String));
    else expect(real[name].weights).toContain("variable");
    expect([style ?? "normal"].flat()).toEqual(italic ? ["normal", "italic"] : ["normal"]);
  });

  it("set a box in a face that is there", () => {
    expect(fontOf({ typeface: "caveat", size: 44, weight: 700, italic: true })).toBe("700 44px 'Caveat'");
    expect(fontOf({ typeface: "lora", size: 30, weight: 400, italic: true })).toBe("italic 400 30px 'Lora'");
  });
});
