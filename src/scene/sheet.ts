/** The bending 3D page: one grid of points, a picture on each side of it. */
import { BackSide, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, type Material } from "three/webgpu";
import { bendPoint, newBent, type Fold, type Sheet } from "./curl";

const ACROSS = 72;
const UP = 56;

/** `ACROSS` and `UP` are fine enough for a turn held in the hand; a passing leaf needs fewer. */
export function sheetMesh(front: Material, back: Material, [across, up]: readonly [number, number] = [ACROSS, UP]) {
  const points = (across + 1) * (up + 1);
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
  const curl = new BufferAttribute(new Float32Array(points * 2), 2).setUsage(DynamicDrawUsage);
  const uv = new BufferAttribute(new Float32Array(points * 2), 2);
  const index: number[] = [];
  for (let j = 0; j <= up; j++) {
    for (let i = 0; i <= across; i++) uv.setXY(j * (across + 1) + i, i / across, j / up);
  }
  for (let j = 0; j < up; j++) {
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      const b = a + across + 1;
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
    for (let j = 0; j <= up; j++) {
      const y = (sheet.height * j) / up;
      for (let i = 0; i <= across; i++) {
        const at = j * (across + 1) + i;
        bendPoint(fold, sheet.gutter + (sheet.width * i) / across, y, bent);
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
