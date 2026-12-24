import { describe, expect, it } from "vitest";
import { Box3, Color, Mesh, MeshBasicNodeMaterial, Vector3, type Object3D } from "three/webgpu";
import { buildRoom, finish } from "./build";
import { drawRoom } from "./drawing";
import { framingFor } from "./framing";

const room = drawRoom(framingFor({ width: 1440, height: 900 }));
const made = () => {
  const material = new MeshBasicNodeMaterial();
  return finish(
    buildRoom(room, {
      card: material,
      shade: material,
      halo: material,
      paint: (_, night) => new Color(night ? 0x101020 : 0xf0e0d0),
      eases: { pop: (t) => t, open: (t) => t },
    }),
  );
};

const meshes = (object: Object3D) => {
  const found: Mesh[] = [];
  object.traverse((child) => void (child instanceof Mesh && found.push(child)));
  return found;
};

describe("the room cut from its drawing", () => {
  it("has a hinge for every crease, each under the one it hangs on", () => {
    const model = made();
    for (const [name, hinge] of Object.entries(room.hinges)) {
      const object = model.group.getObjectByName(name)!;
      expect(object, name).toBeTruthy();
      expect(object.parent?.name, name).toBe(hinge.parent ?? "room");
    }
  });

  it("spends its triangles where a curve shows, not on every rounded corner", () => {
    // With every curve as finely cut as the window's arch, the cards came to over 100,000.
    const triangles = meshes(made().group)
      .filter((mesh) => mesh.userData.kind === "card")
      .reduce((sum, mesh) => sum + (mesh.geometry.index?.count ?? mesh.geometry.getAttribute("position").count) / 3, 0);
    expect(triangles).toBeLessThan(65_000);
  });

  it("cuts card that carries its paint by day and by night, and its lamplight", () => {
    for (const mesh of meshes(made().group).filter((mesh) => mesh.userData.kind === "card")) {
      for (const attribute of ["position", "normal", "uv", "dayPaint", "nightPaint", "glow"]) {
        expect(mesh.geometry.getAttribute(attribute), attribute).toBeTruthy();
      }
    }
  });

  it("stands in place at the end of the opening, where the drawing puts it", () => {
    const model = made();
    model.pose(1, 0, 0);
    model.group.updateMatrixWorld(true);
    const shelf = new Box3();
    for (const mesh of meshes(model.group.getObjectByName("shelf")!)) {
      if (mesh.userData.kind === "card") shelf.expandByObject(mesh);
    }
    // 300 wide, its crest at 268 above the floor, its front face at 92.
    expect(shelf.max.x).toBeCloseTo(1.58, 1);
    expect(shelf.min.x).toBeCloseTo(-1.58, 1);
    expect(shelf.max.y).toBeCloseTo(2.67, 1);
    expect(model.group.getObjectByName("shelf")!.rotation.x).toBe(0);
  });

  it("is folded away before the opening, and only what has begun to move shows", () => {
    const model = made();
    model.pose(0, 0, 0);
    for (const name of ["floor", "wallMid", "shelf", "lamp", "pot"]) {
      expect(model.group.getObjectByName(name)!.visible, name).toBe(false);
    }
    model.pose(0.5, 0, 0);
    expect(model.group.getObjectByName("wallMid")!.visible).toBe(true);
    expect(model.group.getObjectByName("shelf")!.visible).toBe(false);
  });

  it("folds back as it unfolded", () => {
    const model = made();
    const turns = () => Object.keys(room.hinges).map((name) => model.group.getObjectByName(name)!.rotation.toArray().slice(0, 3));
    model.pose(0.3, 0, 0);
    const before = turns();
    model.pose(1, 0, 0);
    model.pose(0.3, 0, 0);
    expect(turns()).toEqual(before);
  });

  it("changes the sky sheet by night, and brings the moon down", () => {
    const model = made();
    const at = (name: string) => model.group.getObjectByName(name)!.getWorldPosition(new Vector3()).y;
    model.pose(1, 0, 0);
    model.group.updateMatrixWorld(true);
    const [sky, moon] = [at("daySky"), at("moon")];
    model.pose(1, 1, 0);
    model.group.updateMatrixWorld(true);
    expect(at("daySky")).toBeLessThan(sky - 1);
    expect(at("moon")).toBeLessThan(moon - 1);
  });

  it("sways what hangs only while idling", () => {
    const model = made();
    const lamp = () => model.group.getObjectByName("lamp")!.rotation.z;
    model.pose(1, 0, 0);
    expect(lamp()).toBe(0);
    model.pose(1, 0, 1.3);
    expect(lamp()).not.toBe(0);
  });

  it("leaves out the small pieces on a slow device", () => {
    const model = made();
    const shown = () => meshes(model.group).filter((mesh) => mesh.visible).length;
    const all = shown();
    model.small(false);
    expect(shown()).toBeLessThan(all);
  });
});
