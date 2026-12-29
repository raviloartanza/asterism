import { notFound } from "next/navigation";
import { connection } from "next/server";
import { TYPEFACES } from "@/book/typefaces";
import { fontOf } from "@/page/typefaces";

/**
 * Each typeface's name set in itself, one row under another: what `npm run type-names` takes a
 * picture of, so that the list of typefaces shows all 22 without fetching one. Like the page
 * beside it, it exists only where it is asked for.
 */
export default async function Page() {
  await connection();
  if (process.env.ASTERISM_LAB !== "1") notFound();
  return (
    <ol data-names style={{ width: 240 }}>
      {TYPEFACES.map(({ id, name }) => (
        <li key={id} style={{ height: 40, display: "flex", alignItems: "center", overflow: "hidden" }}>
          <span style={{ font: fontOf({ typeface: id, size: 22, weight: 400, italic: false }), whiteSpace: "nowrap", color: "black" }}>
            {name}
          </span>
        </li>
      ))}
    </ol>
  );
}
