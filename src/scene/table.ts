/** The paper table an open book lies on: a sheet in the theme mode's surface, under it all. */
import { Mesh, PlaneGeometry, type DataTexture } from "three/webgpu";
import { uniform } from "three/tsl";
import { sheetPicture } from "./books/kit";
import { card } from "./materials";
import { colourOf } from "./tokens";

const DEPTH = -0.056;

export function tableSheet(fibre: DataTexture) {
  // Its fibre is as fine as a page's, however wide it is.
  const picture = () => {
    const map = sheetPicture(colourOf, "surface-dim", 77);
    map.repeat.set(16, 16);
    return map;
  };
  let map = picture();
  const grain = fibre.clone();
  grain.repeat.set(30, 30);
  grain.needsUpdate = true;
  const showing = uniform(1);
  const material = card({ map, normals: grain, relief: 0.3, opacity: showing });
  const geometry = new PlaneGeometry(24, 24);
  const mesh = new Mesh(geometry, material);
  mesh.position.z = DEPTH;
  mesh.receiveShadow = true;
  // Behind everything that is clear, or the shade on it would be drawn over by it.
  mesh.renderOrder = -1;

  return {
    mesh,
    /** 0 unseen, the room behind it showing, to 1 laid. */
    laid(amount: number) {
      showing.value = amount;
      mesh.visible = amount > 0;
    },
    /** The table takes the theme mode's surface. */
    theme() {
      map.dispose();
      map = picture();
      material.map = map;
      material.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      map.dispose();
      grain.dispose();
    },
  };
}
