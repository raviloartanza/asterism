/**
 * What the page's thread has to evaluate before the visitor does anything: the room is drawn in
 * a worker, so none of Three.js belongs there (a megabyte of it was a fifth of a second on a
 * phone, counted against Total Blocking Time).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const src = resolve(__dirname, "../..");
/** What is fetched and run before the first act: the stage, the scene's way in, and the room's page side. */
const ROOTS = ["app/stage.tsx", "scene/index.ts", "scene/room/client.ts"];

/** The modules a file imports when it is run: not its types, and not what it fetches later. */
function importsOf(file: string) {
  const code = readFileSync(file, "utf8");
  return [...code.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^;"']*?\sfrom\s+)?["']([^"']+)["']/gm)].map((found) => found[1]);
}

function fileOf(from: string, specifier: string) {
  if (!specifier.startsWith(".") && !specifier.startsWith("@/")) return null;
  const base = specifier.startsWith("@/") ? join(src, specifier.slice(2)) : resolve(dirname(from), specifier);
  return [`${base}.ts`, `${base}.tsx`, join(base, "index.ts"), base].find((path) => /\.tsx?$/.test(path) && existsSync(path)) ?? null;
}

/** The first way from `root` to a module of Three.js, or none. */
function wayToThree(root: string) {
  const seen = new Set<string>();
  const walk = (file: string, way: string[]): string[] | null => {
    if (seen.has(file)) return null;
    seen.add(file);
    for (const specifier of importsOf(file)) {
      if (specifier === "three" || specifier.startsWith("three/")) return [...way, specifier];
      const next = fileOf(file, specifier);
      const found = next && walk(next, [...way, relative(src, next)]);
      if (found) return found;
    }
    return null;
  };
  return walk(join(src, root), [root]);
}

describe("the page's thread before the first act", () => {
  it.each(ROOTS)("loads no Three.js by way of %s", (root) => {
    expect(wayToThree(root)).toBeNull();
  });

  it("would be told of it if it did", () => {
    expect(wayToThree("scene/engine.ts")).not.toBeNull();
  });
});
