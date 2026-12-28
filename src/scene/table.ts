/**
 * The table the open book lies on by night. The page's own ground and the living sky show
 * there, so all that is drawn of it is the shade that falls on it. By day the book hangs in the
 * air, and there is none (DESIGN.md, Effects: Soft shadows).
 */
import { Mesh, PlaneGeometry, ShadowNodeMaterial, type Light } from "three/webgpu";
import { lights } from "three/tsl";
import { colourOf } from "./tokens";

const DEPTH = -0.056;
/** How much a shadow takes of the night's ground under it. */
const SHADE = 0.4;

/** `sun` is the one light whose shade it takes: the lamp in the gap is not one (light.ts). */
export function tableSheet(sun: Light) {
  const material = new ShadowNodeMaterial({ depthWrite: false });
  // A shadow-only surface takes all of another light's map as shade, also beyond its reach.
  material.lightsNode = lights([sun]);
  const strength = () => (document.documentElement.dataset.theme === "light" ? 0 : SHADE);
  let most = 0;
  let shown = 0;
  const geometry = new PlaneGeometry(24, 24);
  const mesh = new Mesh(geometry, material);
  const theme = () => {
    material.color.copy(colourOf("black"));
    most = strength();
    material.opacity = most * shown;
    mesh.visible = most > 0 && shown > 0;
  };
  mesh.position.z = DEPTH;
  mesh.receiveShadow = true;
  // Behind everything that is clear, or the shade on it would be drawn over by it.
  mesh.renderOrder = -1;
  theme();

  return {
    mesh,
    /** How much of the table is there, 0 to 1. */
    fade(amount: number) {
      shown = amount;
      material.opacity = most * amount;
      mesh.visible = most > 0 && amount > 0;
    },
    /** The shade takes the theme mode's strength. */
    theme,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
