import { headers } from "next/headers";
import { PictureAhead } from "@/cover/picture-ahead";
import { Stage } from "./stage";

export default async function Page() {
  // The script of the first paint needs this response's nonce (src/proxy.ts).
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <>
      <PictureAhead />
      <Stage nonce={nonce} />
    </>
  );
}
