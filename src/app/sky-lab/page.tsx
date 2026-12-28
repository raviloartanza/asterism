import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SkyLab } from "./lab";

/**
 * The page that the still picture of the clouds is made on (`npm run clouds`): the day's sky
 * alone, without its ground. It exists only where the script asks for it, by ASTERISM_LAB at
 * run time; everywhere else there is no such page.
 */
export default async function Page() {
  // Asked at run time, never while building.
  await connection();
  if (process.env.ASTERISM_LAB !== "1") notFound();
  return <SkyLab />;
}
