import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CoverLab } from "./lab";

/**
 * The page that the still picture of the closed book is rendered on (`npm run cover`): the 3D
 * book, unopened and untitled, alone. It exists only where the script asks for it, by
 * ASTERISM_LAB at run time; everywhere else there is no such page.
 */
export default async function Page() {
  // Asked at run time, never while building.
  await connection();
  if (process.env.ASTERISM_LAB !== "1") notFound();
  return <CoverLab />;
}
