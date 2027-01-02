"use client";

/** *Style*: the eight ready styles (DESIGN.md, Ready Styles), each a look put on at once. */
import { styleOf } from "@/book/styles";
import type { TextActions } from "./offers";
import { Part } from "./panel-row";
import { StylePieces } from "./ready-styles";

export function StylePart({ actions }: { actions: TextActions }) {
  return (
    <Part id="style" name="Style">
      <StylePieces marked={styleOf(actions.item)} wear={actions.wear} />
    </Part>
  );
}
