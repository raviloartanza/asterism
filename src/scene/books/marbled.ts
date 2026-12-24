/**
 * Marbled (DESIGN.md, Book Models): boards in paper marbled in sky and white, the spine and
 * the corners in deep blue cloth, marbled endpapers, an oval bookplate, and pale stitches
 * down the fold.
 */
import {
  CatmullRomCurve3,
  CircleGeometry,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DESCRIPTIONS } from "@/book/models";
import { linen } from "../textures";
import { CLOSED_GUTTER, codex, DEPTH, stuffs, type Board, type Dress, type Fold, type Stuffs } from "./codex";
import { coverShadePicture, marblePicture, seeded } from "./kit";
import { REACH, TOP, type BookKit, type BookModel } from "./model";

/** How far the closed spine's cloth rounds out. */
const BULGE = 0.022;
/** How far the cloth of the spine laps onto each board, and how long the legs of a corner. */
const LAP = 0.125;
const CORNER = 0.2;
const ROUND = 0.016;

/** A flat piece through `points`, given as they lie from the spine toward the fore edge. */
function piece(points: [number, number][], side: 1 | -1, outer: boolean) {
  // Seen from outside it is turned about, so it is drawn mirrored first.
  const across = outer ? -side : side;
  const shape = new Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(across * x, y) : shape.moveTo(across * x, y)));
  const geometry = new ShapeGeometry(shape);
  return outer ? geometry.rotateY(Math.PI) : geometry;
}

/** The cloth on a board: the lap of the spine, and a corner at head and foot of the fore edge. */
function clothOf(reach: number, side: 1 | -1, outer: boolean) {
  const [edge, top] = [reach - 0.001, TOP - 0.001];
  const corner = (end: 1 | -1): [number, number][] => [
    [edge - CORNER, end * top],
    [edge - ROUND, end * top],
    [edge - ROUND * 0.3, end * (top - ROUND * 0.3)],
    [edge, end * (top - ROUND)],
    [edge, end * (top - CORNER)],
  ];
  const lap: [number, number][] = [
    [0.001, -top],
    [LAP, -top],
    [LAP, top],
    [0.001, top],
  ];
  return [lap, corner(1), corner(-1)].map((points) => piece(points, side, outer));
}

/** The shade where an edge of the cloth stands on the paper. */
function edgesOf(reach: number, side: 1 | -1) {
  const [edge, top, thin] = [reach - 0.001, TOP - 0.001, 0.0045];
  const along: [number, number][][] = [
    [
      [LAP, -top],
      [LAP + thin, -top],
      [LAP + thin, top],
      [LAP, top],
    ],
    ...([1, -1] as const).map((end): [number, number][] => [
      [edge - CORNER - thin, end * top],
      [edge - CORNER, end * top],
      [edge, end * (top - CORNER)],
      [edge, end * (top - CORNER - thin)],
    ]),
  ];
  return along.map((points) => piece(points, side, true));
}

function joined(pieces: BufferGeometry[]) {
  const made = mergeGeometries(pieces);
  pieces.forEach((each) => each.dispose());
  return made;
}

function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, tint, card, keep, fibres } = made;
  const { label } = DESCRIPTIONS.marbled;

  const paper = keep(marblePicture(colour));
  // Once over a board, from the spine to its fore edge and from foot to head.
  paper.repeat.set(1 / REACH, 1 / (2 * TOP));
  paper.offset.set(0, 0.5);
  // In hand the paper's grain shows; on the shelf the marbling is all there is to see.
  const sized = { map: paper, normals: kit.lit ? fibres : undefined, relief: 0.45, roughness: 0.55, tint: tint("cream") };
  const boards = card(sized);
  const face = card({
    ...sized,
    shade: {
      map: keep(
        coverShadePicture({
          x: (CLOSED_GUTTER + 0.5 + label.aside! - label.width / 2) / REACH,
          y: (TOP - label.raised - label.height / 2) / (2 * TOP),
          width: label.width / REACH,
          height: label.height / (2 * TOP),
          round: true,
        }),
      ),
      from: [0, -TOP],
      size: [REACH, 2 * TOP],
    },
  });

  const blue = colour("day-sky-deep");
  const rgb = blue.clone().convertLinearToSRGB();
  const paint: [number, number, number] = [rgb.r * 255, rgb.g * 255, rgb.b * 255];
  const weave = kit.lit ? linen(paint) : linen(paint, 512, 112);
  keep(weave.map).repeat.set(1.6, 1.6);
  keep(weave.normals).repeat.set(1.6, 1.6);
  const cloth = card({ map: weave.map, normals: weave.normals, relief: 0.75, roughness: 0.82, tint: tint("sky-deep") });
  // On the shelf it is a few pixels of one colour.
  cloth.userData.flat = blue;
  const shade = card({ colour: blue.clone().multiplyScalar(0.4), tint: tint("sky-deep") });
  const lip = card({ colour: blue.clone().multiplyScalar(1.35), tint: tint("sky-deep") });

  const endpaper = card({ map: paper, normals: fibres, relief: 0.45, roughness: 0.6, tint: tint("cream") });
  endpaper.userData.flat = colour("sky");
  const thread = card({ colour: colour("white").clone().multiplyScalar(1.02), roughness: 0.6, tint: tint("cream") });

  const bound = ({ side, reach, inside, add }: Board) => {
    if (inside) {
      // Over the edges, inside, where the endpaper stops short of them.
      add(joined(clothOf(reach, side, false)), cloth, DEPTH.endpaper - 0.0002);
      return;
    }
    const out = -0.0651;
    add(joined(clothOf(reach, side, true)), cloth, out - 0.0008);
    add(joined(edgesOf(reach, side)), shade, out - 0.0006);
    // The groove the board swings on, pressed into the cloth, and its lit lip.
    for (const [material, from, to] of [
      [shade, 0.066, 0.078],
      [lip, 0.078, 0.085],
    ] as const) {
      const points: [number, number][] = [
        [from, -TOP + 0.002],
        [to, -TOP + 0.002],
        [to, TOP - 0.002],
        [from, TOP - 0.002],
      ];
      add(piece(points, side, true), material, out - 0.0012);
    }
  };

  // Sewn through the fold in one length: five long stitches, and short ones at the ends.
  const sewn = ({ add }: Fold) => {
    const random = seeded(67);
    const hole = new CircleGeometry(0.0042, 12);
    for (const [y, long] of [
      [-0.6, 0.06],
      [-0.33, 0.13],
      [0, 0.13],
      [0.33, 0.13],
      [0.6, 0.06],
    ]) {
      const [lean, bow] = [(random() - 0.5) * 0.012, 0.0018 + random() * 0.0016];
      const points = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12;
        return new Vector3(
          (t - 0.5) * lean + Math.sin(Math.PI * t) * bow,
          y + (t - 0.5) * long,
          Math.min(1, Math.sin(Math.PI * t) * 4) * 0.0024 - 0.0016,
        );
      });
      add(new TubeGeometry(new CatmullRomCurve3(points), 24, 0.0022, 6), thread, 0, 0, 0, true);
      for (const end of [0, 12]) add(hole, made.hollow, points[end].x, points[end].y, -0.0009);
    }
  };

  return {
    bulge: BULGE,
    cut: { round: ROUND, bevel: 0.008, wander: 0.0012, wrap: true },
    boards,
    face,
    spine: cloth,
    grooves: [shade, lip],
    endpaper,
    heads: [thread, cloth],
    bind: bound,
    sew: sewn,
  };
}

export const Marbled: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.marbled, depth), dispose: made.dispose };
};
