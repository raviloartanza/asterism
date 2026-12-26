/**
 * The opening and the closing of the book, in the open book's stage: the shut book lent to it,
 * the two leaves that lift with the cover, the light from between the pages, the flecks of
 * leaf, and the camera that goes from where the shut book is seen to straight down
 * (docs/ARCHITECTURE.md, "Motion"). It is stood at a moment of the timeline (opening.ts);
 * nothing is made while it plays.
 */
import {
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  CanvasTexture,
  Vector3,
  Vector2,
  type Object3D,
} from "three/webgpu";
import { color } from "three/tsl";
import { CLOSED_BOOK } from "@/book/closed-book";
import type { Constellation, Point } from "@/book/constellation";
import { gildingPath, headAt, type GildingPath } from "@/book/gilding";
import { PAGE_WIDTH } from "@/book/types";
import { BOARD_TOP, endpaperUv, HEIGHT, reachOf, TURNED_IN } from "./binding";
import { CLOSED_Z, type ClosedStage } from "./closed";
import { foldFor, newFold, pathAt, type Sheet, type Target } from "./curl";
import { createFlecks, fleckPose, onCover } from "./flecks";
import { aim, between, closedFraming, framing, openFraming, spread } from "./framing";
import { glowSheets } from "./light";
import { paperPage } from "./materials";
import type { Lent, View } from "./open";
import type { Moment } from "./opening";
import { sheetMesh } from "./sheet";
import { colourOf } from "./tokens";
import { BOOK } from "./view";

/** The pictures of the two leaves that lift with the cover (src/page/leaf-pictures.ts). */
export type Lifted = {
  first: { front: HTMLCanvasElement; back: HTMLCanvasElement };
  second: { front: HTMLCanvasElement; back: HTMLCanvasElement };
  /** What lies on the right while the second leaf is up. */
  under: HTMLCanvasElement;
};

export type MovementView = View & {
  leaves: Lifted;
  /** The star chart the endpapers are printed with. */
  chart: HTMLCanvasElement;
  /** Where the shut book stands on the page. */
  frame: HTMLElement;
  /** The figure the wave runs over, or none where the book has its gold already. */
  gilding: { figure: Constellation; wave: HTMLCanvasElement } | null;
};

/** A passing leaf is drawn coarser than a page turned by hand. */
const LEAF: [number, number] = [44, 30];
/** How far over the pages each leaf lies flat, the first on top. */
const LAID = [0.0009, 0.0005];
const BOARD_FROM = CLOSED_BOOK.spine.joint[1] / PAGE_WIDTH - 0.002;

/** `gilding` is how long the wave takes, in milliseconds. */
export function createMovement(closed: ClosedStage, open: Lent, gilding: number) {
  const { stage, camera, binding, table, fibre, exact, lamp, pictureOf } = open;
  const laptop = window.innerWidth >= 1024;

  // ——— The leaves ———

  const blank = document.createElement("canvas");
  blank.width = blank.height = 2;
  const leaves = [0, 1].map((leaf) => {
    const front = paperPage({ picture: pictureOf(blank), normals: fibre, exact, face: "front" });
    const back = paperPage({ picture: pictureOf(blank), normals: fibre, exact, face: "back" });
    const mesh = sheetMesh(front.material, back.material, LEAF);
    for (const face of mesh.faces) {
      face.position.set(0, -HEIGHT / 2, LAID[leaf]);
      face.visible = false;
      stage.add(face);
    }
    return { front, back, mesh, bent: -1 };
  });

  // ——— The inside of the cover, printed as the open book's endpapers are ———

  const inside = new Mesh(new PlaneGeometry(1, 1), binding.endpaper);
  inside.visible = false;
  inside.receiveShadow = true;
  closed.cover.add(inside);
  let insideFor = -1;
  /** Over the inside of the front board, turned in from its three outer edges, to lie as the left endpaper does once over. */
  const layInside = (gutter: number) => {
    if (insideFor === gutter) return;
    insideFor = gutter;
    const [from, to] = [BOARD_FROM + 0.004, BOOK.width - TURNED_IN];
    const half = BOARD_TOP - TURNED_IN;
    const geometry = new PlaneGeometry(to - from, 2 * half);
    geometry.rotateY(Math.PI);
    geometry.translate((from + to) / 2, 0, -BOOK.board - 0.0004);
    const at = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const spot = new Vector2();
    for (let i = 0; i < at.count; i++) {
      endpaperUv(-at.getX(i), at.getY(i), -1, reachOf(gutter), spot);
      uv.setXY(i, spot.x, spot.y);
    }
    // The cover's parts are placed from its hinge.
    geometry.translate(-closed.hinge.x, 0, -closed.hinge.z);
    inside.geometry.dispose();
    inside.geometry = geometry;
  };

  let chart: { picture: HTMLCanvasElement; texture: CanvasTexture } | null = null;
  const print = (picture: HTMLCanvasElement) => {
    if (chart?.picture === picture) return chart.texture;
    chart?.texture.dispose();
    const texture = new CanvasTexture(picture);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    chart = { picture, texture };
    binding.print(texture);
    return texture;
  };

  // ——— The light, and the flecks ———

  const sheets = glowSheets(laptop);
  stage.add(...sheets.meshes);

  const count = window.innerWidth < 768 ? 24 : 60;
  // A scrap of leaf, torn not cut.
  const scrap = new PlaneGeometry(0.014, 0.01);
  const corners = scrap.getAttribute("position");
  corners.setXY(0, -0.0078, 0.0042);
  corners.setXY(3, 0.0046, -0.0062);
  const leafGold = new MeshStandardNodeMaterial({ metalness: 1, roughness: 0.26, side: DoubleSide });
  const gold = colourOf("gold");
  leafGold.colorNode = color(gold);
  // Some of its own light, so that one seen edge on to the room is still gold and not black.
  leafGold.emissiveNode = color(gold.clone().multiplyScalar(0.22));
  closed.lighten(leafGold);
  const flying = new InstancedMesh(scrap, leafGold, count);
  flying.frustumCulled = false;
  flying.visible = false;
  stage.add(flying);
  const pose = fleckPose();
  const [placed, turned, sized, spot, axis] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3(), new Vector3()];

  // ——— What a view brings ———

  let view: MovementView | null = null;
  let path: GildingPath | null = null;
  let flecks: ReturnType<typeof createFlecks> | null = null;
  const [wide, straight, now, small] = [framing(), framing(), framing(), framing()];
  const shape: Sheet = { width: 1, height: HEIGHT, gutter: 0.008 };
  const fold = newFold();
  const corner: Target = { x: 0, y: 0 };
  const head: Point = { x: 0, y: 0 };
  const onBoard: Point = { x: 0, y: 0 };

  const bend = (leaf: (typeof leaves)[number], progress: number) => {
    if (leaf.bent === progress) return;
    leaf.bent = progress;
    leaf.mesh.bend(shape, foldFor(shape, 0, pathAt(shape, 0, progress, corner), fold));
  };

  const show = (leaf: (typeof leaves)[number], visible: boolean) => {
    for (const face of leaf.mesh.faces) face.visible = visible;
  };

  return {
    /** Lays out the movement for this view; the closed book is not yet lent. */
    set(next: MovementView) {
      view = next;
      const { layout } = next;
      const box = next.frame.getBoundingClientRect();
      closedFraming(small);
      small.z += CLOSED_Z;
      small.plane += CLOSED_Z;
      spread(small, box, { width: layout.viewport.width, height: layout.viewport.height }, wide);
      openFraming(layout, straight);
      shape.gutter = (layout.gutter * layout.viewport.dpr) / layout.page.width;
      layInside(shape.gutter);
      print(next.chart);
      const pictures = [next.leaves.first, next.leaves.second];
      leaves.forEach((leaf, i) => {
        leaf.front.sample.value = pictureOf(pictures[i].front);
        leaf.back.sample.value = pictureOf(pictures[i].back);
        leaf.bent = -1;
        bend(leaf, 0);
      });
      pictureOf(next.leaves.under);
      path = next.gilding && gildingPath(next.gilding.figure);
      flecks = next.gilding && createFlecks(next.gilding.figure, count, gilding);
      closed.waveMap(next.gilding?.wave ?? null);
    },

    /** Every picture the movement shows that the graphics card has to have first. */
    textures() {
      if (!view) return [];
      const { leaves: lifted, pages } = view;
      const of = [lifted.first.front, lifted.first.back, lifted.second.front, lifted.second.back, lifted.under, pages.left, pages.right];
      return [...of.flatMap((picture) => (picture ? [pictureOf(picture)] : [])), chart!.texture, ...closed.textures()];
    },

    /** Everything of its own that has a program to be built. */
    meshes(): Object3D[] {
      return [...leaves.flatMap(({ mesh }) => mesh.faces), inside, flying, ...sheets.meshes];
    },

    /** The shut book comes over, and its pages wait under its cover. */
    start() {
      closed.lift(stage);
    },

    /** Stands everything at a moment, `time` milliseconds from the first star. */
    pose(moment: Moment, time: number) {
      if (!view) return;
      const { layout, pages, leaves: lifted, read } = view;
      aim(camera, between(wide, straight, moment.camera, now));

      if (path) onCover(headAt(path, Math.min(1, moment.wave), head), onBoard);
      closed.pose(moment, time, onBoard, !!path);

      const opening = moment.cover > 0;
      const arrived = moment.camera >= 1;
      const stood = arrived ? 2 : moment.cover >= 1 ? 1 : 0;
      binding.group.visible = opening;
      binding.shape(shape.gutter, read);
      binding.stage(stood);
      closed.show(stood);
      binding.shade(moment.arrive);
      table.fade(moment.arrive);
      exact.value = moment.exact;
      inside.visible = opening && stood < 1;

      // Two pages: the first leaf goes over to the left, the second lifts and falls back.
      // One page: both lift and fall back.
      const two = layout.shown === 2;
      const landed = two && moment.turned >= 1;
      bend(leaves[0], two ? moment.turned : moment.lift * 1.25);
      bend(leaves[1], two ? moment.lift : moment.lift * 0.7);
      show(leaves[0], opening && !landed && !arrived);
      show(leaves[1], opening && !arrived);
      open.lay(
        two
          ? { left: landed ? pages.left : null, right: arrived ? pages.right : lifted.under }
          : { left: null, right: arrived ? pages.right : lifted.under },
      );

      sheets.set(moment.glow, lamp);
      binding.glow.value = moment.glow * 0.7;

      // Each fleck where the time has it.
      let any = false;
      if (flecks) {
        for (let i = 0; i < count; i++) {
          if (flecks.place(i, time, pose)) {
            any = true;
            turned.setFromAxisAngle(axis.set(pose.ax, pose.ay, pose.az), pose.angle);
            placed.compose(spot.set(pose.x, pose.y, pose.z + CLOSED_Z), turned, sized.setScalar(pose.scale));
          } else {
            placed.makeScale(0, 0, 0);
          }
          flying.setMatrixAt(i, placed);
        }
        flying.instanceMatrix.needsUpdate = true;
      }
      flying.visible = any;
    },

    /** Puts everything of the movement away: the open book at rest, the shut one at home. */
    end() {
      closed.show(0);
      closed.settle();
      binding.group.visible = true;
      binding.stage(2);
      binding.shade(1);
      table.fade(1);
      exact.value = 1;
      inside.visible = false;
      flying.visible = false;
      for (const leaf of leaves) show(leaf, false);
      sheets.set(0, lamp);
      binding.glow.value = 0;
      if (view) open.lay(view.pages);
    },

    theme: () => sheets.theme(),

    dispose() {
      for (const leaf of leaves) {
        leaf.mesh.dispose();
        leaf.front.material.dispose();
        leaf.back.material.dispose();
      }
      inside.geometry.dispose();
      chart?.texture.dispose();
      sheets.dispose();
      scrap.dispose();
      leafGold.dispose();
      flying.dispose();
    },
  };
}
