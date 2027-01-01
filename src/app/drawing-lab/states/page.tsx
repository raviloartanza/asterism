import { notFound } from "next/navigation";
import { connection } from "next/server";
import { States } from "./states";

/**
 * Waiting, and what the visitor is told, each in every state, so that they can be looked at
 * without having to bring them about. Like the page beside it, it exists only where it is
 * asked for.
 */
export default async function Page() {
  await connection();
  if (process.env.ASTERISM_LAB !== "1") notFound();
  return <States />;
}
