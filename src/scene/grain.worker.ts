/** Makes the leather's tiles beside the page, so that nothing the visitor does waits for them. */
import { grainTile, mottleTile } from "./grain";

export type Tiles = { grain: Uint8Array<ArrayBuffer>; mottle: Uint8Array<ArrayBuffer>; size: number; mottleSize: number };

const MOTTLE = 256;
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<number>) => void) | null;
  postMessage(message: Tiles, transfer: Transferable[]): void;
};

scope.onmessage = ({ data: size }) => {
  const tiles = { grain: grainTile(size), mottle: mottleTile(MOTTLE), size, mottleSize: MOTTLE } as Tiles;
  scope.postMessage(tiles, [tiles.grain.buffer, tiles.mottle.buffer]);
};
