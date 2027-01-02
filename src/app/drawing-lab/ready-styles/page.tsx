import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Pieces } from "./pieces";

/** What `npm run ready-styles` takes a picture of. Like the pages beside it, only where asked for. */
export default async function Page() {
  await connection();
  if (process.env.ASTERISM_LAB !== "1") notFound();
  return <Pieces />;
}
