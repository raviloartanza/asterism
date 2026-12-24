/**
 * Linen (DESIGN.md, Book Models): boards in chili linen with their cloth turned in, kraft
 * endpaper, a thick block of leaves, two sewn cotton patches as its labels, and a spine sewn
 * with pale thread. Closed it is a heavy album; open it lies flat, its two pages up.
 */
import { CatmullRomCurve3, CircleGeometry, Color, TubeGeometry, Vector3 } from "three/webgpu";
import { DESCRIPTIONS } from "@/book/models";
import { linen } from "../textures";
import { around, CLOSED_GUTTER, codex, DEPTH, HALF, stuffs, type Dress, type Fold, type Shut, type Stuffs } from "./codex";
import { coverShadePicture, seeded, sheetPicture } from "./kit";
import { HEIGHT, REACH, TOP, type BookKit, type BookModel } from "./model";

/** How far the closed spine's cloth rounds out. */
const BULGE = 0.022;

/** Linen's cloth, endpaper, and thread, made once for a renderer. */
function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, tint, card, keep, fibres } = made;
  const red = colour("day-chili").clone().convertLinearToSRGB();
  const paint: [number, number, number] = [red.r * 255, red.g * 255, red.b * 255];
  const { label } = DESCRIPTIONS.linen;
  // In the room a book is a few dozen pixels wide, and a smaller tile does.
  const weave = kit.lit ? linen(paint) : linen(paint, 512, 112);
  // A tile is most of the cover's width, so that it is not seen to come round.
  keep(weave.map).repeat.set(1.4, 1.4);
  keep(weave.normals).repeat.set(1.4, 1.4);
  const cloth = { map: weave.map, normals: weave.normals, relief: 0.8, roughness: 0.84, tint: tint("chili") };
  const linenCard = card(cloth);
  const coverCard = card({
    ...cloth,
    shade: {
      map: keep(
        coverShadePicture({
          // Where the label is sewn, as shares of the cover from its spine and from its head.
          x: (CLOSED_GUTTER + 0.5 - label.width / 2) / REACH,
          y: (TOP - label.raised - label.height / 2) / (2 * TOP),
          width: label.width / REACH,
          height: label.height / (2 * TOP),
        }),
      ),
      from: [0, -TOP],
      size: [REACH, 2 * TOP],
    },
  });
  // Where the cloth is creased it shows its own shade.
  const crease = card({ colour: colour("day-chili").clone().multiplyScalar(0.42), tint: tint("chili") });
  const endMap = keep(sheetPicture(colour, "day-kraft", 31));
  endMap.repeat.set(2.4, 2.4);
  const endpaper = card({ map: endMap, normals: fibres, relief: 0.55, tint: tint("kraft") });
  // On the shelf only a sliver of it shows between the boards, and its colour is enough.
  endpaper.userData.flat = colour("day-kraft");
  const thread = card({ colour: colour("white").clone().multiplyScalar(1.02), roughness: 0.6, tint: tint("cream") });
  const threadShade = card({ colour: colour("day-kraft").clone().multiplyScalar(0.55), roughness: 0.8, tint: tint("kraft") });

  // Sewn through the spine: long stitches across the closed back, each pulled askew.
  const stitched = ({ spine, face, fine, add, keep: own }: Shut) => {
    const hand = seeded(97);
    const knot = own(new CircleGeometry(0.0072, fine ? 10 : 6).rotateY(-Math.PI / 2));
    const at = { x: 0, z: 0 };
    for (const y of [-0.56, -0.4, -0.24, 0.54, 0.62]) {
      const lean = (hand() - 0.5) * 0.02;
      const points = Array.from({ length: 17 }, (_, i) => {
        const t = i / 16;
        around(0.13 + 0.74 * t, face, BULGE, at);
        // It goes down into the cloth at each end, and lies half sunk in it between.
        return new Vector3(at.x - 0.0016 * Math.min(1, Math.sin(Math.PI * t) * 3), y + lean * (t - 0.5), at.z);
      });
      add(spine, own(new TubeGeometry(new CatmullRomCurve3(points), fine ? 32 : 10, 0.0038, fine ? 6 : 4)), thread);
      for (const end of [0, 16]) add(spine, knot, made.hollow, points[end].x - 0.0006, points[end].y, points[end].z);
    }
  };

  // Sewn through the fold: two plies twisted into one thread, each stitch bowed and askew
  // as a hand leaves it, going down into its holes.
  const sewn = ({ add }: Fold) => {
    const random = seeded(61);
    const hole = new CircleGeometry(0.0042, 12);
    const length = 0.088;
    const plies = [0, Math.PI].map((phase) => {
      const points = Array.from({ length: 49 }, (_, k) => {
        const t = k / 48;
        const turn = phase + t * Math.PI * 2 * 7;
        const ends = Math.min(1, Math.sin(Math.PI * t) * 4);
        return new Vector3(
          Math.cos(turn) * 0.0012 + Math.sin(Math.PI * t) * 0.0022,
          (t - 0.5) * length,
          Math.sin(turn) * 0.0012 + ends * 0.0022 - 0.0016,
        );
      });
      return new TubeGeometry(new CatmullRomCurve3(points), 96, 0.00135, 6);
    });
    for (let k = 0; k < 7; k++) {
      const y = -HALF + 0.11 + (k * (HEIGHT - 0.22)) / 6 + (random() - 0.5) * 0.012;
      const lean = (random() - 0.5) * 0.06;
      const bow = random() < 0.5 ? -1 : 1;
      for (const ply of plies) {
        const stitch = add(ply, thread, 0, y, 0.0002, true);
        stitch.rotation.z = lean;
        stitch.scale.x = bow;
      }
      for (const end of [-1, 1]) {
        add(hole, made.hollow, -lean * end * (length / 2), y + end * (length / 2 + 0.002), DEPTH.gutter + 0.0003);
      }
    }
  };

  return {
    bulge: BULGE,
    cut: { round: 0.018, bevel: 0.009, wander: 0.0016 },
    boards: linenCard,
    face: coverCard,
    spine: linenCard,
    grooves: [crease, threadShade],
    turned: crease,
    endpaper,
    heads: [thread, linenCard],
    dress: stitched,
    sew: sewn,
  };
}

export const Linen: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.linen, depth), dispose: made.dispose };
};
