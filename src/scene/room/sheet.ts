/**
 * The folded sheet of the first paint, in the room: the very pictures of its layers
 * (scripts/render-sheet.mts), laid where the drawing stands on the page. The front leaf
 * swings open like the cover of a book, and then the whole sheet tips back and lies down
 * as the middle of the floor, which the rest is unfolded over.
 */
import { BackSide, FrontSide, Group, Mesh, PlaneGeometry, type Texture, type UniformNode } from "three/webgpu";
import { uniform } from "three/tsl";
import { SHEET } from "./framing";
import { pictureMaterial, pictureSettings, type Night } from "./materials";
import type { Ease } from "./motion";
import { MOVES, unfolded } from "./opening";

export const SHEET_LAYERS = ["back", "inside", "cover", "flap"] as const;
export type SheetLayer = (typeof SHEET_LAYERS)[number];

/** As scripts/render-sheet.mts takes them: the drawing's box and the margin round it. */
const BOX = { width: 440, height: 560, margin: 60, fold: 45 };
const UNIT = SHEET.height / SHEET.drawn.height;
const CENTRE = (SHEET.drawn.foot - BOX.height / 2) * UNIT;

export const sheetAddress = (layer: SheetLayer, night: boolean) =>
  `/room/sheet-${layer}-${night ? "dark" : "light"}.webp`;

export function sheetLeaves(night: Night, placeholder: Texture, eases: { open: Ease }) {
  const light: UniformNode<"float", number> = uniform(0);
  const geometry = new PlaneGeometry((BOX.width + 2 * BOX.margin) * UNIT, (BOX.height + 2 * BOX.margin) * UNIT);

  const tip = new Group();
  tip.position.set(0, SHEET.base, SHEET.z);
  const swing = new Group();
  swing.position.set((BOX.fold - BOX.width / 2) * UNIT, 0, 0.006);
  tip.add(swing);

  const leaves = SHEET_LAYERS.map((layer, i) => {
    const { material, byDay, byNight } = pictureMaterial(placeholder, placeholder, night, light);
    material.side = layer === "flap" ? BackSide : FrontSide;
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = i - 4;
    mesh.position.set(0, CENTRE, 0);
    if (layer === "cover" || layer === "flap") {
      mesh.position.x = -swing.position.x;
      swing.add(mesh);
    } else {
      mesh.position.z = layer === "inside" ? 0.002 : 0;
      tip.add(mesh);
    }
    return { layer, material, byDay, byNight, mesh };
  });

  return {
    group: tip,

    /** Gives a layer its picture by day or by night. */
    picture(layer: SheetLayer, dark: boolean, map: Texture) {
      const leaf = leaves.find((each) => each.layer === layer)!;
      (dark ? leaf.byNight : leaf.byDay).value = pictureSettings(map);
    },

    pose(p: number) {
      tip.visible = p < MOVES.floorFront.to;
      // The room's light comes on the sheet as it begins to move.
      light.value = Math.min(1, p / 0.08);
      swing.rotation.y = -Math.PI * unfolded("cover", p, eases.open, eases.open);
      tip.rotation.x = (-Math.PI / 2) * unfolded("sheet", p, eases.open, eases.open);
    },

    dispose() {
      geometry.dispose();
      for (const { material, byDay, byNight } of leaves) {
        material.dispose();
        byDay.value.dispose();
        byNight.value.dispose();
      }
      tip.removeFromParent();
    },
  };
}
