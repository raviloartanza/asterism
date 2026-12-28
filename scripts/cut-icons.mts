/**
 * Cuts the icons' drawings (src/ui/icons/drawings.mts) into the outlines that ship: those the
 * closed book shows into closed.ts, and the open book's into open.ts, so that the first load
 * holds only what it shows. Run by `npm run cut-icons` after a drawing changes.
 */
import { writeFileSync } from "node:fs";
import { cut } from "../src/ui/icons/burin.mts";
import { CLOSED, OPEN } from "../src/ui/icons/drawings.mts";

const folder = new URL("../src/ui/icons/", import.meta.url);

for (const [name, drawings] of Object.entries({ closed: CLOSED, open: OPEN })) {
  const lines = Object.entries(drawings).map(([icon, strokes]) => {
    const [rest, anew, way] = cut(strokes);
    return `export const ${icon}: Cut = [\n  ${JSON.stringify(rest)},\n  ${JSON.stringify(anew)},\n  "${way}",\n];\n`;
  });
  const head = `/* Cut by scripts/cut-icons.mts from drawings.mts. Not to be changed by hand. */\nimport type { Cut } from "./burin.mts";\n\n`;
  writeFileSync(new URL(`${name}.ts`, folder), head + lines.join("\n"));
  console.log(`src/ui/icons/${name}.ts: ${lines.length} icons`);
}
