import { Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3 } from "three/webgpu";
import { describe, expect, it } from "vitest";
import { gather } from "./kit";

describe("the meshes of one part", () => {
  const [thread, hole] = [new MeshBasicNodeMaterial(), new MeshBasicNodeMaterial()];
  const plane = new PlaneGeometry(1, 1);

  function part() {
    const group = new Group();
    const add = (material: MeshBasicNodeMaterial, x: number) => {
      const mesh = new Mesh(plane, material);
      mesh.position.x = x;
      group.add(mesh);
      return mesh;
    };
    add(thread, 0).castShadow = true;
    // Turned over, as a band's winding at the foot is its winding at the head.
    add(thread, 3).scale.y = -1;
    add(hole, 6);
    return group;
  }

  it("are drawn at once for each material, each where it stood", () => {
    const group = part();
    const { meshes } = gather(group);
    expect(meshes).toHaveLength(2);
    expect(group.children).toEqual(meshes);
    const sewn = meshes.find((mesh) => mesh.material === thread)!;
    const position = sewn.geometry.getAttribute("position");
    expect(position.count).toBe(12);
    const across = Array.from({ length: position.count }, (_, i) => position.getX(i));
    expect([Math.min(...across), Math.max(...across)]).toEqual([-0.5, 3.5]);
    expect([sewn.castShadow, meshes.find((mesh) => mesh.material === hole)!.castShadow]).toEqual([true, false]);
  });

  it("keep their faces toward their normals, a mirrored one's too", () => {
    const sewn = gather(part()).meshes.find((mesh) => mesh.material === thread)!;
    const position = sewn.geometry.getAttribute("position");
    const normal = sewn.geometry.getAttribute("normal");
    const [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1).sub(a);
      c.fromBufferAttribute(position, i + 2).sub(a);
      expect(b.cross(c).dot(n.fromBufferAttribute(normal, i))).toBeGreaterThan(0);
    }
  });
});
