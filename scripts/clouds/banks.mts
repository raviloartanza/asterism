// The far clouds' picture (DESIGN.md, Effects: Far clouds and haze): six banks, unrolled as a
// ring's picture is, the angle round the pole along it and the logarithm of the distance down
// it, so that up is toward the eye, and closing on itself both ways. A bank is a heap of round
// puffs on a level foot with soft edges and nothing drawn in it: it stands too far off for
// detail. Its three numbers to a pixel are how thick the cloud is, the moment of its own at
// which its bank swells and thins, and how near its head it is.
import { chance, clamp, noise, smooth, wrap } from "./noise.mts";
import type { Sheet } from "./sheet.mts";

const COLUMNS = 3;
const ROWS = 2;
/** The puffs along a bank's foot, and those heaped on them: at least so many of each. */
const ALONG = 5;
const ABOVE = 2;

type Puff = { x: number; y: number; r: number };
type Bank = { puffs: Puff[]; foot: number; tall: number };

export function banks(width: number, height: number, seed: number): Sheet {
  const next = chance(seed);
  const all: Bank[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const cx = ((column + 0.5 * row + (next() - 0.5) * 0.2) / COLUMNS) * width;
      const foot = ((row + 0.68 + (next() - 0.5) * 0.14) / ROWS) * height;
      // Its breadth, of the way round; its height follows.
      const broad = (0.19 + 0.035 * next()) * width;
      const tall = broad * (0.38 + 0.1 * next());
      const puffs: Puff[] = [];
      // No two banks of one make: each has its own number of puffs, and leans its own way.
      const along = ALONG + Math.floor(next() * 3);
      const lean = (next() - 0.5) * 0.5;
      for (let k = 0; k < along; k++) {
        const t = k / (along - 1) - 0.5;
        const r = tall * (0.31 + 0.12 * Math.cos(Math.PI * (t - lean * 0.4))) * (0.82 + 0.36 * next());
        const x = cx + t * broad * 0.7 + (next() - 0.5) * broad * 0.05;
        puffs.push({ x, y: foot - r * (0.72 + 0.2 * next()), r });
      }
      const above = ABOVE + Math.floor(next() * 3);
      for (let k = 0; k < above; k++) {
        const t = lean * 0.5 + (k / Math.max(1, above - 1) - 0.5) * 0.5 + (next() - 0.5) * 0.14;
        const r = tall * (0.2 + 0.22 * next());
        puffs.push({ x: cx + t * broad, y: foot - tall * (0.45 + 0.24 * next()), r });
      }
      all.push({ puffs, foot, tall });
    }
  }

  const soft = height * 0.045;
  /** The puffs are joined far closer than the edge is soft, so that their round heads show. */
  const join = soft * 0.75;
  const data = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // How far into the nearest bank it lies, its puffs joined smoothly; the nearer way
      // round either side.
      let into = -Infinity;
      let nearest = 0;
      let head = 0;
      // Its outline is drawn about a little, broadly, so that no puff shows as a circle.
      const aside = noise((x / width) * 14, (y / height) * 6, seed + 3, 14, 6) * soft * 0.7;
      const down = noise((x / width) * 14, (y / height) * 6, seed + 5, 14, 6) * soft * 0.5;
      for (let b = 0; b < all.length; b++) {
        const { puffs, foot, tall } = all[b];
        let joined = 0;
        const dy = wrap(y - foot + height / 2, height) - height / 2 + down;
        for (const puff of puffs) {
          const dx = wrap(x - puff.x + width / 2, width) - width / 2 + aside;
          const sd = puff.r - Math.hypot(dx, dy - (puff.y - foot));
          joined += Math.exp(clamp(sd / join, -30, 30));
        }
        // Its foot is level and fades out wider than its head: nothing hangs far below it.
        const deep = Math.min(join * Math.log(joined), (soft * 1.1 - dy) * 0.7);
        if (deep > into) {
          into = deep;
          nearest = b;
          head = clamp(-dy / tall);
        }
      }
      // Thicker here and thinner there, far wider than any lump: no detail.
      const uneven = 1 + 0.12 * noise((x / width) * 8, (y / height) * 3, seed, 8, 3);
      const at = (y * width + x) * 3;
      data[at] = Math.round(clamp(smooth(-soft, soft, into) * uneven) * 255);
      data[at + 1] = Math.round(((nearest + 0.5) / all.length) * 255);
      data[at + 2] = Math.round(smooth(0, 1, head) * 255);
    }
  }
  return { width, height, data };
}
