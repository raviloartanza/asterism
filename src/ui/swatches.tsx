/**
 * What writing is made in (DESIGN.md, Color): the paper's own ink, black, white, every map
 * colour with a deep and a light tone, and the two foils. The panel and the bar's plate hold
 * the same.
 */
import { GoldTile } from "./gold-tile";
import { TONES } from "@/book/colour";
import { inkOn, PAPER_INK, type Colour, type Finish, type Paper, type TextBox } from "@/book/types";
import { Icon } from "./icons/icon";
import * as icons from "./icons/editor-meanings";

/** The mark of the one chosen, as on a paper. */
export const Chosen = () => (
  <span className="chosen-mark" aria-hidden="true">
    <Icon of={icons.done} size={12} />
  </span>
);

const NAMES: Record<(typeof TONES)[number]["hue"], string> = {
  rubric: "Rubric red",
  rose: "Rose",
  ochre: "Ochre",
  verdigris: "Verdigris green",
  dusk: "Dusk blue",
  midnight: "Midnight blue",
};

const lower = (name: string) => name[0].toLowerCase() + name.slice(1);

/** What a colour is called: on its swatch, and on the bar. */
export function swatchName(colour: Colour): string {
  if (colour === PAPER_INK) return "The paper’s own ink";
  if (colour === "black") return "Black";
  if (colour === "white") return "White";
  for (const { hue, light, base, deep } of TONES) {
    if (colour === base) return NAMES[hue];
    if (colour === light) return `Light ${lower(NAMES[hue])}`;
    if (colour === deep) return `Deep ${lower(NAMES[hue])}`;
  }
  return colour;
}

/** What is chosen of: the colour and the finish of writing, or of a drawing's lines. */
type Worn = Pick<TextBox, "colour" | "finish">;

/** A dab of ink: pressed where the writing is in it, and in ink. */
function Swatch({
  name,
  colour,
  item,
  paper,
  onPick,
}: {
  name: string;
  colour: Colour;
  item: Worn;
  paper: Paper;
  onPick: (colour: Colour) => void;
}) {
  const shown = colour.startsWith("#") ? colour : `var(--color-${inkOn(colour, paper.tone)})`;
  const chosen = item.finish === "ink" && item.colour === colour;
  return (
    <button
      type="button"
      aria-label={name}
      data-tip={name}
      aria-pressed={chosen}
      className="swatch"
      // The paper's own is shown as its ink on a piece of that paper.
      data-own={colour === PAPER_INK || undefined}
      style={{ "--ink": shown, ...(colour === PAPER_INK && { "--on": `var(--color-paper-${paper.tone})` }) } as React.CSSProperties}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => onPick(colour)}
    >
      {chosen && <Chosen />}
    </button>
  );
}

export function Inks({
  item,
  paper,
  onPick,
  children,
}: {
  item: Worn;
  paper: Paper;
  onPick: (colour: Colour) => void;
  /** What stands beside the first three, as the way to any colour does. */
  children?: React.ReactNode;
}) {
  const swatch = (colour: Colour) => (
    <Swatch key={colour} name={swatchName(colour)} colour={colour} item={item} paper={paper} onPick={onPick} />
  );
  return (
    <div role="group" aria-label="Ink" className="inks">
      <div className="inks-plain">
        {swatch(PAPER_INK)}
        {swatch("black")}
        {swatch("white")}
        {children}
      </div>
      {/* A column to each map colour: light over the colour itself over deep. */}
      <div className="inks-map">
        {TONES.map(({ light }) => swatch(light))}
        {TONES.map(({ base }) => swatch(base))}
        {TONES.map(({ deep }) => swatch(deep))}
      </div>
    </div>
  );
}

const FINISH: Record<Finish, string> = { ink: "Ink", gold: "Gold foil", silver: "Silver foil" };

export function Finishes({ item, paper, onPick }: { item: Worn; paper: Paper; onPick: (finish: Finish) => void }) {
  // The ink's dab is of the ink the writing has, or would go back to.
  const ink = item.colour.startsWith("#") ? item.colour : `var(--color-${inkOn(item.colour, paper.tone)})`;
  return (
    <div role="group" aria-label="Finish" className="finishes">
      <GoldTile />
      {(Object.keys(FINISH) as Finish[]).map((finish) => (
        <button
          key={finish}
          type="button"
          aria-label={FINISH[finish]}
          aria-pressed={item.finish === finish}
          className="finish"
          data-finish={finish}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => onPick(finish)}
        >
          <span className="finish-dab" aria-hidden="true" style={finish === "ink" ? { background: ink } : undefined} />
          {finish === "ink" ? "Ink" : finish === "gold" ? "Gold" : "Silver"}
        </button>
      ))}
    </div>
  );
}
