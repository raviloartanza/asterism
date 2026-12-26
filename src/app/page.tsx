import { headers } from "next/headers";
import { SkyPlate } from "@/sky/plate";
import { Stage } from "./stage";

export default async function Page() {
  // The script of the first paint needs this response's nonce (src/proxy.ts).
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <Stage nonce={nonce} sky={<SkyPlate />} />;
}
