import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Scraps } from "./scraps";

/** What `npm run scraps` takes a picture of. Like the pages beside it, only where asked for. */
export default async function Page() {
  await connection();
  if (process.env.ASTERISM_LAB !== "1") notFound();
  return <Scraps />;
}
