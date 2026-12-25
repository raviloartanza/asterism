/** The bending 3D page: one grid of points, a picture on each side of it. */
import { BackSide, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, type Material } from "three/webgpu";
import { bendPoint, newBent, type Fold, type Sheet } from "./curl";

const ACROSS = 72;
const UP = 56;

export function sheetMesh(front: Material, back: Material, pieces = ACROSS) {
  const points = (pieces + 1) * (UP + 1);
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
  const curl = new BufferAttribute(new Float32Array(points * 2), 2).setUsage(DynamicDrawUsage);
  const uv = new BufferAttribute(new Float32Array(points * 2), 2);
  const index: number[] = [];
  for (let j = 0; j <= UP; j++) {
    for (let i = 0; i <= pieces; i++) uv.setXY(j * (pieces + 1) + i, i / pieces, j / UP);
  }
  for (let j = 0; j < UP; j++) {
    for (let i = 0; i < pieces; i++) {
      const a = j * (pieces + 1) + i;
      const b = a + pieces + 1;
      index.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  geometry.setIndex(index);
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normal);
  geometry.setAttribute("curl", curl);
  geometry.setAttribute("uv", uv);

  // Both sides lie on the pages at the ends of a turn, and win over them there.
  for (const material of [front, back]) {
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -4;
    material.shadowSide = DoubleSide;
  }
  back.side = BackSide;

  const faces = [new Mesh(geometry, front), new Mesh(geometry, back)];
  for (const face of faces) {
    face.frustumCulled = false;
    face.receiveShadow = true;
  }
  faces[0].castShadow = true;

  const bent = newBent();

  /** Puts every point where the fold has it. Allocates nothing. */
  const bend = (sheet: Sheet, fold: Fold) => {
    for (let j = 0; j <= UP; j++) {
      const y = (sheet.height * j) / UP;
      for (let i = 0; i <= pieces; i++) {
        const at = j * (pieces + 1) + i;
        bendPoint(fold, sheet.gutter + (sheet.width * i) / pieces, y, bent);
        // Rolled right over, the paper lies on itself: a hair above, so they do not mix.
        const lift = bent.round === 1 ? 0.0015 * fold.strength : 0;
        position.setXYZ(at, bent.x, bent.y, bent.z + lift);
        normal.setXYZ(at, bent.nx, bent.ny, bent.nz);
        curl.setXY(at, bent.round, fold.strength);
      }
    }
    position.needsUpdate = normal.needsUpdate = curl.needsUpdate = true;
  };

  return { faces, bend, dispose: () => geometry.dispose() };
}

/**
 * A sheet that may be on a wire (DESIGN.md, Book Models: Ring): its page, and beside it,
 * inside the channel, the strip the wire goes through, which goes wherever the page goes.
 */
export function punchedSheet(page: [Material, Material], strip: [Material, Material]) {
  const made = sheetMesh(...page);
  const beside = sheetMesh(...strip, 4);
  /** The strip as the fold takes it: the page's own measure, its width and place changed. */
  const narrow: Sheet = { width: 0, height: 0, gutter: 0 };

  /** How wide the strip is, in page widths; 0 for a leaf that is not punched. */
  const punch = (width: number) => {
    narrow.width = width;
    // Out of every camera's sight and lamp's, whoever makes the leaf visible.
    for (const face of beside.faces) face.layers.set(width ? 0 : 1);
  };
  punch(0);

  return {
    faces: [...made.faces, ...beside.faces],
    punch,
    bend(shape: Sheet, fold: Fold) {
      made.bend(shape, fold);
      if (!narrow.width) return;
      narrow.height = shape.height;
      narrow.gutter = shape.gutter - narrow.width;
      beside.bend(narrow, fold);
    },
    dispose() {
      made.dispose();
      beside.dispose();
    },
  };
}
