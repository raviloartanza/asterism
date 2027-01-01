import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const source = join(import.meta.dirname, "..");
const styles = readdirSync(source, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".css"))
  .map((file) => join(source, file));

describe("a plate taken away (material.css)", () => {
  // The build's minifier writes `border-image: none` as `border-image:`, which the browser
  // drops: the frame stays on. The longhand comes through it.
  it("is taken by its source alone, in every style sheet", () => {
    const shorthand = styles.flatMap((file) =>
      /border-image:\s*none/.test(readFileSync(file, "utf8")) ? [relative(source, file)] : [],
    );
    expect(shorthand).toEqual([]);
  });
});

describe("forced colours (material.css, panels.css)", () => {
  const read = (file: string) => readFileSync(join(source, file), "utf8");

  // A variant or a state names its picture with more weight than the material it is made of:
  // only !important takes every one of them away, and leaves the edge the visitor's colours draw.
  it("takes the picture from every plate, button and piece, whatever its variant or state", () => {
    const css = read("ui/material.css");
    const forced = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.plate,\s*\.key,\s*\.piece\s*\{\s*border-image-source: none !important;/);
  });

  // Its picture was also its ground: without one the sky would show through what is read.
  it("gives a plate and a button the ground of the visitor's colours", () => {
    const css = read("ui/material.css");
    const forced = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.plate,\s*\.key\s*\{[^}]*background: Canvas;/);
  });

  // A transparent border is drawn in forced colours: bars at both sides of a page's number.
  it("gives a page's number a border only where it stands on gold", () => {
    const rule = /\.thumbnail-number \{[^}]*\}/.exec(read("app/panels.css"))![0];
    expect(rule).not.toContain("border");
  });
});
