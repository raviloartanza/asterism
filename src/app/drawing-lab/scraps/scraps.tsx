"use client";

/**
 * The scraps of paper on which the ready styles are shown, each with "Clear skies" set in its
 * style by the code that sets it on a page, foil and all. `npm run scraps` takes their
 * picture; the application shows that, and fetches no typeface for it.
 */
import { useEffect, useRef, useState } from "react";
import { newTextBox, textHeight } from "@/book/new";
import { READY_STYLES, type StyleId } from "@/book/styles";
import { inkOn, type TextBox } from "@/book/types";
import { pageColour } from "@/page/colours";
import { drawFoil } from "@/page/foil";
import { paintPaper, randomFrom } from "@/page/paper";
import { placed } from "@/page/text-metrics";
import { fontOf, loadTypeface } from "@/page/typefaces";
import { writeLines } from "@/page/write-lines";

/** A cell of the picture in CSS pixels, and the scrap within it: room is left for its shadow. */
const CELL = { width: 148, height: 84 };
const SCRAP = { width: 134, height: 68 };
const WORDS = "Clear skies";
/** Pixels of the picture to a CSS pixel: as sharp as the densest phone screen. */
const DENSITY = 3;

type Point = [number, number];

/**
 * The outline of each scrap, from its own seed: a sheet torn out by hand. Which sides are torn
 * and which cut differs from one to the next, so that no two are alike by their outline. A
 * corner that is turned down is cut off it.
 */
function outline(random: () => number, torn: readonly boolean[], turned = 0) {
  const { width: w, height: h } = SCRAP;
  const slack = () => (random() - 0.5) * 4;
  const corners: Point[] = [
    [slack(), slack()],
    [w + slack(), slack()],
    [w + slack(), h + slack()],
    [slack(), h + slack()],
  ];
  /** The points along each side, from one corner toward the next. */
  return corners.map(([x, y], side) => {
    const [nx, ny] = corners[(side + 1) % 4];
    const length = Math.hypot(nx - x, ny - y);
    const [ux, uy] = [(nx - x) / length, (ny - y) / length];
    const bow = (random() - 0.5) * (torn[side] ? 3 : 1);
    // A tear wanders slowly and frays finely; a cut edge only bows.
    let drift = 0;
    const from = side === 1 ? turned : 0;
    const to = side === 0 ? length - turned : length;
    const points: Point[] = [];
    for (let at = from; at < to; at += torn[side] ? 0.8 + random() * 1.4 : length / 4) {
      const t = at / length;
      drift = torn[side] ? drift * 0.86 + (random() - 0.5) * 0.9 : 0;
      const off = Math.sin(t * Math.PI) * bow + (at > from ? drift + (torn[side] ? (random() - 0.5) * 0.8 : 0) : 0);
      points.push([x + ux * at - uy * off, y + uy * at + ux * off]);
    }
    if (side === 0 && turned) points.push([x + ux * to, y + uy * to]);
    return points;
  });
}

const trace = (context: CanvasRenderingContext2D, points: Point[]) => {
  context.beginPath();
  points.forEach(([x, y], at) => context[at ? "lineTo" : "moveTo"](x, y));
  context.closePath();
};

type Detail = (context: CanvasRenderingContext2D, random: () => number) => void;

/** How far along its two sides the turned corner reaches. */
const TURNED = 15;

/** What each scrap has of its own to be found: a mark of the hands it passed through. */
const DETAILS: Record<StyleId, { torn: readonly boolean[]; lean: number; turned?: number; under?: Detail; over?: Detail }> = {
  // Crumbs of the gilder's leaf left behind near a corner.
  "gold-title": {
    torn: [false, false, true, false],
    lean: -0.7,
    over: (context, random) => {
      for (let i = 0; i < 16; i++) {
        context.fillStyle = pageColour(i % 3 ? "gold" : "brass");
        context.globalAlpha = 0.7 + random() * 0.3;
        const [x, y] = [SCRAP.width - 22 + random() ** 2 * 15, SCRAP.height - 16 + random() * 8];
        trace(context, [[x, y], [x + 0.6 + random() * 2.4, y + random()], [x + random() * 1.6, y + 0.8 + random() * 1.6]]);
        context.fill();
      }
    },
  },
  // The signature mark a binder sets at a chapter's foot.
  chapter: {
    torn: [false, true, false, false],
    lean: 0.6,
    over: (context) => {
      context.fillStyle = pageColour("black");
      context.globalAlpha = 0.55;
      context.font = "italic 7px serif";
      context.fillText("iij.", SCRAP.width - 21, SCRAP.height - 7);
    },
  },
  // A dotted way crossing a corner, ending in a small cross, as on a chart.
  "map-note": {
    torn: [true, false, true, false],
    lean: -1.4,
    under: (context) => {
      context.strokeStyle = pageColour("rubric");
      context.globalAlpha = 0.6;
      context.lineWidth = 0.9;
      context.setLineDash([2.4, 2.2]);
      context.beginPath();
      context.moveTo(-2, SCRAP.height - 9);
      context.bezierCurveTo(20, SCRAP.height - 22, 40, SCRAP.height - 1, 63, SCRAP.height - 10);
      context.stroke();
      context.setLineDash([]);
      context.lineWidth = 1.2;
      context.beginPath();
      context.moveTo(66, SCRAP.height - 14);
      context.lineTo(71.5, SCRAP.height - 8.5);
      context.moveTo(71.5, SCRAP.height - 14);
      context.lineTo(66, SCRAP.height - 8.5);
      context.stroke();
    },
  },
  // Ruled by hand in pencil, the line not quite straight.
  handwriting: {
    torn: [false, false, false, true],
    lean: 1.1,
    under: (context, random) => {
      context.strokeStyle = pageColour("dusk");
      context.globalAlpha = 0.34;
      context.lineWidth = 0.7;
      context.beginPath();
      context.moveTo(11, 47);
      for (let x = 11; x <= SCRAP.width - 10; x += 7) context.lineTo(x, 47 + (random() - 0.5) * 0.7 + x * 0.006);
      context.stroke();
    },
  },
  // Folded once to go in an envelope: the two halves catch the light unlike, at a crease.
  letter: {
    torn: [false, false, false, false],
    lean: -0.9,
    over: (context) => {
      const at = SCRAP.width * 0.64;
      context.translate(at, SCRAP.height / 2);
      context.rotate(0.035);
      for (const [from, to, colour, alpha] of [[-26, 0, "white", 0.3], [0, 30, "black", 0.11]] as const) {
        const fade = context.createLinearGradient(from, 0, to, 0);
        const full = from < 0 ? 1 : 0;
        fade.addColorStop(full, pageColour(colour));
        fade.addColorStop(1 - full, "transparent");
        context.globalAlpha = alpha;
        context.fillStyle = fade;
        context.fillRect(from, -SCRAP.height, to - from, SCRAP.height * 2);
      }
      context.globalAlpha = 0.13;
      context.fillStyle = pageColour("black");
      context.fillRect(0, -SCRAP.height, 0.5, SCRAP.height * 2);
    },
  },
  // Still held by its pin: a small brass head, lit from the upper left.
  typed: {
    torn: [true, false, false, false],
    lean: 0.5,
    over: (context) => {
      const [x, y] = [SCRAP.width / 2 + 4, 9];
      context.fillStyle = pageColour("black");
      context.globalAlpha = 0.28;
      context.beginPath();
      context.ellipse(x + 1.8, y + 2.6, 3.6, 3, 0.6, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      const head = context.createRadialGradient(x - 1.2, y - 1.4, 0.3, x, y, 3.6);
      head.addColorStop(0, pageColour("gold-day"));
      head.addColorStop(0.45, pageColour("brass"));
      head.addColorStop(1, pageColour("ochre-deep"));
      context.fillStyle = head;
      context.beginPath();
      context.arc(x, y, 3.4, 0, Math.PI * 2);
      context.fill();
    },
  },
  // Where the marker was tried out first: a quick loop or two at the foot.
  marker: {
    torn: [false, true, false, true],
    lean: -0.5,
    under: (context) => {
      context.strokeStyle = pageColour("midnight");
      context.lineCap = "round";
      context.lineJoin = "round";
      context.globalAlpha = 0.82;
      context.lineWidth = 1.7;
      context.beginPath();
      // Three loops running on, each a little smaller and higher than the one before.
      for (let turn = 0; turn <= Math.PI * 6.6; turn += 0.2) {
        const round = 4.2 - turn * 0.07;
        const x = 11 + turn * 1.35 - Math.sin(turn) * round;
        const y = SCRAP.height - 9.5 - turn * 0.12 + Math.cos(turn) * round;
        context[turn ? "lineTo" : "moveTo"](x, y);
      }
      context.stroke();
    },
  },
  // The corner turned down, its underside showing.
  plain: {
    torn: [false, false, false, false],
    lean: 0.9,
    turned: TURNED,
    over: (context) => {
      const { width: w } = SCRAP;
      const flap: Point[] = [[w - TURNED, 0], [w - TURNED + 1.2, TURNED - 1], [w, TURNED]];
      context.save();
      context.shadowColor = "rgb(0 0 0 / 0.3)";
      context.shadowBlur = 3 * DENSITY;
      context.shadowOffsetX = -0.8 * DENSITY;
      context.shadowOffsetY = 1.4 * DENSITY;
      const under = context.createLinearGradient(w - TURNED, TURNED, w - TURNED / 2, TURNED / 2);
      under.addColorStop(0, pageColour("paper-cream-glint"));
      under.addColorStop(1, pageColour("paper-cream"));
      context.fillStyle = under;
      trace(context, flap);
      context.fill();
      context.restore();
    },
  },
};

async function paintScrap(canvas: HTMLCanvasElement, id: StyleId) {
  const { look } = READY_STYLES.find((style) => style.id === id)!;
  const { torn, lean, turned, under, over } = DETAILS[id];
  const box: TextBox = newTextBox({ ...look, id: `scrap ${id}`, x: 0, y: 0, width: 2000, text: WORDS, lines: [WORDS], align: "centre" });
  await loadTypeface(box);
  canvas.width = CELL.width * DENSITY;
  canvas.height = CELL.height * DENSITY;
  const context = canvas.getContext("2d")!;
  const random = randomFrom(id);
  const sides = outline(random, torn, turned);
  const points = sides.flat();
  context.scale(DENSITY, DENSITY);
  context.translate(CELL.width / 2, CELL.height / 2);
  context.rotate((lean * Math.PI) / 180);
  context.translate(-SCRAP.width / 2, -SCRAP.height / 2);

  // It lies on the plate: a soft shade below and to the right, the light from the upper left.
  context.save();
  context.shadowColor = `rgb(0 0 0 / 0.34)`;
  context.shadowBlur = 6 * DENSITY;
  context.shadowOffsetX = 1.2 * DENSITY;
  context.shadowOffsetY = 2.6 * DENSITY;
  context.fillStyle = pageColour("paper-cream-glint");
  trace(context, points);
  context.fill();
  context.restore();

  context.save();
  trace(context, points);
  context.clip();
  context.save();
  // A piece of the cream paper itself, its grain at the size a page shows it.
  context.scale(0.42, 0.42);
  context.translate(-((random() * 500) | 0), -((random() * 900) | 0));
  paintPaper(context, { kind: "plain", tone: "cream" }, id);
  context.restore();
  context.save();
  under?.(context, random);
  context.restore();

  // Large where the style is large, so that they differ as they will on a page, and never past
  // the scrap.
  const wide = placed({ text: WORDS, x: 0, baseline: 0, anchor: "start" }, box, fontOf(box)).width;
  const scale = Math.min(Math.min(27, Math.max(17, box.size * 0.34)) / box.size, (SCRAP.width - 18) / wide);
  context.save();
  context.translate(SCRAP.width / 2, SCRAP.height / 2);
  context.scale(scale, scale);
  const sized = { ...box, width: wide, height: textHeight(box) };
  context.translate(-sized.width / 2, -sized.height / 2);
  if (sized.finish === "ink") {
    context.fillStyle = pageColour(inkOn(sized.colour, "cream"));
    writeLines(context, sized);
  } else drawFoil(context, sized, sized.finish, "cream");
  context.restore();
  context.save();
  over?.(context, random);
  context.restore();
  context.restore();

  // The fibres of a torn side, standing light past the print, unevenly.
  context.lineCap = "round";
  context.strokeStyle = pageColour("paper-cream-glint");
  sides.forEach((side, at) => {
    if (!torn[at]) return;
    side.slice(1).forEach(([x, y], step) => {
      const [px, py] = side[step];
      context.globalAlpha = 0.35 + random() * 0.6;
      context.lineWidth = 0.3 + random() ** 2 * 1.3;
      context.beginPath();
      context.moveTo(px, py);
      context.lineTo(x, y);
      context.stroke();
    });
  });
}

export function Scraps() {
  const list = useRef<HTMLOListElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.all([...list.current!.querySelectorAll("canvas")].map((canvas) => paintScrap(canvas, canvas.dataset.style as StyleId))).then(
      () => setReady(true),
    );
  }, []);
  return (
    <ol ref={list} data-scraps data-ready={ready} style={{ width: CELL.width }}>
      {READY_STYLES.map(({ id }) => (
        <li key={id} style={{ height: CELL.height }}>
          <canvas data-style={id} style={{ width: CELL.width, height: CELL.height, display: "block" }} />
        </li>
      ))}
    </ol>
  );
}
