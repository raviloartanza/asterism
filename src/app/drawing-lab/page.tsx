import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Lab } from "./lab";

/**
 * The page the drawing test looks at: one page as the flat page shows it, beside the same
 * page as drawPage draws it, at 1080 px (PRD NFR-05). It exists only where the test asks for
 * it, by FOLDLORE_LAB at run time; everywhere else there is no such page.
 */
export default async function Page() {
  // Asked at run time, never while building.
  await connection();
  if (process.env.FOLDLORE_LAB !== "1") notFound();
  return <Lab />;
}
