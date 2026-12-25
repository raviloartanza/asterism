/**
 * Patchwork (DESIGN.md, Book Models): scraps of cloth in all the card colours, each with its
 * own small pattern, cut as squares a little askew, pieced so that no two neighbours match,
 * padded and quilted so that the light rolls over each, running stitch along the seams, and
 * a bound edge. Open, it shows a printed lining and a running stitch through the fold.
 */
import {
  CanvasTexture,
  CatmullRomCurve3,
  MirroredRepeatWrapping,
  RepeatWrapping,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from "three/webgpu";
import { DESCRIPTIONS } from "@/book/models";
import { paintQuilt, QUILT, SWELL } from "@/book/quilt";
import { normalsOf } from "../textures";
import { codex, stuffs, type Dress, type Fold, type Stuffs } from "./codex";
import { css, seeded } from "./kit";
import { BLOCK, COVER, HEIGHT, TOP, type BookKit, type BookModel } from "./model";

/** The share of the picture's width that the spine's cover takes, as `spineCover` lays it. */
const ROUND = 0.42;

/**
 * The light on the padding, from its height in the picture's pixels. The picture's rows run
 * down and the card's coordinates up, so the height is turned over first; where the picture
 * lies `mirrored` on the card, its slope across runs the other way too.
 */
export function paddingNormals(rise: Float32Array, width: number, height: number, mirrored: boolean) {
  const turned = new Float32Array(rise.length);
  for (let y = 0; y < height; y++) turned.set(rise.subarray(y * width, (y + 1) * width), (height - 1 - y) * width);
  const normals = normalsOf(turned, width, 0.5, height);
  if (mirrored) {
    const data = normals.image.data as Uint8Array;
    for (let at = 0; at < data.length; at += 4) data[at] = 255 - data[at];
  }
  return normals;
}

/** A part of the quilt as the graphics card takes it: its colours, and the light on its padding. */
function padded(kit: BookKit, part: "cover" | "spine", scale: number) {
  const [width, height] = QUILT[part].size.map((side) => side * scale);
  const canvas = new OffscreenCanvas(width, height);
  const rise = paintQuilt(canvas.getContext("2d")!, part, scale, (token) => css(kit.colour(`day-${token}`)));
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  // The height in pixels of swelling, so that the slope is the same at every size.
  const swell = SWELL * QUILT[part].unit * scale;
  for (let i = 0; i < rise.length; i++) rise[i] *= swell;
  // The front's coordinates run to -x, so its picture lies mirrored; the spine's do not.
  return { map, normals: paddingNormals(rise, width, height, part === "cover") };
}

/** The lining: a small print of sprigs on cream. It tiles without a seam. */
function liningPicture(kit: BookKit) {
  const size = 256;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d")!;
  context.fillStyle = css(kit.colour("day-cream"));
  context.fillRect(0, 0, size, size);
  const pitch = size / 4;
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      const [x, y] = [(column + (row % 2 ? 0.75 : 0.25)) * pitch, (row + 0.5) * pitch];
      context.fillStyle = css(kit.colour((row + column) % 2 ? "day-chili" : "day-sky-deep"));
      context.globalAlpha = 0.7;
      for (let petal = 0; petal < 5; petal++) {
        const at = (petal / 5) * Math.PI * 2 + row + column;
        context.beginPath();
        context.arc(x + Math.cos(at) * 6, y + Math.sin(at) * 6, 4.4, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = css(kit.colour("day-pandan"));
      context.beginPath();
      context.ellipse(x + 13, y + 9, 7, 3, 0.6, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, card, keep, fibres } = made;
  const { channel } = DESCRIPTIONS.patchwork;
  const reach = (channel ?? 9) / 1080 + 1 + BLOCK + COVER;
  // In the room a book is a few dozen pixels wide, and a smaller picture does.
  const fine = kit.lit ? 1 : 0.5;

  const front = padded(kit, "cover", fine);
  // The pictures lie on the boards by the boards' own coordinates, the front's running to -x.
  for (const picture of [keep(front.map), keep(front.normals)]) {
    picture.wrapS = MirroredRepeatWrapping;
    picture.repeat.set(1 / reach, 1 / (2 * TOP));
    picture.offset.set(0, 0.5);
  }
  const quilted = card({ map: front.map, normals: front.normals, relief: 1, roughness: 0.95 });
  // On the shelf only the edges of the boards are seen, which the binding covers.
  quilted.userData.flat = colour("day-plum");

  const back = padded(kit, "spine", fine);
  for (const picture of [keep(back.map), keep(back.normals)]) {
    picture.repeat.set(1 / ROUND, 1 / (2 * TOP));
    picture.offset.set(0, 0.5);
  }
  // The room lights it flatly: its padding is said a little louder.
  const spine = card({ map: back.map, normals: back.normals, relief: 1.4, roughness: 0.95 });

  const lining = keep(liningPicture(kit));
  lining.repeat.set(3.2, 3.2);
  const endpaper = card({ map: lining, normals: fibres, relief: 0.5 });
  endpaper.userData.flat = colour("day-cream-deep");
  const binding = card({ colour: colour("day-plum").clone(), roughness: 0.9 });
  const thread = card({ colour: colour("day-chili").clone(), roughness: 0.6 });

  // A running stitch through the fold: short, each a hand's own.
  const sewn = ({ add }: Fold) => {
    const hand = seeded(229);
    const stitch = new TubeGeometry(
      new CatmullRomCurve3([new Vector3(0, -0.026, -0.0012), new Vector3(0.0006, 0, 0.0028), new Vector3(0, 0.026, -0.0012)]),
      8,
      0.0022,
      5,
    );
    for (let y = -HEIGHT / 2 + 0.07; y < HEIGHT / 2 - 0.05; y += 0.098) {
      add(stitch, thread, (hand() - 0.5) * 0.002, y + (hand() - 0.5) * 0.008, 0, true).rotation.z = (hand() - 0.5) * 0.14;
    }
  };

  return {
    bulge: 0.014,
    cut: { round: 0.05, bevel: 0.016, wander: 0.003 },
    boards: quilted,
    face: quilted,
    rim: binding,
    spine,
    endpaper,
    sew: sewn,
  };
}

export const Patchwork: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.patchwork, depth), dispose: made.dispose };
};
