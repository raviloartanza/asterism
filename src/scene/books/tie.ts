/**
 * What holds a book shut (DESIGN.md, Effects: Cover open): a band that lies on the back board,
 * goes round the fore edge, and comes onto the cover. Undone, its end is drawn back and it
 * swings out and under the book. A strap and a loop are both this band.
 *
 * Book space, as model.ts has it: the band runs in the plane of x and z, its width along y.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from "three/webgpu";

export type Band = {
  geometry: BufferGeometry;
  /** Where the band ends and which way it runs there, in the plane of x and z. */
  end: { x: number; z: number; heading: number };
  /** `undone` 0 round the book, 1 out of sight under it. Allocates nothing. */
  pose(undone: number): void;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const ease = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** How round the band turns a corner. */
const ROUND = 0.012;

export function band({
  from,
  edge,
  back,
  front,
  tongue,
  y,
  width,
  thick,
  point,
  fine,
}: {
  /** Where it is sewn to the back board, and the fore edge it goes round, both along x. */
  from: number;
  edge: number;
  /** Where it lies on the back board and on the cover, along z. */
  back: number;
  front: number;
  /** How far onto the cover it comes, from the fore edge. */
  tongue: number;
  y: number;
  width: number;
  thick: number;
  /** How long its end tapers to a point; none for a band that ends square. */
  point: number;
  fine: boolean;
}): Band {
  /** The pieces of each run: along the back, round, up the fore edge, round, onto the cover. */
  const PIECES = fine ? [2, 8, 4, 8, 12] : [1, 3, 1, 3, 5];
  const samples = PIECES.reduce((sum, pieces) => sum + pieces, 1);
  // Four faces, two vertices of each at every sample: outer, inner, and the two cut edges.
  const position = new BufferAttribute(new Float32Array(samples * 8 * 3), 3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(samples * 8 * 3), 3).setUsage(DynamicDrawUsage);
  const uv = new Float32Array(samples * 8 * 2);
  const index: number[] = [];
  for (let i = 0; i < samples - 1; i++) {
    for (let face = 0; face < 4; face++) {
      const a = i * 8 + face * 2;
      // Outward on every face, whichever way the band runs.
      if (face % 2 === 0) index.push(a, a + 8, a + 9, a, a + 9, a + 1);
      else index.push(a, a + 9, a + 8, a, a + 1, a + 9);
    }
  }

  const xs = new Float32Array(samples);
  const zs = new Float32Array(samples);
  const headings = new Float32Array(samples);
  const along = new Float32Array(samples);
  const lengths = [edge - from, 0, front - back, 0, tongue];
  const turns = [0, 0, 0, 0, 0];
  const end = { x: 0, z: 0, heading: 0 };

  /** Walks the band from where it is sewn on, run by run. */
  const walk = () => {
    let x = from;
    let z = back;
    let heading = 0;
    let gone = 0;
    let at = 0;
    for (let run = 0; run < 5; run++) {
      const turn = turns[run];
      const length = turn ? Math.abs(turn) * ROUND : run % 2 ? 0 : lengths[run];
      for (let step = run === 0 ? 0 : 1; step <= PIECES[run]; step++) {
        const t = step / PIECES[run];
        let px: number;
        let pz: number;
        if (turn) {
          const sign = Math.sign(turn);
          const cx = x - sign * ROUND * Math.sin(heading);
          const cz = z + sign * ROUND * Math.cos(heading);
          const now = heading + turn * t;
          px = cx + sign * ROUND * Math.sin(now);
          pz = cz - sign * ROUND * Math.cos(now);
          headings[at] = now;
        } else {
          px = x + Math.cos(heading) * length * t;
          pz = z + Math.sin(heading) * length * t;
          headings[at] = heading;
        }
        xs[at] = px;
        zs[at] = pz;
        along[at] = gone + length * t;
        at++;
      }
      x = xs[at - 1];
      z = zs[at - 1];
      heading += turn;
      gone += length;
    }
    end.x = x;
    end.z = z;
    end.heading = heading;
    return gone;
  };

  const write = () => {
    const whole = walk();
    for (let i = 0; i < samples; i++) {
      // Across the band's thickness, to the inner side of its wrap.
      const nx = -Math.sin(headings[i]);
      const nz = Math.cos(headings[i]);
      const left = point ? clamp01((whole - along[i]) / point) : 1;
      const half = (width / 2) * (0.12 + 0.88 * Math.sqrt(left));
      const outX = xs[i] - (nx * thick) / 2;
      const outZ = zs[i] - (nz * thick) / 2;
      const inX = xs[i] + (nx * thick) / 2;
      const inZ = zs[i] + (nz * thick) / 2;
      const v = i * 8;
      position.setXYZ(v, outX, y - half, outZ);
      position.setXYZ(v + 1, outX, y + half, outZ);
      position.setXYZ(v + 2, inX, y - half, inZ);
      position.setXYZ(v + 3, inX, y + half, inZ);
      position.setXYZ(v + 4, outX, y + half, outZ);
      position.setXYZ(v + 5, inX, y + half, inZ);
      position.setXYZ(v + 6, outX, y - half, outZ);
      position.setXYZ(v + 7, inX, y - half, inZ);
      for (let k = 0; k < 2; k++) {
        normal.setXYZ(v + k, -nx, 0, -nz);
        normal.setXYZ(v + 2 + k, nx, 0, nz);
        normal.setXYZ(v + 4 + k, 0, 1, 0);
        normal.setXYZ(v + 6 + k, 0, -1, 0);
      }
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  };

  const pose = (undone: number) => {
    // First the end is drawn back from where it was held; then the band swings out and under.
    lengths[4] = tongue - tongue * 0.8 * ease(0, 0.4, undone);
    const swing = ease(0.25, 1, undone);
    turns[1] = (Math.PI / 2) * (1 - 3 * swing);
    turns[3] = (Math.PI / 2) * (1 - ease(0.15, 0.8, undone));
    write();
  };

  pose(0);
  // The picture lies along the band as it was sewn, and stays with it.
  for (let i = 0; i < samples; i++) {
    const u = along[i];
    for (let k = 0; k < 8; k++) {
      const side = k === 1 || k === 3 ? 1 : 0;
      uv.set([u, k < 4 ? side : 0.02 + 0.03 * (k % 2)], (i * 8 + k) * 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", position);
  geometry.setAttribute("normal", normal);
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return { geometry, end, pose };
}
