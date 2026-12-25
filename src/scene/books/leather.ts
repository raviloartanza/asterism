/**
 * Leather (DESIGN.md, Book Models): boards in supple aubergine leather, turned in over their
 * edges with a pressed line, worn pale where a hand holds it, two raised cords across the
 * back, and a strap that goes round the fore edge and is held on the cover.
 */
import {
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  MirroredRepeatWrapping,
  PlaneGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Color,
} from "three/webgpu";
import { DESCRIPTIONS } from "@/book/models";
import { hide } from "../textures";
import { around, CLOSED_GUTTER, codex, DEPTH, HALF, onSpine, stuffs, TURN_IN, type Board, type Dress, type Fold, type Shut, type Stuffs } from "./codex";
import { coverShadePicture, css, seeded, sheetPicture } from "./kit";
import { BACK, HEIGHT, REACH, TOP, type BookKit, type BookModel } from "./model";
import { band } from "./tie";

/** How far the closed back rounds out: the hide is supple and unstiffened. */
const BULGE = 0.031;
/** The strap: where it crosses, how wide and how thick, and how far onto the cover it comes. */
const STRAP = { y: -0.2, width: 0.11, thick: 0.014, tongue: 0.3 };
/** Where the keeper that holds it is sewn, from the fore edge. */
const KEEPER = 0.17;
/** Where the cords lie under the leather of the back. */
const CORDS = [-0.43, 0.45];

/** Dyed hide stands a shade lighter than the paint of the niche, or it would read as a hole. */
export const DYE = 1.6;

const bytes = (colour: Color): [number, number, number] => {
  const { r, g, b } = colour.clone().convertLinearToSRGB();
  return [r * 255, g * 255, b * 255];
};

/** The strap's own face: hide with a row of stitches just inside each edge. */
function strapPicture(leather: Color, thread: Color) {
  const [width, height] = [512, 64];
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d")!;
  const random = seeded(83);
  context.fillStyle = css(leather);
  context.fillRect(0, 0, width, height);
  for (let i = 0; i < 1400; i++) {
    context.fillStyle = random() < 0.5 ? "rgb(255 230 250 / 0.07)" : "rgb(15 0 20 / 0.2)";
    context.fillRect(random() * width, random() * height, 2 + random() * 3, 1.5 + random() * 2);
  }
  for (const y of [2, height - 2]) {
    context.fillStyle = "rgb(12 0 16 / 0.45)";
    context.fillRect(0, y - 3, width, 6);
  }
  context.lineCap = "round";
  context.lineWidth = 3.2;
  for (const y of [13, height - 13]) {
    for (let x = 4; x < width; x += 19) {
      for (const [dx, dy, paint] of [
        [1, 2, "rgb(12 0 16 / 0.6)"],
        [0, 0, css(thread)],
      ] as const) {
        context.strokeStyle = paint;
        context.beginPath();
        context.moveTo(x + dx, y + dy + 1.5);
        context.lineTo(x + 11 + dx, y + dy - 1.5);
        context.stroke();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, card, keep, fibres } = made;
  const { label } = DESCRIPTIONS.leather;
  const aubergine = colour("day-aubergine").clone().multiplyScalar(DYE);
  // Where a hand has worn it the dye is gone and the hide shows.
  const worn = aubergine.clone().lerp(colour("day-kraft"), 0.42);
  // By night a dye this deep would sink into the niche behind it, which the room lights.
  const lift = colour("night-hide").clone().multiplyScalar(2.2);

  const skin = hide(bytes(aubergine), bytes(worn), REACH, TOP);
  for (const map of [skin.map, skin.normals]) {
    keep(map);
    // Once over a board, from the spine to its fore edge and from foot to head; the other board
    // is its mirror.
    map.wrapS = MirroredRepeatWrapping;
    map.wrapT = MirroredRepeatWrapping;
    map.repeat.set(1 / REACH, 1 / (2 * TOP));
    map.offset.set(0, 0.5);
  }
  const leather = { map: skin.map, normals: skin.normals, relief: 0.5, roughness: 0.58, lift };
  const boards = card(leather);
  const face = card({
    ...leather,
    shade: {
      map: keep(
        coverShadePicture({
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
  const crease = card({ colour: aubergine.clone().multiplyScalar(0.4), lift: lift.clone().multiplyScalar(0.4) });
  const lip = card({ colour: aubergine.clone().lerp(worn, 0.55), lift });
  const endMap = keep(sheetPicture(colour, "day-kraft", 47));
  endMap.repeat.set(2.4, 2.4);
  const endpaper = card({ map: endMap, normals: fibres, relief: 0.55 });
  endpaper.userData.flat = colour("day-kraft");
  const thread = card({ colour: colour("day-cream-deep").clone(), roughness: 0.45 });
  const waxed = card({ colour: colour("day-kraft").clone().multiplyScalar(1.08), roughness: 0.4 });

  const strapMap = keep(strapPicture(aubergine.clone().multiplyScalar(1.18), colour("day-kraft")));
  strapMap.repeat.set(1.05, 1);
  strapMap.wrapS = MirroredRepeatWrapping;
  const strapped = card({ map: strapMap, roughness: 0.6, lift });
  // On the shelf only its turn round the fore edge is there, which is not seen.
  strapped.userData.flat = aubergine.clone();
  const keeper = card({ colour: aubergine.clone().lerp(worn, 0.45), normals: fibres, relief: 0.6, roughness: 0.55, lift });
  keeper.userData.flat = aubergine.clone();

  const cords = ({ spine, face: front, fine, add, keep: own }: Shut) => {
    const at = { x: 0, z: 0 };
    for (const y of CORDS) {
      const points = Array.from({ length: 13 }, (_, i) => {
        around(0.03 + (0.94 * i) / 12, front, BULGE, at);
        return new Vector3(at.x + 0.004, y, at.z);
      });
      add(spine, own(new TubeGeometry(new CatmullRomCurve3(points), fine ? 24 : 8, 0.0135, fine ? 8 : 4)), boards);
      // A line pressed beside each cord, above and below, and its crown rubbed pale.
      for (const off of [-0.034, 0.029]) add(spine, own(onSpine(front, BULGE, 0.03, 0.97, y + off, y + off + 0.006, 0.0011)), crease);
      add(spine, own(onSpine(front, BULGE, 0.08, 0.92, y + 0.002, y + 0.009, 0.0185)), lip);
    }
    for (const y of [-TOP + 0.05, TOP - 0.056]) add(spine, own(onSpine(front, BULGE, 0.03, 0.97, y, y + 0.005, 0.0011)), crease);
  };

  // The pressed line runs round on what is turned in, inside the boards.
  const turnedIn = ({ side, reach, inside, add }: Board) => {
    if (!inside) return;
    const at = TURN_IN / 2;
    const z = DEPTH.endpaper - 0.0001;
    for (const [material, shift] of [
      [crease, 0],
      [lip, 0.0034],
    ] as const) {
      for (const end of [-1, 1]) {
        add(new PlaneGeometry(reach - 0.02, 0.0028).translate((side * reach) / 2, end * (TOP - at - shift), 0), material, z);
      }
      add(new PlaneGeometry(0.0028, 2 * TOP - 0.02).translate(side * (reach - at - shift), 0, 0), material, z);
    }
  };

  const strap = ({ back, front, face: cover, fine, add, keep: own }: Shut) => {
    const strapping = band({
      from: REACH - 0.24,
      edge: REACH + 0.009,
      back: BACK - 0.009,
      front: cover + 0.009,
      tongue: STRAP.tongue,
      y: STRAP.y,
      width: STRAP.width,
      thick: STRAP.thick,
      point: 0.075,
      fine,
    });
    const piece = add(back, own(strapping.geometry), strapped);
    piece.frustumCulled = false;
    // The keeper, a slip of the same hide sewn over it by its two ends; the front board's own
    // coordinates run the other way.
    const x = -(REACH - KEEPER);
    const tall = STRAP.width + 0.048;
    add(front, own(new BoxGeometry(0.062, tall, 0.008)), keeper, x, STRAP.y, BACK - 0.024);
    for (const end of [-1, 1]) {
      add(front, own(new BoxGeometry(0.062, 0.022, 0.024)), keeper, x, STRAP.y + end * (tall / 2 - 0.011), BACK - 0.012);
      add(front, own(new BoxGeometry(0.044, 0.0055, 0.003)), waxed, x, STRAP.y + end * (tall / 2 - 0.011), BACK - 0.0292);
    }
    piece.userData.holds = true;
    return (undone: number) => {
      strapping.pose(undone);
      piece.visible = undone < 1;
    };
  };

  // Sewn through the fold with waxed thread: six long stitches, each a little askew.
  const sewn = ({ add }: Fold) => {
    const random = seeded(71);
    const hole = new CircleGeometry(0.0044, 12);
    const length = 0.13;
    const points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      return new Vector3(Math.sin(Math.PI * t) * 0.0022, (t - 0.5) * length, Math.min(1, Math.sin(Math.PI * t) * 4) * 0.0026 - 0.0016);
    });
    const stitch = new TubeGeometry(new CatmullRomCurve3(points), 24, 0.0023, 6);
    for (let k = 0; k < 6; k++) {
      const y = -HALF + 0.15 + (k * (HEIGHT - 0.3)) / 5 + (random() - 0.5) * 0.012;
      const lean = (random() - 0.5) * 0.07;
      const one = add(stitch, thread, 0, y, 0.0002, true);
      one.rotation.z = lean;
      one.scale.x = random() < 0.5 ? -1 : 1;
      for (const end of [-1, 1]) add(hole, made.hollow, -lean * end * (length / 2), y + end * (length / 2 + 0.002), DEPTH.gutter + 0.0003);
    }
  };

  return {
    bulge: BULGE,
    // Supple: soft edges, and corners well rounded by use.
    cut: { round: 0.034, bevel: 0.015, wander: 0.0022, wrap: "round" },
    boards,
    face,
    spine: boards,
    grooves: [crease, lip],
    turned: crease,
    endpaper,
    heads: [waxed, boards],
    dress: cords,
    fasten: strap,
    bind: turnedIn,
    sew: sewn,
  };
}

export const Leather: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.leather, depth), dispose: made.dispose };
};
