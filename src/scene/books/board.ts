/**
 * Board (DESIGN.md, Book Models): plain black board, blunt and heavy, its sides left as the
 * knife cut them, held together by two bands of woven cloth tape round the spine, a strip of
 * masking tape for its label, and its sheets sewn through onto the same tapes.
 */
import { CatmullRomCurve3, Color, Shape, ShapeGeometry, TubeGeometry, Vector3, type BufferGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DESCRIPTIONS } from "@/book/models";
import { linen } from "../textures";
import { around, codex, DEPTH, onSpine, stuffs, type Board as Cover, type Dress, type Fold, type Shut, type Stuffs } from "./codex";
import { boardPicture, rawPicture, seeded } from "./kit";
import { BACK, BOARD, REACH, TOP, type BookKit, type BookModel } from "./model";

/** Its back is all but square. */
const BULGE = 0.004;
/** The two bands: where their middles stand, half their width, how far they lap onto a board. */
const BANDS = [-0.43, 0.43];
const HALF_BAND = 0.082;
const LAP = 0.17;

/** A band's end on a board, from the spine to where it frays; toward -x on the front. */
function end(y: number, side: 1 | -1, outer: boolean, seed: number) {
  const random = seeded(seed);
  // Seen from outside it is turned about, so it is drawn mirrored first.
  const across = outer ? -side : side;
  const shape = new Shape();
  shape.moveTo(across * -0.004, y - HALF_BAND);
  // Its threads come loose at the end, none as long as the next.
  for (let i = 0; i <= 10; i++) {
    shape.lineTo(across * (LAP - random() * 0.022 - (i % 2) * 0.008), y - HALF_BAND + (2 * HALF_BAND * i) / 10);
  }
  shape.lineTo(across * -0.004, y + HALF_BAND);
  const geometry = new ShapeGeometry(shape);
  return outer ? geometry.rotateY(Math.PI) : geometry;
}

function joined(pieces: BufferGeometry[]) {
  const made = mergeGeometries(pieces);
  pieces.forEach((each) => each.dispose());
  return made;
}

function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, tint, card, keep, fibres } = made;

  // Black, lifted a hair so that its grain and its corners can still be seen.
  const black = (lift: number) => colour("black").clone().lerp(colour("white"), lift);
  const grain = keep(boardPicture(colour));
  grain.repeat.set(1 / REACH, 1 / (2 * TOP));
  grain.offset.set(0, 0.5);
  // By night the moon lies on the black, so that it stands out from the niche behind it
  // (DESIGN.md, Book Models).
  const lift = colour("night-slate");
  const slab = card({ map: grain, normals: kit.lit ? fibres : undefined, relief: 1.1, roughness: 0.82, tint: tint("cream"), lift });
  // Spine out, the boards' faces are not seen: the shelf spends its picture on the tape.
  slab.userData.flat = black(0.03);
  const back = card({ colour: black(0.05), normals: fibres, relief: 0.8, roughness: 0.9, tint: tint("cream"), lift });
  back.userData.flat = black(0.05);

  const layers = keep(rawPicture(colour));
  // Once through the board's thickness, and round its edges as often as it takes.
  layers.repeat.set(3, 1 / BOARD);
  // The night takes nothing from the raw edges: the moon finds them, and they draw the black
  // book's outline against the niche behind it (DESIGN.md, Book Models).
  const raw = card({ map: layers, roughness: 1 });
  raw.userData.flat = colour("black").clone().lerp(colour("day-kraft"), 0.8);

  const pale = colour("day-cream-deep");
  const rgb = pale.clone().convertLinearToSRGB();
  const paint: [number, number, number] = [rgb.r * 255, rgb.g * 255, rgb.b * 255];
  const weave = kit.lit ? linen(paint, 512, 72) : linen(paint, 256, 36);
  keep(weave.map).repeat.set(2.2, 2.2);
  keep(weave.normals).repeat.set(2.2, 2.2);
  // The two pale bands are how this book is told from the others: the night takes less of them.
  const taped = tint("cream-deep").lerp(new Color(1, 1, 1), 0.35);
  const tape = card({ map: weave.map, normals: weave.normals, relief: 1.3, roughness: 0.9, tint: taped });
  // Unbleached linen thread: a little darker than the tape it goes over.
  const thread = card({ colour: colour("day-cream-deep").clone().multiplyScalar(0.62), roughness: 0.6, tint: tint("cream-deep") });

  const banded = ({ spine, face, fine, add, keep: own }: Shut) => {
    for (const y of BANDS) {
      const round = onSpine(face, BULGE, 0, 1, y - HALF_BAND, y + HALF_BAND, 0.0016);
      // Its weave at the pace of the weave on the boards.
      const uv = round.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (face - BACK), uv.getY(i) * 2 * HALF_BAND);
      add(spine, own(round), tape);
    }
    // Where the thread came through the sheets and round each tape.
    const at = { x: 0, z: 0 };
    const hand = seeded(73);
    for (const y of BANDS) {
      for (const s of [0.22, 0.5, 0.78]) {
        const lean = (hand() - 0.5) * 0.018;
        const points = Array.from({ length: 9 }, (_, i) => {
          const t = i / 8;
          around(s + lean * (t - 0.5), face, BULGE, at);
          return new Vector3(at.x - 0.0024 - 0.0016 * Math.sin(Math.PI * t), y + (t - 0.5) * (2 * HALF_BAND + 0.03), at.z);
        });
        add(spine, own(new TubeGeometry(new CatmullRomCurve3(points), fine ? 24 : 4, 0.0031, fine ? 7 : 3)), thread);
      }
    }
  };

  const ends = ({ side, inside, add }: Cover) => {
    add(
      joined(BANDS.map((y, i) => end(y, side, !inside, 71 + i + (side > 0 ? 2 : 0)))),
      tape,
      inside ? DEPTH.endpaper - 0.0002 : BACK - 0.0012,
    );
    // Threads pulled loose from the ends, seen in the hand.
    if (inside || !kit.lit) return;
    const random = seeded(side > 0 ? 83 : 89);
    const loose = BANDS.flatMap((y) =>
      Array.from({ length: 7 }, (_, i) => {
        const from = y - HALF_BAND + 0.012 + i * ((2 * HALF_BAND - 0.024) / 6);
        const long = 0.008 + random() * 0.026;
        const points = [
          new Vector3(side * (LAP - 0.028), from, 0),
          new Vector3(side * (LAP - 0.012 + long * 0.5), from + (random() - 0.5) * 0.012, -0.0004),
          new Vector3(side * (LAP - 0.012 + long), from + (random() - 0.5) * 0.03, 0.0006),
        ];
        return new TubeGeometry(new CatmullRomCurve3(points), 6, 0.0011, 4);
      }),
    );
    add(joined(loose), tape, BACK - 0.0016);
  };

  // Sewn onto the tapes: they cross the fold, and the thread goes over each of them.
  const sewn = ({ gutter, add }: Fold) => {
    const random = seeded(79);
    const reach = gutter + 0.012;
    for (const y of BANDS) {
      const bridge = new Shape();
      bridge.moveTo(-reach, y - HALF_BAND);
      bridge.lineTo(reach, y - HALF_BAND);
      bridge.lineTo(reach, y + HALF_BAND);
      bridge.lineTo(-reach, y + HALF_BAND);
      add(new ShapeGeometry(bridge), tape, 0, 0, -0.0013);
    }
    const stitch = (from: Vector3, to: Vector3, high: number) => {
      const mid = from.clone().lerp(to, 0.5);
      mid.x += (random() - 0.5) * 0.004;
      mid.z += high;
      add(new TubeGeometry(new CatmullRomCurve3([from, mid, to]), 16, 0.0025, 6), thread, 0, 0, 0, true);
    };
    const z = -0.0012;
    // Down the fold between the tapes, and twice aslant across each.
    for (const [from, to] of [
      [-0.64, BANDS[0] - HALF_BAND],
      [BANDS[0] + HALF_BAND, BANDS[1] - HALF_BAND],
      [BANDS[1] + HALF_BAND, 0.64],
    ]) {
      stitch(new Vector3(0, from, z), new Vector3(0, to, z), 0.0022);
    }
    for (const y of BANDS) {
      stitch(new Vector3(-0.001, y - HALF_BAND, z), new Vector3(0.001, y + HALF_BAND, z), 0.0034);
      for (const lean of [-1, 1]) {
        stitch(new Vector3(-reach * 0.8, y - lean * 0.03, z), new Vector3(reach * 0.8, y + lean * 0.03, z), 0.0045);
      }
    }
    for (const at of [-1, 1]) stitch(new Vector3(0, at * 0.64, z), new Vector3(0.002, at * (TOP - 0.012), -0.004), 0.002);
  };

  const endMap = card({ colour: black(0.09), normals: fibres, relief: 0.6, tint: tint("cream") });
  endMap.userData.flat = black(0.09);
  return {
    bulge: BULGE,
    cut: { round: 0.006, bevel: 0.0022, wander: 0.0014 },
    boards: slab,
    face: slab,
    rim: raw,
    spine: back,
    grooves: [card({ colour: colour("black").clone(), tint: tint("cream") }), back],
    endpaper: endMap,
    dress: banded,
    bind: ends,
    sew: sewn,
  };
}

export const Board: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.board, depth), dispose: made.dispose };
};
