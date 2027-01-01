/** The interface's typefaces (DESIGN.md, Typography), named once for every document of the page. */
import { IM_Fell_Double_Pica, IM_Fell_English, Instrument_Sans } from "next/font/google";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
// Titles. Not preloaded: a first visit shows none, and the face would hold up the picture of the
// closed book. Where a book is kept, the first paint's script asks for it (first-paint.ts).
const fellTitle = IM_Fell_Double_Pica({ weight: "400", subsets: ["latin"], variable: "--font-fell-title", preload: false });
// The title's field comes only with the gold, so its face is not fetched ahead of the picture.
const fellField = IM_Fell_English({
  weight: "400",
  style: "italic",
  subsets: ["latin"],
  variable: "--font-fell-field",
  preload: false,
});

export const fontClasses = `${instrument.variable} ${fellTitle.variable} ${fellField.variable}`;
