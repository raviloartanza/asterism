/**
 * A typeface's name set in itself, through the one picture of all the names (npm run
 * type-names), in the colour of the text: no typeface is fetched for it.
 */
import type { CSSProperties } from "react";
import { TYPEFACES, type TypefaceId } from "@/book/typefaces";

export function TypeName({ id }: { id: TypefaceId }) {
  const at = TYPEFACES.findIndex((typeface) => typeface.id === id);
  return (
    <span className="type-name" aria-hidden="true" style={{ "--row": at } as CSSProperties}>
      {/* Where the system paints its own colours, a picture's shape is not seen. */}
      <span className="type-name-plain">{TYPEFACES[at].name}</span>
    </span>
  );
}
