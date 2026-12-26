import { Box3, BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CLOSED_BOOK } from "@/book/closed-book";
import { PAGE_WIDTH } from "@/book/types";
import { closedBook, closedBookInPieces, strapShade } from "./closed-model";
import { BOOK, closedWindow } from "./view";

const material = new MeshBasicMaterial();
const silk = new MeshBasicMaterial();
const materials = {
  gilded: material,
  leather: material,
  cap: material,
  hollow: material,
  gilt: material,
  brass: material,
  engraved: material,
  silk,
};
const book = closedBook(materials);
book.group.updateMatrixWorld(true);

const boxOf = (part: Parameters<Box3["setFromObject"]>[0]) => new Box3().setFromObject(part, true);
const width = BOOK.width;
const half = BOOK.height / 2;
const units = (length: number) => length / PAGE_WIDTH;

describe("the closed book in three dimensions", () => {
  it("has a front board of real thickness, as large as the cover that is drawn", () => {
    const box = boxOf(book.parts.board);
    expect(box.max.x).toBeCloseTo(width, 4);
    expect(box.max.y).toBeCloseTo(half, 4);
    expect(box.min.y).toBeCloseTo(-half, 4);
    expect(box.max.z).toBeCloseTo(0, 4);
    expect(box.min.z).toBeCloseTo(-BOOK.board, 4);
  });

  it("turns no soft edge of the front board into the joint, where the light behind would glint on it", () => {
    // Shaded as the face is: the spine stands between that edge and the light.
    const front = (book.parts.board as Mesh).geometry;
    const at = front.getAttribute("position");
    const normal = front.getAttribute("normal");
    const joint = units(CLOSED_BOOK.spine.joint[1]);
    let into = 0;
    let seen = 0;
    const spot = new Vector3();
    for (let i = 0; i < at.count; i++) {
      spot.fromBufferAttribute(at, i).applyMatrix4(book.parts.board.matrixWorld);
      // The front half of the board's own soft edge, clear of its round corners.
      if (spot.x > joint + 0.009 || spot.x < joint - 0.0025 || spot.z < -0.008 || Math.abs(spot.y) > half - 0.012) continue;
      seen++;
      if (normal.getX(i) < -0.5) into++;
    }
    expect(seen).toBeGreaterThan(0);
    expect(into).toBe(0);
  });

  it("has a spine that rounds from the front board to the back, with raised bands that stand out", () => {
    const box = boxOf(book.parts.spine);
    expect(box.min.x).toBeLessThan(-0.006);
    expect(box.min.x).toBeGreaterThanOrEqual(-BOOK.bands);
    expect(box.min.z).toBeGreaterThanOrEqual(-BOOK.thickness - 0.02);
    expect(box.max.z).toBeLessThanOrEqual(0.02);
    // A band stands further out than the leather between two bands.
    const out = (y: number) => {
      const at = book.parts.spine.geometry.getAttribute("position");
      let least = Infinity;
      for (let i = 0; i < at.count; i++) if (Math.abs(at.getY(i) - y) < 0.004) least = Math.min(least, at.getX(i));
      return least;
    };
    const [first, second] = CLOSED_BOOK.spine.bands;
    expect(out(half - units(first))).toBeLessThan(out(half - units((first + second) / 2)) - 0.006);
  });

  it("keeps a block with gilt edges inside its boards", () => {
    const box = boxOf(book.parts.block);
    expect(box.max.x).toBeCloseTo(width - BOOK.squares, 3);
    expect(box.max.y).toBeCloseTo(half - BOOK.squares, 3);
    expect(box.max.z).toBeCloseTo(-BOOK.board, 4);
    expect(box.min.z).toBeCloseTo(-BOOK.board - BOOK.block, 4);
  });

  it("has its cover, its spine, its block, and its clasp apart, so that the cover can open", () => {
    const { cover, spine, block, clasp } = book.parts;
    expect(spine.parent).toBe(book.group);
    expect(block.parent).toBe(book.group);
    expect(cover.parent).toBe(book.group);
    expect(clasp.parent).toBe(book.group);
    // The cover turns about the joint, the clasp about its hinge at the back of the fore edge.
    expect(cover.position.x).toBeCloseTo(units(CLOSED_BOOK.spine.joint[1]), 2);
    expect(clasp.position.x).toBeGreaterThanOrEqual(width);
    expect(clasp.position.z).toBeLessThan(-BOOK.thickness + 0.04);
  });

  it("lays the clasp over the fore edge onto the board, where the layout says", () => {
    const box = boxOf(book.parts.clasp);
    expect(box.max.x).toBeLessThanOrEqual(width + BOOK.clasp);
    expect(box.max.z).toBeGreaterThan(0.008);
    expect(box.min.x).toBeCloseTo(width - units(CLOSED_BOOK.clasp.reach), 2);
    const middle = half - units(CLOSED_BOOK.clasp.y);
    const size = box.getSize(new Vector3());
    expect((box.min.y + box.max.y) / 2).toBeCloseTo(middle, 3);
    expect(size.y).toBeCloseTo(units(CLOSED_BOOK.clasp.width), 3);
  });

  it("engraves the face of the clasp's tongue alone: its back is plain brass", () => {
    // Fallen open, the back of the tongue is what is seen, and the engraving does not go through.
    const engraved = new MeshBasicMaterial();
    const made = closedBook({ ...materials, engraved });
    let faces = 0;
    let backs = 0;
    made.parts.clasp.traverse((thing) => {
      if (!(thing instanceof Mesh) || thing.material !== engraved) return;
      const normal = thing.geometry.getAttribute("normal");
      for (let i = 0; i < normal.count; i++) {
        if (normal.getZ(i) > 0.7) faces++;
        if (normal.getZ(i) < -0.3) backs++;
      }
    });
    made.dispose();
    expect(faces).toBeGreaterThan(0);
    expect(backs).toBe(0);
  });

  it("turns every face outward, so that none is left unseen", () => {
    // From the middle of the piece, a face looks away: for the block and the spine's ends.
    const outward = (mesh: Mesh, part: (at: Vector3, normal: Vector3) => boolean) => {
      const flat = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      const at = flat.getAttribute("position");
      const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
      let wrong = 0;
      for (let i = 0; i < at.count; i += 3) {
        a.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(at, i + 1).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(at, i + 2).applyMatrix4(mesh.matrixWorld);
        const normal = c.clone().sub(b).cross(a.clone().sub(b));
        const middle = a.clone().add(b).add(c).divideScalar(3);
        if (normal.length() > 1e-9 && !part(middle, normal.normalize())) wrong++;
      }
      return wrong;
    };
    const { block, board } = book.parts;
    // The fore edge looks right, the head up, the tail down.
    expect(
      outward(block, (at, normal) =>
        Math.abs(normal.y) > 0.9 ? normal.y * at.y > 0 : normal.x > 0,
      ),
    ).toBe(0);
    // Nothing flat on the front board's face, the groove included, looks back into the book.
    expect(outward(board, (at, normal) => at.z < -0.013 || Math.abs(normal.z) < 0.5 || normal.z > 0)).toBe(0);
    // What closes the spine's ends looks out of the head or the tail, or toward the fore edge.
    const { geometry } = book.parts.spine;
    const ends = new Mesh(geometry.clone(), material);
    const { start } = geometry.groups[1];
    const count = geometry.groups[1].count + geometry.groups[2].count;
    for (const name of ["position", "normal", "uv"]) {
      const all = geometry.getAttribute(name);
      ends.geometry.setAttribute(name, new BufferAttribute(all.array.slice(start * all.itemSize, (start + count) * all.itemSize), all.itemSize));
    }
    expect(
      outward(ends, (at, normal) => (Math.abs(normal.y) > 0.2 ? normal.y * at.y > 0 : normal.x > 0.9 || normal.z > 0.9)),
    ).toBe(0);
  });

  it("lets nothing be seen through it at the head or the tail", () => {
    const mouth = units(CLOSED_BOOK.spine.round);
    const through: string[] = [];
    // Looked into along the slot where the boards stand out past the block, from the fore side
    // and a little beyond the head or the tail, toward the hollow of the spine.
    for (const end of [-1, 1]) {
      for (const x of [mouth - 0.035, mouth - 0.02, mouth - 0.01]) {
        for (const share of [0.3, 0.5, 0.7]) {
          const at = new Vector3(x, end * (half - 0.008), -BOOK.thickness * share);
          const from = at.clone().add(new Vector3(0.06, end * 0.02, 0));
          const look = new Raycaster(from, at.clone().sub(from).normalize());
          if (!look.intersectObject(book.group, true).length) through.push(`${end} ${x.toFixed(3)} ${share}`);
        }
      }
    }
    // And along it toward the back, where the back board has not yet begun.
    for (const end of [-1, 1]) {
      for (const x of [mouth, mouth + 0.006, mouth + 0.012]) {
        const at = new Vector3(x, end * (half - 0.008), -BOOK.thickness + BOOK.board * 0.7);
        const from = at.clone().add(new Vector3(0.02, end * 0.02, 0.06));
        const look = new Raycaster(from, at.clone().sub(from).normalize());
        if (!look.intersectObject(book.group, true).length) through.push(`${end} ${x.toFixed(3)} back`);
      }
    }
    expect(through).toEqual([]);
  });

  it("carries the back board's soft edge unbroken from the fore edge into the spine", () => {
    // Looked at from below, near the outer face, where the edge is well rounded off: a joint
    // cut into the board, or a flat piece laid over one, would show as a step.
    const reached = [0.075, 0.085, 0.095, 0.105, 0.115, 0.3, 0.9].map((x) => {
      const look = new Raycaster(new Vector3(x, -1, -BOOK.thickness + 0.002), new Vector3(0, 1, 0));
      return look.intersectObject(book.group, true)[0]?.point.y ?? Infinity;
    });
    expect(Math.max(...reached) - Math.min(...reached)).toBeLessThan(0.0005);
  });

  it("shows no sky past the tail's edge, up into the back joint, from where the reader sits", () => {
    const eye = closedWindow();
    const from = new Vector3(eye.x, eye.y, eye.z);
    // Points on the face's plane, just under the tail: the eye's rays through them pass below
    // the floor of the squares and climb into the groove behind.
    const through: number[] = [];
    for (const x of [0.153, 0.158, 0.163, 0.168]) {
      const look = new Raycaster(from, new Vector3(x, -half - 0.0392, 0).sub(from).normalize());
      if (!look.intersectObject(book.group, true).length) through.push(x);
    }
    expect(through).toEqual([]);
  });

  it("has a head band of silk at each end of the spine, inside the leather turned over it", () => {
    const seen = (x: number, end: number) => {
      const from = new Vector3(x, end * (half + 0.1), -BOOK.thickness / 2);
      const look = new Raycaster(from, new Vector3(0, -end, 0));
      return (look.intersectObject(book.group, true)[0]?.object as Mesh | undefined)?.material;
    };
    // Looked at end on, the round of the spine shows a rim of leather, and within it the silk.
    for (const end of [-1, 1]) {
      expect(seen(units(CLOSED_BOOK.spine.round) - 0.025, end)).toBe(silk);
      expect(seen(0.004, end)).not.toBe(silk);
      expect(seen(0.004, end)).toBeDefined();
    }
  });

  it("is made a part at a time, so that the page may answer between the parts", () => {
    const making = closedBookInPieces(materials);
    let pauses = 0;
    let made = making.next();
    while (!made.done) {
      pauses++;
      made = making.next();
    }
    expect(pauses).toBeGreaterThanOrEqual(4);
    expect(boxOf(made.value.group).equals(boxOf(book.group))).toBe(true);
    made.value.dispose();
  });

  it("is drawn in few pieces and few triangles", () => {
    let meshes = 0;
    let triangles = 0;
    book.group.traverse((thing) => {
      if (!(thing instanceof Mesh)) return;
      meshes++;
      const { index } = thing.geometry;
      triangles += (index ? index.count : thing.geometry.getAttribute("position").count) / 3;
    });
    expect(meshes).toBeLessThanOrEqual(10);
    expect(triangles).toBeLessThan(30000);
  });
});

describe("the shade the strap leaves on the board", () => {
  it("is there while the clasp is shut", () => {
    expect(strapShade(0)).toBe(1);
  });

  it("goes with the strap as it lifts, and is gone long before it has fallen", () => {
    expect(strapShade(0.1)).toBeLessThan(1);
    expect(strapShade(0.1)).toBeGreaterThan(strapShade(0.2));
    expect(strapShade(0.4)).toBe(0);
    expect(strapShade(1)).toBe(0);
  });
});
