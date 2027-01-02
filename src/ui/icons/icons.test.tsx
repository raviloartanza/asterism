// @vitest-environment jsdom
/**
 * The icons (DESIGN.md, Interface Components: Icons): Lucide's, as it draws them, named by what
 * they mean here in two modules, the first load's and the editor's, with the notices its licences
 * ask for.
 */
import { cleanup, render } from "@testing-library/react";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Icon } from "./icon";
import * as meanings from "./editor-meanings";
import type { Meaning } from "./meanings";
import { watchPresses } from "./press";

afterEach(cleanup);

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? sources(join(dir, entry.name)) : [join(dir, entry.name)],
  );

describe("an icon", () => {
  const drawn = (size?: number) => {
    const { container } = render(<Icon of={meanings.pages} size={size} />);
    return container.querySelector("svg")!;
  };

  it("is Lucide's, 18 px with a line of 1.75 that keeps its weight at every size", () => {
    const svg = drawn();
    expect([svg.getAttribute("width"), svg.getAttribute("height")]).toEqual(["18", "18"]);
    expect(svg.getAttribute("stroke-width")).toBe("1.75");
    expect(svg.getAttribute("fill")).toBe("none");
    expect([...svg.children].every((part) => part.getAttribute("vector-effect") === "non-scaling-stroke")).toBe(true);
  });

  it("is 20 px where the rail and the dock ask for it", () => {
    expect(drawn(20).getAttribute("width")).toBe("20");
  });

  it("is never read out: the piece's name says it", () => {
    expect(drawn().getAttribute("aria-hidden")).toBe("true");
  });

  it("says how it moves when its piece is pressed", () => {
    expect(drawn().getAttribute("data-move")).toBe("dip");
    const { container } = render(<Icon of={meanings.nextPage} />);
    expect(container.querySelector("svg")!.getAttribute("data-move")).toBe("right");
  });
});

describe("a pressed piece", () => {
  const played: { on: string; frames: Keyframe[]; took: number }[] = [];
  const press = (calm = false, move?: "left") => {
    vi.stubGlobal("matchMedia", () => ({ matches: calm }));
    document.documentElement.style.setProperty("--duration-icon", "160ms");
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (this: Element, frames: Keyframe[], how: KeyframeAnimationOptions) {
      played.push({ on: this.getAttribute("data-move")!, frames, took: how.duration as number });
      return {} as Animation;
    } as typeof animate;
    const stop = watchPresses();
    const { container } = render(
      <button type="button">
        <Icon of={move ? meanings.previousPage : meanings.pages} />
      </button>,
    );
    container.querySelector("button")!.click();
    stop();
    Element.prototype.animate = animate;
    vi.unstubAllGlobals();
    document.documentElement.style.removeProperty("--duration-icon");
  };
  afterEach(() => void (played.length = 0));

  it("has its icon move as a whole, once, in 160 ms, the way its meaning says", () => {
    press();
    expect(played).toHaveLength(1);
    expect([played[0].on, played[0].took]).toEqual(["dip", 160]);
    expect(played[0].frames.at(0)).toEqual(played[0].frames.at(-1));
    press(false, "left");
    expect(played[1].on).toBe("left");
    expect(played[1].frames).not.toEqual(played[0].frames);
  });

  it("stays still with reduced motion: its colour alone says it", () => {
    press(true);
    expect(played).toEqual([]);
  });
});

describe("the set", () => {
  it("is named in two modules, the first load's and the editor's, and nowhere else", () => {
    const borrowed = sources("src")
      .filter((file) => !/\.test\.tsx?$/.test(file))
      .filter((file) => /from "lucide/.test(readFileSync(file, "utf8")));
    expect(borrowed.toSorted()).toEqual(["src/ui/icons/editor-meanings.ts", "src/ui/icons/icon.tsx", "src/ui/icons/meanings.ts"]);
    // The component only takes the type of a drawing from it.
    expect(readFileSync("src/ui/icons/icon.tsx", "utf8")).toContain('import type { LucideIcon } from "lucide-react";');
  });

  it("comes with the notices of Lucide and of Feather, in a file beside it that is not Markdown", () => {
    const notices = readFileSync("src/ui/icons/LICENCES.txt", "utf8");
    const own = readFileSync("node_modules/lucide-react/LICENSE", "utf8");
    expect(notices).toContain("ISC License");
    expect(notices).toContain("Lucide Icons and Contributors");
    expect(notices).toContain("The MIT License (MIT)");
    expect(notices).toContain("Cole Bemis");
    // Word for word what the package in use says.
    expect(notices).toContain(own.trim());
  });

  it("leaves no drawing of its own behind", () => {
    for (const gone of ["drawings.mts", "burin.mts", "open.ts", "closed.ts"]) expect(existsSync(`src/ui/icons/${gone}`), gone).toBe(false);
    expect(existsSync("scripts/cut-icons.mts")).toBe(false);
    expect(JSON.parse(readFileSync("package.json", "utf8")).scripts["cut-icons"]).toBeUndefined();
  });

  const { back, photos, stickers, paper, pages, skyHold, undo, redo, select, write, draw, previousPage, nextPage } = meanings;
  const { pen, marker, goldPen, eraser, lineWidth, done, openBook, newBook, theme, report, takeBack } = meanings;
  const { moveLeft, moveRight, moveUp, moveDown, tiltLeft, tiltRight, narrower, wider, bringForward, sendBack, duplicate, remove, add, minus } =
    meanings;
  const { crop, cutOut, mount, details, bold, italic, underline } = meanings;

  it.each<[string, Meaning[]]>([
    ["the rail", [back, undo, redo, stickers, photos, paper, pages, skyHold]],
    ["the dock of an open book", [select, write, draw, previousPage, nextPage]],
    ["the phone's bar", [write, draw, stickers, photos, paper, pages]],
    ["the dock while drawing", [pen, marker, goldPen, eraser, lineWidth, previousPage, nextPage, done]],
    ["the dock of a closed book", [takeBack, openBook, newBook, skyHold, theme, report]],
    ["Place, in the properties panel", [minus, add, tiltLeft, tiltRight, moveLeft, moveUp, moveDown, moveRight, narrower, wider, bringForward, sendBack, duplicate, remove]],
    ["the item bar", [minus, add, bold, italic, underline, bringForward, sendBack, crop, mount, cutOut, duplicate, remove, details]],
  ])("gives no two pieces of %s the same drawing", (_, pieces) => {
    expect(new Set(pieces.map((piece) => piece.drawn)).size).toBe(pieces.length);
  });
});
