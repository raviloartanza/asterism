/** The paper table the open book lies on: a sheet in the theme mode's surface, under it all. */
import { Mesh, PlaneGeometry, type DataTexture } from "three/webgpu";
import { uniform } from "three/tsl";
import { card } from "./materials";
import { sheetPicture } from "./textures";
import { colourOf } from "./tokens";

const DEPTH = -0.056;

export function tableSheet(fibre: DataTexture) {
  // Its fibre is as fine as a page's, however wide it is.
  const picture = () => {
    // Its fibres only just show: a plain plate, not a speckled one.
    const map = sheetPicture(colourOf, "surface-dim", 77, 0.4);
    map.repeat.set(16, 16);
    return map;
  };
  let map = picture();
  const grain = fibre.clone();
  grain.repeat.set(30, 30);
  grain.needsUpdate = true;
  const material = card({ map, normals: grain, relief: 0.3 });
  // The same sheet while it comes: a material of its own, so that the one at rest stays solid.
  const shown = uniform(0);
  const fading = card({ map, normals: grain, relief: 0.3, opacity: shown });
  // What lies deeper than the table is still seen through it while it is thin.
  fading.depthWrite = false;
  const geometry = new PlaneGeometry(24, 24);
  const mesh = new Mesh(geometry, material);
  mesh.position.z = DEPTH;
  mesh.receiveShadow = true;
  // Behind everything that is clear, or the shade on it would be drawn over by it.
  mesh.renderOrder = -1;

  return {
    mesh,
    /** How much of the table is there, 0 to 1. */
    fade(amount: number) {
      shown.value = amount;
      mesh.material = amount < 1 ? fading : material;
      mesh.visible = amount > 0;
    },
    /** The table takes the theme mode's surface. */
    theme() {
      map.dispose();
      map = picture();
      material.map = fading.map = map;
      material.needsUpdate = fading.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      fading.dispose();
      map.dispose();
      grain.dispose();
    },
  };
}
