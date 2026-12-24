/**
 * Kraft (DESIGN.md, Book Models): two sheets of brown kraft card folded softly at the hinge,
 * an upright paper slip for its label, cream endpaper, and a Japanese stab binding, the
 * waxed thread passing through the whole book near the spine, round the spine at each hole
 * and over its head and foot.
 */
import { CatmullRomCurve3, CircleGeometry, SphereGeometry, TubeGeometry, Vector3, type Material } from "three/webgpu";
import { DESCRIPTIONS } from "@/book/models";
import { around, CLOSED_GUTTER, codex, stuffs, type Dress, type Fold, type Shut, type Stuffs } from "./codex";
import { foldShadePicture, kraftPicture, plied, seeded, sheetPicture } from "./kit";
import { BACK, BLOCK, HEIGHT, REACH, TOP, type BookKit, type BookModel } from "./model";

/** Its back is card folded, hardly round at all. */
const BULGE = 0.007;
/** Where the holes stand: in from the spine, and up and down the book. */
const HOLE = 0.096;
const HOLES = [-0.66, -0.41, 0.41, 0.66];
const THREAD = 0.0046;
/** The length of one turn of its two plies. */
const TWIST = 0.034;

function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, tint, card, keep, fibres } = made;
  const { label } = DESCRIPTIONS.kraft;
  const pulp = keep(kraftPicture(colour, 41));
  pulp.repeat.set(1.7, 1.7);
  const boards = { map: pulp, normals: fibres, relief: 0.9, roughness: 0.96, tint: tint("kraft") };
  const kraftCard = card(boards);
  const faceCard = card({
    ...boards,
    shade: {
      map: keep(
        foldShadePicture({
          x: (CLOSED_GUTTER + 0.5 + label.aside! - label.width / 2) / REACH,
          y: (TOP - label.raised - label.height / 2) / (2 * TOP),
          width: label.width / REACH,
          height: label.height / (2 * TOP),
        }),
      ),
      from: [0, -TOP],
      size: [REACH, 2 * TOP],
    },
  });
  const crease = card({ colour: colour("day-kraft").clone().multiplyScalar(0.6), tint: tint("kraft") });
  const lip = card({ colour: colour("day-kraft").clone().multiplyScalar(1.25), tint: tint("kraft") });
  const endMap = keep(sheetPicture(colour, "day-cream", 43));
  endMap.repeat.set(2.4, 2.4);
  const endpaper = card({ map: endMap, normals: fibres, relief: 0.6, tint: tint("cream") });
  endpaper.userData.flat = colour("day-cream");
  // Waxed, so that it keeps a little light along its top.
  // Waxed brown-black: light enough to show that it is round.
  // Red waxed thread, the red of the label's frame: it shows against the kraft by day, and still
  // does by night.
  const thread = card({ colour: colour("day-chili-deep").clone(), roughness: 0.42, tint: tint("chili-deep") });
  // Where the thread lies on the card, it keeps a little light from it.
  const lain = card({ colour: colour("day-kraft").clone().multiplyScalar(0.62), tint: tint("kraft") });

  /**
   * A run of thread through `points`, with as many cuts as the eye at this distance wants.
   * In hand it is two plies twisted; on the shelf one stroke is all that shows.
   */
  const run = (points: Vector3[], fine: boolean, cuts: number, thick = THREAD) => {
    const path = new CatmullRomCurve3(points, false, "centripetal");
    if (!fine) return [new TubeGeometry(path, cuts, thick, 3)];
    return plied(path, thick * 0.46, 1 / TWIST).map((way) => {
      const ply = new CatmullRomCurve3(way, false, "centripetal");
      return new TubeGeometry(ply, way.length - 1, thick * 0.66, 5);
    });
  };

  const bound = ({ front, spine, face, fine, add, keep: own }: Shut) => {
    const lace = (into: typeof front, material: Material, points: Vector3[], cuts: number) => {
      for (const each of run(points, fine, cuts)) add(into, own(each), material);
    };
    const hand = seeded(211);
    const stray = () => (hand() - 0.5) * 0.004;
    // Down the cover from hole to hole, drawn tight but never quite straight.
    const z = BACK - 0.0042;
    const along = HOLES.flatMap((y, i) => (i ? [new Vector3(-HOLE + stray(), (y + HOLES[i - 1]) / 2, z), new Vector3(-HOLE, y, z)] : [new Vector3(-HOLE, y, z)]));
    lace(front, thread, along, 12);
    /** The shade of a run across the cover: the same way, a hair below it, toward the fore edge. */
    const shade = (points: Vector3[], cuts: number) =>
      lace(front, lain, points.map((point) => new Vector3(point.x - THREAD * 0.9, point.y - THREAD * 0.8, BACK - 0.0012)), cuts);
    shade(along, 12);
    const at = { x: 0, z: 0 };
    for (const y of HOLES) {
      // From the hole across to the spine's edge, round the spine to the back.
      const across = [new Vector3(-HOLE, y, z), new Vector3(-HOLE / 2, y + stray(), z - 0.001), new Vector3(0.006, y, z + 0.002)];
      lace(front, thread, across, 4);
      shade(across, 4);
      const round = Array.from({ length: 9 }, (_, i) => {
        around(i / 8, face, BULGE + THREAD * 0.8, at);
        return new Vector3(at.x, y + stray() / 2, at.z);
      });
      lace(spine, thread, round, 8);
    }
    for (const end of [-1, 1]) {
      const y = HOLES[end < 0 ? 0 : HOLES.length - 1];
      // Over the head and the foot: across the cover, over the edge, and down the back.
      lace(front, thread, [new Vector3(-HOLE, y, z), new Vector3(-HOLE - 0.002, end * (TOP + 0.003), z + 0.004)], 2);
      lace(spine, thread, [new Vector3(HOLE, end * (TOP + 0.004), face + 0.001), new Vector3(HOLE + 0.002, end * (TOP + 0.005), (face + BACK) / 2), new Vector3(HOLE, end * (TOP + 0.004), BACK - 0.001)], 4);
    }
    // The holes it goes down into, and the knot it ends in.
    const hole = own(new CircleGeometry(0.008, fine ? 12 : 6).rotateY(Math.PI));
    for (const y of HOLES) add(front, hole, made.hollow, -HOLE, y, BACK - 0.0009);
    add(front, own(new SphereGeometry(0.009, fine ? 10 : 5, fine ? 8 : 4)), thread, -HOLE - 0.004, HOLES[1] + 0.012, z - 0.001);
  };

  // Open, the thread runs down the fold, and crosses it at each hole.
  const stabbed = ({ gutter, add }: Fold) => {
    const hand = seeded(223);
    const laid = (points: Vector3[], cuts: number) => {
      for (const each of run(points, true, cuts, 0.0029)) add(each, thread, 0, 0, 0, true);
    };
    const z = 0.0006;
    const along = Array.from({ length: 13 }, (_, i) => new Vector3((hand() - 0.5) * 0.004, -0.66 + (i * 1.32) / 12, z));
    laid(along, 24);
    const reach = gutter + 0.006;
    for (const y of HOLES) {
      laid([new Vector3(-reach, y + 0.004, z - 0.001), new Vector3(0, y - 0.002, z + 0.002), new Vector3(reach, y + 0.001, z - 0.001)], 6);
      add(new CircleGeometry(0.0055, 12), made.hollow, 0, y, z - 0.0012);
    }
    for (const end of [-1, 1]) {
      laid([new Vector3(0, end * 0.66, z), new Vector3(0.002, end * (HEIGHT / 2 + BLOCK + 0.006), -0.004)], 4);
    }
  };

  return {
    bulge: BULGE,
    cut: { round: 0.022, bevel: 0.018, wander: 0.0024 },
    boards: kraftCard,
    face: faceCard,
    spine: kraftCard,
    grooves: [crease, lip],
    endpaper,
    dress: bound,
    sew: stabbed,
  };
}

export const Kraft: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.kraft, depth), dispose: made.dispose };
};
