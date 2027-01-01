import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Mounts } from "./mounts";

/**
 * Where the five mounts are looked at (DESIGN.md, Photos and Mounts): on every paper in every
 * colour, drawn by drawPage. It exists only where asked for, by ASTERISM_LAB at run time.
 */
export default async function Page() {
  // Asked at run time, never while building.
  await connection();
  if (process.env.ASTERISM_LAB !== "1") notFound();
  return <Mounts />;
}
