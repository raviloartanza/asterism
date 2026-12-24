/**
 * The drawing made card (DESIGN.md, Art Direction): each outline is cut and given its
 * thickness and its pale edge, set on its crease, and every sheet of one crease is merged
 * into one mesh. `pose` then folds the whole room to any moment of the Opening. The work of
 * cutting is handed out a piece at a time, so that it never holds the main thread.
 */
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  BufferAttribute,
  Color,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  Path,
  PlaneGeometry,
  Shape,
  type Curve,
  type Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
  type ShapePath,
} from "three/webgpu";
import { SHADE_CELLS } from "./cells";
import type { Card, Hinge, Paint, Room } from "./drawing";
import { sway } from "./motion";
import type { Ease } from "./motion";
import { clamp01, isUp, unfolded } from "./opening";
import { parsePath, type Command } from "./path";

/** Drawing units in one unit of the world. */
export const UNIT = 100;

export type Parts = {
  card: Material;
  shade: Material;
  halo: Material;
  paint: (paint: Paint, night: boolean) => Color;
  eases: { pop: Ease; open: Ease };
};

export type RoomModel = {
  group: Group;
  /** The room at `p` of the opening, `night` of the way to night, `seconds` into idling. */
  pose(p: number, night: number, seconds: number): void;
  /** Shows or leaves out the small paper pieces. */
  small(shown: boolean): void;
  dispose(): void;
};

/** A point of the drawing in the world. */
const world = ([x, y, z]: readonly number[]) => new Vector3(x / UNIT, -y / UNIT, z / UNIT);

function trace(into: ShapePath | Path, commands: Command[], mirror: 1 | -1) {
  const path = into as Path;
  const x = (value: number) => (mirror * value) / UNIT;
  const y = (value: number) => -value / UNIT;
  for (const command of commands) {
    if (command[0] === "M") path.moveTo(x(command[1]), y(command[2]));
    else if (command[0] === "L") path.lineTo(x(command[1]), y(command[2]));
    else if (command[0] === "Q") path.quadraticCurveTo(x(command[1]), y(command[2]), x(command[3]), y(command[4]));
    else if (command[0] === "C") {
      path.bezierCurveTo(x(command[1]), y(command[2]), x(command[3]), y(command[4]), x(command[5]), y(command[6]));
    }
  }
  return path;
}

function inside(point: { x: number; y: number }, ring: { x: number; y: number }[]) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      within = !within;
    }
  }
  return within;
}

/** The card's outlines as shapes, each with the holes that fall inside it. */
function shapesOf(card: Card): Shape[] {
  const mirror = card.plane === "side" ? -1 : 1;
  const shapes = parsePath(card.d).map((part) => trace(new Shape(), part, mirror) as Shape);
  const rings = card.holes ? shapes.map((shape) => shape.getPoints(6)) : [];
  for (const part of card.holes ? parsePath(card.holes) : []) {
    const hole = trace(new Path(), part, mirror) as Path;
    const probe = hole.getPoints(2)[0];
    shapes[Math.max(0, rings.findIndex((ring) => inside(probe, ring)))].holes.push(hole);
  }
  return shapes;
}

type Colours = [day: Color, night: Color, dayEdge: Color, nightEdge: Color];

/** How far apart, in the drawing's units, the points of a curve are set. */
const STEP = 2.5;

/**
 * A path's points: a straight run by its ends, a curve by as many as its length shows. The
 * camera stands close to the window, whose arches and clouds must stay curves there, while a
 * card's rounded corner is over in a few pixels and takes two.
 */
function pointsOf(path: Path) {
  return path.curves.flatMap((curve: Curve<Vector2> & { isLineCurve?: boolean }, i) => {
    const pieces = curve.isLineCurve ? 1 : Math.min(12, Math.max(2, Math.ceil((curve.getLength() * UNIT) / STEP)));
    return curve.getPoints(pieces).slice(i ? 1 : 0);
  });
}

/** An outline and its holes, their curves already cut into points. */
function cutAlong(shape: Shape) {
  const flat = new Shape(pointsOf(shape));
  flat.holes.push(...shape.holes.map((hole) => new Path(pointsOf(hole))));
  return flat;
}

/** One sheet of card, cut and placed on its crease. */
function cutCard(card: Card, hinge: Hinge, [day, night, dayEdge, nightEdge]: Colours): BufferGeometry {
  const thick = card.t / UNIT;
  // A sheet shows a rounded, paler edge; the finest strips are too thin to be rounded.
  const bevel = card.t >= 1.5 ? Math.min(0.55, card.t / 4) / UNIT : 0;
  const geometry = new ExtrudeGeometry(shapesOf(card).map(cutAlong), {
    depth: thick - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
  });
  geometry.translate(0, 0, bevel);

  const count = geometry.getAttribute("position").count;
  const dayPaint = new Float32Array(count * 3);
  const nightPaint = new Float32Array(count * 3);
  const glow = new Float32Array(count * 2);
  for (const group of geometry.groups) {
    const edge = group.materialIndex === 1;
    const [a, b] = edge ? [dayEdge, nightEdge] : [day, night];
    for (let i = group.start; i < group.start + group.count; i++) {
      dayPaint.set([a.r, a.g, a.b], i * 3);
      nightPaint.set([b.r, b.g, b.b], i * 3);
    }
  }
  if (card.glow) for (let i = 0; i < count; i++) glow.set([card.glow, card.order ?? 0], i * 2);
  geometry.clearGroups();
  geometry.setAttribute("dayPaint", new BufferAttribute(dayPaint, 3));
  geometry.setAttribute("nightPaint", new BufferAttribute(nightPaint, 3));
  geometry.setAttribute("glow", new BufferAttribute(glow, 2));

  if (card.plane === "floor") geometry.rotateX(-Math.PI / 2).translate(0, card.z / UNIT, 0);
  else if (card.plane === "side") geometry.rotateY(Math.PI / 2).translate(card.z / UNIT, 0, 0);
  else geometry.translate(0, 0, card.z / UNIT);

  if (card.fold) {
    const middle = card.z + card.t / 2;
    const from = world([...card.fold.a, middle]);
    const axis = world([...card.fold.b, middle]).sub(from).normalize();
    geometry
      .translate(-from.x, -from.y, -from.z)
      .applyMatrix4(new Matrix4().makeRotationAxis(axis, card.fold.angle))
      .translate(from.x, from.y, from.z);
  }
  if (card.turn) {
    const pivot = world([card.turn.x, 0, hinge.at[2]]);
    geometry.translate(-pivot.x, 0, -pivot.z).rotateY(card.turn.angle).translate(pivot.x, 0, pivot.z);
  }
  const at = world(hinge.at);
  return geometry.translate(-at.x, -at.y, -at.z);
}

export function* buildRoom(room: Room, parts: Parts): Generator<void, RoomModel> {
  const group = new Group();
  group.name = "room";

  const colours = new Map<Paint, Colours>();
  const glint = new Color(1, 1, 1);
  const coloursOf = (paint: Paint) => {
    let made = colours.get(paint);
    if (!made) {
      const day = parts.paint(paint, false);
      const night = parts.paint(paint, true);
      made = [day, night, day.clone().lerp(glint, 0.34), night.clone().lerp(glint, 0.06)];
      colours.set(paint, made);
    }
    return made;
  };

  const hinges = Object.entries(room.hinges).map(([name, hinge]) => {
    const object = new Group();
    object.name = name;
    const at = world(hinge.at);
    const base = hinge.parent ? at.clone().sub(world(room.hinges[hinge.parent].at)) : at;
    const offset = (by?: [number, number, number]) => (by ? world(by) : null);
    return { name, hinge, object, base, drop: offset(hinge.drop), byDay: offset(hinge.byDay), byNight: offset(hinge.byNight) };
  });
  const named = new Map(hinges.map((entry) => [entry.name, entry.object]));
  for (const { hinge, object, base } of hinges) {
    (hinge.parent ? named.get(hinge.parent)! : group).add(object);
    object.position.copy(base);
  }

  const geometries: BufferGeometry[] = [];
  const small: Mesh[] = [];
  const merge = (into: Object3D, sheets: BufferGeometry[]) => {
    const merged = mergeGeometries(sheets, false)!;
    for (const sheet of sheets) sheet.dispose();
    geometries.push(merged);
    const mesh = new Mesh(merged, parts.card);
    mesh.userData.kind = "card";
    mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };
  for (const { name, hinge, object } of hinges) {
    for (const wanted of [false, true]) {
      for (const casts of [true, false]) {
        const cards = room.cards.filter(
          (card) => card.hinge === name && !!card.small === wanted && (card.piece !== "sky") === casts,
        );
        if (!cards.length) continue;
        const sheets: BufferGeometry[] = [];
        for (const card of cards) {
          sheets.push(cutCard(card, hinge, coloursOf(card.paint)));
          yield;
        }
        const mesh = merge(object, sheets);
        mesh.castShadow = casts;
        if (wanted) small.push(mesh);
      }
    }
  }

  const shades = room.shades.map((shade) => {
    const geometry = new PlaneGeometry(shade.width / UNIT, Math.abs(shade.height) / UNIT);
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + SHADE_CELLS[shade.shape]) / 3);
    if (shade.height < 0) geometry.scale(1, -1, 1);
    const at = world(room.hinges[shade.hinge].at);
    if (shade.plane === "floor") {
      geometry.rotateX(-Math.PI / 2).translate(shade.x / UNIT, shade.z / UNIT, shade.y / UNIT);
    } else {
      geometry.translate(shade.x / UNIT, -shade.y / UNIT, shade.z / UNIT);
    }
    geometry.translate(-at.x, -at.y, -at.z);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, parts.shade);
    mesh.userData.kind = "shade";
    mesh.userData.strength = 0;
    named.get(shade.hinge)!.add(mesh);
    return { shade, mesh };
  });
  yield;

  const halos = room.halos.map((halo) => {
    const geometry = new PlaneGeometry(halo.size / UNIT, halo.size / UNIT);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, parts.halo);
    mesh.userData.kind = "halo";
    mesh.userData.strength = halo.strength;
    mesh.position.copy(world([halo.x, halo.y, halo.z]).sub(world(room.hinges[halo.hinge].at)));
    mesh.renderOrder = 2;
    named.get(halo.hinge)!.add(mesh);
    return mesh;
  });

  const { pop, open } = parts.eases;

  return {
    group,

    pose(p, night, seconds) {
      for (const { hinge, object, base, drop, byDay, byNight } of hinges) {
        const u = hinge.move ? unfolded(hinge.move, p, pop, open) : 1;
        object.visible = isUp(hinge.appears, p);
        let angle = hinge.folded + (hinge.rest - hinge.folded) * u;
        // The swing comes on gently once the piece has settled.
        if (hinge.sway && seconds > 0 && u === 1) angle += sway(hinge.sway, seconds) * Math.min(1, seconds / 2);
        object.rotation[hinge.axis] = angle;
        object.position.copy(base);
        if (drop) object.position.addScaledVector(drop, 1 - u);
        if (byDay) object.position.addScaledVector(byDay, 1 - night);
        if (byNight) object.position.addScaledVector(byNight, night);
      }
      for (const { shade, mesh } of shades) {
        mesh.userData.strength = shade.strength * clamp01(unfolded(shade.casts, p, pop, open)) * (1 - 0.25 * night);
      }
      for (const halo of halos) halo.visible = night > 0;
    },

    small(shown) {
      for (const mesh of small) mesh.visible = shown;
    },

    dispose() {
      for (const geometry of geometries) geometry.dispose();
      group.removeFromParent();
    },
  };
}

/** The cutting done in one go, where nothing waits on the thread. */
export function finish<T>(work: Generator<void, T>): T {
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}
