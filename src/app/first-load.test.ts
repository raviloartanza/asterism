/**
 * What the page's first load brings with it: everything its modules import as they stand, and
 * nothing that is imported when it is asked for.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = resolve(__dirname, "..");
/** An `import` or `export ... from` that is not of types alone, or one for its effect. */
const STANDING = /^(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?"([^"]+)"/gm;

function reached(entry: string, seen = new Map<string, string[]>()) {
  if (seen.has(entry)) return seen;
  const names = [...readFileSync(entry, "utf8").matchAll(STANDING)].map(([, name]) => name);
  seen.set(entry, names);
  for (const name of names) {
    const path = name.startsWith("@/") ? resolve(source, name.slice(2)) : name.startsWith(".") ? resolve(dirname(entry), name) : null;
    if (!path) continue;
    const file = [path, `${path}.ts`, `${path}.tsx`].find((file) => /\.tsx?$/.test(file) && existsSync(file));
    if (file) reached(file, seen);
  }
  return seen;
}

const first = reached(resolve(source, "app/page.tsx"));

describe("the first load", () => {
  it("brings the closed book", () => {
    expect([...first.keys()]).toContain(resolve(source, "cover/closed-book.tsx"));
  });

  it("brings nothing of Three.js", () => {
    expect([...first].filter(([, names]) => names.some((name) => /^three(\/|$)/.test(name)))).toEqual([]);
  });

  it("brings nothing that only the sky's canvas draws with, which comes after the first paint", () => {
    const later = ["canvas", "day", "day-shaders", "shaders", "rays", "flock", "heaps"];
    for (const name of later) expect([...first.keys()]).not.toContain(resolve(source, `sky/${name}.ts`));
  });

  it("brings nothing that draws on a page, which comes with the open book", () => {
    expect([...first].filter(([, names]) => names.includes("perfect-freehand"))).toEqual([]);
    for (const name of ["page/ink.ts", "page/outline.ts", "book/drawing.ts", "book/hand.ts"]) {
      expect([...first.keys()]).not.toContain(resolve(source, name));
    }
  });

  it("brings none of the typefaces a page is written in, whose styles would hold up the first paint", () => {
    expect([...first.keys()]).not.toContain(resolve(source, "page/typefaces.ts"));
  });

  it("brings the icons of the closed book and of the views in its place, and none of the editor's", () => {
    // The two views are fetched when one is shown, on a page that never had an editor.
    const views = ["app/error-view.tsx", "app/not-found-view.tsx"].map((file) => reached(resolve(source, file)));
    const shown = [...new Set([first, ...views].flatMap((one) => [...one.keys()]))];
    expect(shown).not.toContain(resolve(source, "ui/icons/editor-meanings.ts"));
    // And nothing stands in their module that none of them shows.
    const used = shown.map((file) => readFileSync(file, "utf8")).join("\n");
    const named = [...readFileSync(resolve(source, "ui/icons/meanings.ts"), "utf8").matchAll(/^export const (\w+)/gm)];
    expect(named.length).toBeGreaterThan(0);
    expect(named.map(([, name]) => name).filter((name) => !used.includes(`icons.${name}`))).toEqual([]);
  });
});
