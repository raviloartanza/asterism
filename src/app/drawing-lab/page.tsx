import { notFound } from "next/navigation";
import { TYPEFACES } from "@/book/typefaces";
import { Lab } from "./lab";

/**
 * The page the drawing test looks at: one page as the flat page shows it, beside the same
 * page as drawPage draws it, at 1080 px (PRD NFR-05). It exists only where the test asks for
 * it, by FOLDLORE_LAB at run time; everywhere else there is no such page.
 */
export default async function Page({ searchParams }: PageProps<"/drawing-lab">) {
  if (process.env.FOLDLORE_LAB !== "1") notFound();
  const { face } = await searchParams;
  const typeface = TYPEFACES.find(({ id }) => id === face)?.id ?? "caveat";
  return <Lab typeface={typeface} />;
}
