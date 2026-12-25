/**
 * The two leaves the air lifts as the cover swings over (DESIGN.md, Effects: Cover open). They
 * are the book's own pages: the one that lies on top, and the one under it, each with its
 * other side. While both lie flat they are out of sight and the resting page shows the top one.
 */
import type { DataTexture, Texture } from "three/webgpu";
import type { Leaves } from "@/book/open-book";
import { foldFor, newFold, pathAt, type Sheet, type Target } from "./curl";
import { paperPage, punchedStrip, type exactness } from "./materials";
import { punchedSheet } from "./sheet";

/** The pictures of those pages, as `drawPage` draws them; the top one the very one that rests. */
export type LeafPictures = Leaves<HTMLCanvasElement>;

/**
 * When each leaf is up, as shares of the cover's movement, and how far over it goes. The under
 * one goes within the time of the upper one and not as far, so that it never comes through it.
 */
const LEAVES = [
  { from: 0.36, to: 0.96, high: 0.3 },
  { from: 0.42, to: 0.9, high: 0.18 },
];
/** Less than this, and a leaf lies flat. */
const FLAT = 0.004;

/** How far over `leaf` is at `t` of the cover's movement: 0 lying flat. */
export function liftOf(t: number, leaf: number) {
  const { from, to, high } = LEAVES[leaf];
  return t <= from || t >= to ? 0 : Math.sin((Math.PI * (t - from)) / (to - from)) * high;
}

export function liftedLeaves({
  normals,
  exact,
  blank,
  textureOf,
}: {
  normals: Texture | DataTexture;
  exact: ReturnType<typeof exactness>;
  /** What a leaf holds when it has no page. */
  blank: HTMLCanvasElement;
  textureOf: (picture: HTMLCanvasElement) => Texture;
}) {
  const leaves = LEAVES.map(() => {
    const faces = ["front", "back"] as const;
    const [over, below] = faces.map((face) => paperPage({ picture: textureOf(blank), normals, exact, face }));
    const strips = [over, below].map((page, i) => punchedStrip(page, { holes: textureOf(blank), normals, exact, face: faces[i] }));
    const sheet = punchedSheet([over.material, below.material], [strips[0].material, strips[1].material]);
    for (const face of sheet.faces) face.visible = false;
    return {
      ...sheet,
      samples: [over.sample, below.sample],
      holes: strips.map((strip) => strip.holes),
      materials: [over.material, below.material, ...strips.map((strip) => strip.material)],
    };
  });
  let pictures: LeafPictures | null = null;
  const fold = newFold();
  const path: Target = { x: 0, y: 0 };

  return {
    leaves,

    /** The strip beside each leaf of a book on a wire, and its holes; none for any other. */
    punch(width: number, picture: Texture) {
      for (const leaf of leaves) {
        leaf.punch(width);
        for (const holes of leaf.holes) holes.value = picture;
      }
    },

    /** The pictures for the movement about to run; null lets go of them. */
    take(next: LeafPictures | null) {
      pictures = next;
      const sides = next ? [[next.over, next.back], [next.below, next.underside]] : [[], []];
      leaves.forEach(({ faces, samples }, i) => {
        samples.forEach((sample, side) => (sample.value = textureOf(sides[i][side] ?? blank)));
        for (const face of faces) face.visible = false;
      });
    },

    /**
     * Puts the leaves where they are at `t`, over a page lying at `z`. Answers with what the
     * resting page is to show meanwhile: a picture, nothing (null), or, without pages to lift,
     * whatever it shows already (undefined).
     */
    pose(t: number, shape: Sheet, z: number) {
      if (!pictures) return undefined;
      const lifting = liftOf(t, 0) > FLAT;
      leaves.forEach(({ faces, bend }, i) => {
        // Flat, the under leaf lies below the upper one, ready, so that nothing shows through.
        const shown = lifting && (i === 0 || pictures!.below !== null);
        for (const face of faces) face.visible = shown;
        if (!shown) return;
        pathAt(shape, 0, liftOf(t, i), path);
        bend(shape, foldFor(shape, 0, path, fold));
        for (const face of faces) {
          face.position.y = -shape.height / 2;
          face.position.z = z + 0.0012 * (2 - i);
        }
      });
      return lifting ? pictures.under : pictures.over;
    },

    dispose() {
      for (const { dispose, materials } of leaves) {
        dispose();
        materials.forEach((material) => material.dispose());
      }
    },
  };
}
