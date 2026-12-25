/**
 * Flannel (DESIGN.md, Book Models): padded boards in soft pandan flannel woven in a quiet
 * herringbone, blanket stitch round their edges in wool, and a cloth loop over a button.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ClampToEdgeWrapping,
  CylinderGeometry,
  MirroredRepeatWrapping,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Color,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DESCRIPTIONS } from "@/book/models";
import { flannel } from "../textures";
import { around, CLOSED_GUTTER, codex, DEPTH, HALF, stuffs, type Board, type Dress, type Fold, type Shut, type Stuffs } from "./codex";
import { coverShadePicture, seeded, sheetPicture } from "./kit";
import { BACK, HEIGHT, REACH, TOP, type BookKit, type BookModel } from "./model";
import { band } from "./tie";

const BULGE = 0.034;
/** How round its padded corners are. */
const ROUND = 0.075;
/** How far in from the edge a leg of the blanket stitch goes, and how thick the wool is. */
const LEG = 0.045;
const WOOL = 0.0042;
/** The button, the loop that goes over it, and where they are. */
const BUTTON = { y: -0.23, fromEdge: 0.195, radius: 0.07, tall: 0.026 };
const LOOP = { ring: 0.083, width: 0.042, thick: 0.015 };

const bytes = (colour: Color): [number, number, number] => {
  const { r, g, b } = colour.clone().convertLinearToSRGB();
  return [r * 255, g * 255, b * 255];
};

/** A stitch's place on a board's edge, and the way into the board from it. */
type Place = { x: number; y: number; inX: number; inY: number };

/**
 * The places of the stitches round a board: from the hinge along the head, down the fore edge,
 * and back along the foot, round the corners as they are cut. `x` runs from the spine.
 */
function round(reach: number, apart: number): Place[] {
  const [edge, top, radius] = [reach - 0.002, TOP - 0.002, ROUND * 0.9];
  const from = 0.07;
  const corner = (Math.PI / 2) * radius;
  const runs = [edge - radius - from, corner, 2 * (top - radius), corner, edge - radius - from];
  const whole = runs.reduce((sum, run) => sum + run, 0);
  const count = Math.round(whole / apart);
  return Array.from({ length: count + 1 }, (_, i) => {
    let along = (i / count) * whole;
    let run = 0;
    while (run < 4 && along > runs[run]) along -= runs[run++];
    if (run === 0) return { x: from + along, y: top, inX: 0, inY: -1 };
    if (run === 2) return { x: edge, y: top - radius - along, inX: -1, inY: 0 };
    if (run === 4) return { x: edge - radius - along, y: -top, inX: 0, inY: 1 };
    const angle = (run === 1 ? Math.PI / 2 : 0) - along / radius;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return { x: edge - radius + radius * cos, y: (run === 1 ? 1 : -1) * (top - radius) + radius * sin, inX: -cos, inY: -sin };
  });
}

/** A flat strand of wool from one point to another, in the plane of a board. */
function strand(from: Vector3, to: Vector3, width: number) {
  const across = new Vector3(from.y - to.y, to.x - from.x, 0).setLength(width / 2);
  const geometry = new BufferGeometry();
  const corners = [from.clone().sub(across), to.clone().sub(across), to.clone().add(across), from.clone().add(across)];
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([0, 1, 2, 0, 2, 3].flatMap((i) => corners[i].toArray())), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(Array.from({ length: 6 }, () => [0, 0, 1]).flat()), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(12), 2));
  return geometry;
}

function joined(pieces: BufferGeometry[]) {
  const made = mergeGeometries(pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece)));
  pieces.forEach((piece) => piece.dispose());
  return made;
}

/**
 * Blanket stitch over the places of an edge: a leg in from the edge and the run of wool along
 * it to the next. In the hand it is round thread; on the shelf it lies flat.
 */
function blanket(places: Place[], side: 1 | -1, lift: 1 | -1, fine: boolean) {
  const at = (x: number, y: number, rise: number) => new Vector3(side * x, y, lift * rise);
  const pieces = places.slice(0, -1).map((place, i) => {
    const next = places[i + 1];
    // Sewn by hand: no leg is quite the length of the one before it, nor goes in quite square.
    const long = LEG * (0.86 + 0.28 * ((i * 0.618) % 1));
    const skew = (((i * 0.377) % 1) - 0.5) * 0.012;
    const inner = at(place.x + place.inX * long + place.inY * skew, place.y + place.inY * long + place.inX * skew, 0.0006);
    const outer = at(place.x, place.y, 0.0028);
    const after = at(next.x, next.y, 0.0028);
    if (!fine) return joined([strand(inner, outer, WOOL * 2), strand(outer, after, WOOL * 2)]);
    const path = new CatmullRomCurve3([inner, inner.clone().lerp(outer, 0.5).setZ(lift * 0.0044), outer, after], false, "catmullrom", 0.12);
    return new TubeGeometry(path, 9, WOOL, 5);
  });
  return joined(pieces);
}

function dressing(kit: BookKit, made: Stuffs): Dress {
  const { colour, card, keep, fibres } = made;
  const { label } = DESCRIPTIONS.flannel;
  const pandan = colour("day-pandan");
  const nap = colour("day-pandan-lit").clone().lerp(colour("white"), 0.3);

  const weave = flannel(bytes(pandan), bytes(nap), REACH, TOP);
  for (const map of [weave.map, weave.normals]) {
    keep(map);
    map.wrapS = MirroredRepeatWrapping;
    map.wrapT = ClampToEdgeWrapping;
    map.repeat.set(1 / REACH, 1 / (2 * TOP));
    map.offset.set(0, 0.5);
  }
  const cloth = { map: weave.map, normals: weave.normals, relief: 0.6, roughness: 0.98 };
  const boards = card(cloth);
  const face = card({
    ...cloth,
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
  const crease = card({ colour: pandan.clone().multiplyScalar(0.45) });
  const lip = card({ colour: pandan.clone().lerp(nap, 0.6) });
  const endMap = keep(sheetPicture(colour, "day-cream-deep", 53));
  endMap.repeat.set(2.4, 2.4);
  const endpaper = card({ map: endMap, normals: fibres, relief: 0.55 });
  endpaper.userData.flat = colour("day-cream-deep");
  const wool = card({ colour: colour("white").clone(), roughness: 0.85 });
  const red = card({ colour: colour("day-chili").clone(), roughness: 0.55 });
  const wood = card({ colour: colour("day-kraft").clone(), roughness: 0.42 });
  const turned = card({ colour: colour("day-kraft-deep").clone(), roughness: 0.4 });
  const tone = colour("day-pandan-deep").clone().lerp(pandan, 0.3);
  const looped = card({ colour: tone, normals: fibres, relief: 0.9, roughness: 0.95 });
  // Its weave is not seen on the shelf.
  looped.userData.flat = tone;

  // The stitch on a board's outer face, and on what is turned over it inside.
  const stitched = ({ side, reach, inside, add }: Board) => {
    // The shelf shows only shut books.
    if (inside && !kit.lit) return;
    const places = round(reach, kit.lit ? 0.05 : 0.085);
    const z = inside ? DEPTH.endpaper : BACK;
    add(blanket(places, side, inside ? 1 : -1, kit.lit), wool, z);
  };

  // At the head and the foot of the back the stitch goes on round the spine.
  const backStitched = ({ spine, face: front, fine, add, keep: own }: Shut) => {
    const at = { x: 0, z: 0 };
    const count = fine ? 9 : 5;
    for (const end of [-1, 1]) {
      const place = (i: number, y: number) => {
        around(0.06 + (0.88 * i) / count, front, BULGE, at);
        return new Vector3(at.x - 0.003, y, at.z);
      };
      const pieces = Array.from({ length: count }, (_, i) => {
        const long = LEG * (0.9 + 0.2 * ((i * 0.618) % 1));
        const path = new CatmullRomCurve3(
          [place(i, end * (TOP - 0.008 - long)), place(i, end * (TOP - 0.008)), place(i + 1, end * (TOP - 0.008))],
          false,
          "catmullrom",
          0.12,
        );
        return new TubeGeometry(path, fine ? 9 : 2, fine ? WOOL : WOOL * 2.1, fine ? 5 : 3);
      });
      add(spine, own(joined(pieces)), wool);
    }
  };

  const loop = ({ back, front, face: cover, fine, add, keep: own }: Shut) => {
    const x = REACH - BUTTON.fromEdge;
    const looping = band({
      from: REACH - 0.24,
      edge: REACH + 0.011,
      back: BACK - 0.009,
      front: cover + 0.011,
      tongue: BUTTON.fromEdge + 0.011 - LOOP.ring,
      y: BUTTON.y,
      width: LOOP.width,
      thick: LOOP.thick,
      point: 0,
      fine,
    });
    const tape = add(back, own(looping.geometry), looped);
    const ring = add(back, own(new TorusGeometry(LOOP.ring, LOOP.width * 0.34, fine ? 8 : 4, fine ? 40 : 12)), looped);
    tape.frustumCulled = false;
    // The button, sewn to the front board: a turned disc with a raised rim, four holes, and
    // its thread crossed through them. The board's own coordinates run the other way.
    const top = BACK - BUTTON.tall;
    const disc = own(new CylinderGeometry(BUTTON.radius * 0.95, BUTTON.radius, BUTTON.tall, fine ? 32 : 10).rotateX(-Math.PI / 2));
    const rim = own(new TorusGeometry(BUTTON.radius * 0.76, 0.0092, fine ? 8 : 4, fine ? 32 : 10));
    add(front, disc, wood, -x, BUTTON.y, BACK - BUTTON.tall / 2, true);
    add(front, rim, turned, -x, BUTTON.y, top);
    const HOLE = 0.016;
    const hole = own(new CircleGeometry(0.0085, fine ? 14 : 6).rotateY(Math.PI));
    for (const [dx, dy] of [
      [-HOLE, -HOLE],
      [HOLE, -HOLE],
      [HOLE, HOLE],
      [-HOLE, HOLE],
    ]) {
      add(front, hole, made.hollow, -x + dx, BUTTON.y + dy, top - 0.0004);
    }
    for (const lean of [-1, 1]) {
      const path = new CatmullRomCurve3([
        new Vector3(-HOLE, -HOLE * lean, 0.002),
        new Vector3(0, 0, -0.0085 - 0.002 * lean),
        new Vector3(HOLE, HOLE * lean, 0.002),
      ]);
      add(front, own(new TubeGeometry(path, fine ? 12 : 4, 0.0052, fine ? 6 : 3)), red, -x, BUTTON.y, top);
    }
    for (const each of [tape, ring]) each.userData.holds = true;
    return (undone: number) => {
      looping.pose(undone);
      const { x: ex, z: ez, heading } = looping.end;
      // It is lifted clear of the button before it is drawn off it.
      const lift = Math.sin(Math.PI * Math.min(1, undone / 0.4)) * 0.032;
      ring.position.set(ex + Math.cos(heading) * LOOP.ring, BUTTON.y, ez + Math.sin(heading) * LOOP.ring + lift);
      ring.rotation.y = -heading;
      tape.visible = ring.visible = undone < 1;
    };
  };

  // Sewn through the fold in wool: seven crosses, down into their holes.
  const sewn = ({ add }: Fold) => {
    const random = seeded(73);
    const hole = new CircleGeometry(0.0042, 12);
    const half = 0.026;
    const arm = (lean: number) =>
      new TubeGeometry(
        new CatmullRomCurve3([new Vector3(-0.006, -half * lean, -0.0012), new Vector3(0, 0, 0.0022 + 0.0006 * lean), new Vector3(0.006, half * lean, -0.0012)]),
        16,
        0.0021,
        6,
      );
    const arms = [arm(-1), arm(1)];
    for (let k = 0; k < 7; k++) {
      const y = -HALF + 0.12 + (k * (HEIGHT - 0.24)) / 6 + (random() - 0.5) * 0.014;
      const lean = (random() - 0.5) * 0.12;
      arms.forEach((geometry, i) => {
        const one = add(geometry, i ? wool : red, 0, y, 0.0002, true);
        one.rotation.z = lean;
      });
      for (const [dx, dy] of [
        [-0.006, -half],
        [-0.006, half],
        [0.006, -half],
        [0.006, half],
      ]) {
        add(hole, made.hollow, dx, y + dy, DEPTH.gutter + 0.0003);
      }
    }
  };

  return {
    bulge: BULGE,
    // Padded: its corners round and its edges soft.
    cut: { round: ROUND, bevel: 0.018, wander: 0.0018, wrap: "round" },
    boards,
    face,
    spine: boards,
    grooves: [crease, lip],
    endpaper,
    heads: [wool, boards],
    dress: backStitched,
    fasten: loop,
    bind: stitched,
    sew: sewn,
  };
}

export const Flannel: BookModel = (kit) => {
  const made = stuffs(kit);
  const dress = dressing(kit, made);
  return { make: (depth) => codex(kit, made, dress, DESCRIPTIONS.flannel, depth), dispose: made.dispose };
};
