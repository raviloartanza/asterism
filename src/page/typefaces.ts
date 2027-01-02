/**
 * The visitor's typefaces (DESIGN.md, Typography), self-hosted by the build. None is
 * fetched ahead: the browser downloads one when a page uses it.
 */
import {
  Bagel_Fat_One,
  Caveat,
  Chango,
  Cinzel,
  Courier_Prime,
  Covered_By_Your_Grace,
  Cutive_Mono,
  Homemade_Apple,
  IM_Fell_Double_Pica,
  IM_Fell_English,
  Instrument_Sans,
  Kalam,
  Lora,
  Nunito,
  Permanent_Marker,
  Playfair_Display,
  Reenie_Beanie,
  Rock_Salt,
  Shadows_Into_Light,
  Shrikhand,
  Special_Elite,
  Young_Serif,
} from "next/font/google";
import { nearestFace, type TypefaceId } from "@/book/typefaces";
import type { TextBox } from "@/book/types";

// Each call names what it is asked with where it stands: the build reads them as they are
// written. A variable family named without a weight brings its whole range.
const caveat = Caveat({ subsets: ["latin"], preload: false });
const kalam = Kalam({ weight: ["300", "400", "700"], subsets: ["latin"], preload: false });
const reenieBeanie = Reenie_Beanie({ weight: "400", subsets: ["latin"], preload: false });
const shadowsIntoLight = Shadows_Into_Light({ weight: "400", subsets: ["latin"], preload: false });
const homemadeApple = Homemade_Apple({ weight: "400", subsets: ["latin"], preload: false });
const permanentMarker = Permanent_Marker({ weight: "400", subsets: ["latin"], preload: false });
const rockSalt = Rock_Salt({ weight: "400", subsets: ["latin"], preload: false });
const coveredByYourGrace = Covered_By_Your_Grace({ weight: "400", subsets: ["latin"], preload: false });
const youngSerif = Young_Serif({ weight: "400", subsets: ["latin"], preload: false });
const lora = Lora({ style: ["normal", "italic"], subsets: ["latin"], preload: false });
const playfairDisplay = Playfair_Display({ style: ["normal", "italic"], subsets: ["latin"], preload: false });
const imFellEnglish = IM_Fell_English({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], preload: false });
const imFellDoublePica = IM_Fell_Double_Pica({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], preload: false });
const cinzel = Cinzel({ subsets: ["latin"], preload: false });
const specialElite = Special_Elite({ weight: "400", subsets: ["latin"], preload: false });
const courierPrime = Courier_Prime({ weight: ["400", "700"], style: ["normal", "italic"], subsets: ["latin"], preload: false });
const cutiveMono = Cutive_Mono({ weight: "400", subsets: ["latin"], preload: false });
const instrumentSans = Instrument_Sans({ style: ["normal", "italic"], subsets: ["latin"], preload: false });
const nunito = Nunito({ style: ["normal", "italic"], subsets: ["latin"], preload: false });
const bagelFatOne = Bagel_Fat_One({ weight: "400", subsets: ["latin"], preload: false });
const shrikhand = Shrikhand({ weight: "400", subsets: ["latin"], preload: false });
const chango = Chango({ weight: "400", subsets: ["latin"], preload: false });

const FAMILIES: Record<TypefaceId, { style: { fontFamily: string } }> = {
  caveat,
  kalam,
  "reenie-beanie": reenieBeanie,
  "shadows-into-light": shadowsIntoLight,
  "homemade-apple": homemadeApple,
  "permanent-marker": permanentMarker,
  "rock-salt": rockSalt,
  "covered-by-your-grace": coveredByYourGrace,
  "young-serif": youngSerif,
  lora,
  "playfair-display": playfairDisplay,
  "im-fell-english": imFellEnglish,
  "im-fell-double-pica": imFellDoublePica,
  cinzel,
  "special-elite": specialElite,
  "courier-prime": courierPrime,
  "cutive-mono": cutiveMono,
  "instrument-sans": instrumentSans,
  nunito,
  "bagel-fat-one": bagelFatOne,
  shrikhand,
  chango,
};

type Styled = Pick<TextBox, "typeface" | "size" | "weight" | "italic">;

/**
 * The CSS `font` of a text box, in page units, for an element and for a canvas alike: of a
 * face its family has, so that no engine makes one up its own way.
 */
export const fontOf = ({ typeface, size, weight, italic }: Styled) => {
  const face = nearestFace(typeface, weight, italic);
  return `${face.italic ? "italic " : ""}${face.weight} ${size}px ${FAMILIES[typeface].style.fontFamily}`;
};

/**
 * Waits until a text box's typeface is there to be measured and drawn. False when it cannot
 * be fetched: the text is then set, on the page and on the sheet alike, in the stand-in.
 */
export async function loadTypeface(box: Styled & { text?: string }) {
  // The typeface alone: next/font's stand-in is built on a font of the device, such as Arial,
  // and where the device has none the browser refuses the whole list.
  const own = fontOf(box).replace(/,.*$/, "");
  try {
    await document.fonts.load(own, box.text || "Aa");
    return true;
  } catch {
    return false;
  }
}
