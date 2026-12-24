/**
 * A closed book made ready to stand many at once (docs/ARCHITECTURE.md, A book off the shelf).
 * What its model shows while shut is gathered by the pictures that lie on it, each vertex
 * carrying its own paint, and its two labels into one shape: the room draws each once for all
 * the books of the model. A model is asked for nothing but to be shut.
 */
import { BufferAttribute, Mesh, Texture, type BufferGeometry, type Color, type Material } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Bound } from "../materials";
import { reverse } from "./kit";
import type { BookBody } from "./model";

export type Pictured = { map?: Texture; normals?: Texture; shade?: Texture };

export type Shelved = {
  parts: (Pictured & { geometry: BufferGeometry })[];
  labels: BufferGeometry;
};

/** Gives every vertex of `geometry` the same `values`. */
function every(geometry: BufferGeometry, name: string, values: number[]) {
  const array = new Float32Array(geometry.getAttribute("position").count * values.length);
  for (let i = 0; i < array.length; i++) array[i] = values[i % values.length];
  geometry.setAttribute(name, new BufferAttribute(array, values.length));
}

/**
 * The body as it stands shut, gathered. A mesh whose `userData.label` is "spine" or "cover"
 * is a label; a material whose `userData.flat` is a colour shows that colour on the shelf,
 * where its picture is not seen.
 */
export function shelved(body: BookBody): Shelved {
  const blank = new Texture();
  body.labels(blank, blank);
  body.open(0, 0);
  body.group.updateMatrixWorld(true);

  const pictured = new Map<string, Pictured & { pieces: BufferGeometry[] }>();
  const plain: BufferGeometry[] = [];
  const labels: BufferGeometry[] = [];
  body.group.traverseVisible((object) => {
    if (!(object instanceof Mesh)) return;
    const material = object.material as Material;
    const bound = material.userData.bound as Bound;
    const geometry: BufferGeometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    // A mirrored piece is inside out.
    if (object.matrixWorld.determinant() < 0) reverse(geometry);
    const { tint } = bound;
    if (object.userData.label) {
      every(geometry, "tintAt", [tint.r, tint.g, tint.b, object.userData.label === "cover" ? 1 : 0]);
      every(geometry, "slipAt", bound.slip ?? [0, 0, 1, 1]);
      return void labels.push(geometry);
    }
    const flat = material.userData.flat as Color | undefined;
    const map = flat ? undefined : bound.map;
    const normals = flat ? undefined : bound.normals;
    const paint = flat ?? bound.paint;
    every(geometry, "paintAt", [paint.r, paint.g, paint.b, normals ? bound.relief : 0]);
    every(geometry, "tintAt", [tint.r, tint.g, tint.b, map ? 1 : 0]);
    every(geometry, "liftAt", [bound.lift.r, bound.lift.g, bound.lift.b]);

    // Where the painted light falls is told by the geometry's own coordinates, and the
    // picture is tiled over them: both are written out here, once.
    const uv = geometry.getAttribute("uv") as BufferAttribute;
    const at = new Float32Array(uv.count * 3);
    if (bound.shade) {
      const { from, size } = bound.shade;
      for (let i = 0; i < uv.count; i++) at.set([(uv.getX(i) - from[0]) / size[0], (uv.getY(i) - from[1]) / size[1], 1], i * 3);
    }
    geometry.setAttribute("shadeAt", new BufferAttribute(at, 3));
    const tiled = map ?? normals;
    if (tiled) {
      tiled.updateMatrix();
      uv.applyMatrix3(tiled.matrix);
    }

    if (!map && !normals) return void plain.push(geometry);
    const key = `${map?.uuid}|${normals?.uuid}`;
    const piece = pictured.get(key) ?? { map, normals, pieces: [] };
    piece.shade ??= bound.shade?.map;
    piece.pieces.push(geometry);
    pictured.set(key, piece);
  });

  // What has no picture is drawn with one that has: where no weave lies, if there is such.
  const groups = [...pictured.values()];
  const host = groups.find((group) => !group.normals) ?? groups[0];
  if (host) host.pieces.push(...plain);
  else groups.push({ pieces: plain });

  const gathered = (pieces: BufferGeometry[]) => {
    const merged = mergeGeometries(pieces);
    pieces.forEach((piece) => piece.dispose());
    return merged;
  };
  const made = {
    parts: groups.map(({ pieces, ...pictures }) => ({ ...pictures, geometry: gathered(pieces) })),
    labels: gathered(labels),
  };
  blank.dispose();
  return made;
}
