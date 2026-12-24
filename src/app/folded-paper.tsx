/**
 * The first paint of the Opening: a sheet of card folded shut, with what is folded
 * inside it peeking out. Cut by hand as SVG paths, lit from the upper left, the window side.
 * Colours are the tokens of tokens.css, so the same drawing serves day and night.
 */

// Every face gets the same light: paler toward the window, deeper away from it.
const SHEEN = "url(#sheen)";

type CardProps = {
  d: string;
  /** A token name without `--color-`. */
  face: string;
  side: string;
  /** The token of its cut edge; white card takes the light's gradient instead. */
  cut?: string;
  /** How thick the card shows, in drawing units. */
  depth?: number;
};

/** One cut sheet: its thickness, its face with fibre and light, and its cut edge. */
function Card({ d, face, side, cut, depth = 2.4 }: CardProps) {
  return (
    <>
      <path
        d={d}
        transform={`translate(${depth * 0.55} ${depth})`}
        style={{ fill: `var(--color-${side})` }}
      />
      <path d={d} filter="url(#fibre)" style={{ fill: `var(--color-${face})` }} />
      <path
        d={d}
        fill={SHEEN}
        strokeWidth={1.2}
        stroke={cut ? undefined : "url(#cut)"}
        style={cut ? { stroke: `var(--color-${cut})` } : undefined}
      />
    </>
  );
}

/** A long pandan blade, folded along its midrib: one half takes the light. */
function Blade({ lit, shaded, rib }: { lit: string; shaded: string; rib: string }) {
  return (
    <g filter="url(#lift)">
      <Card d={shaded} face="paper-pandan-side" side="paper-pandan-side" cut="paper-pandan-lit" depth={1.8} />
      <Card d={lit} face="paper-pandan" side="paper-pandan-side" cut="paper-pandan-lit" depth={1.2} />
      <path d={rib} fill="none" strokeWidth={1.1} style={{ stroke: "var(--color-paper-pandan-lit)" }} />
    </g>
  );
}

const BACK_LEAF =
  "M70 96 C136 89 240 95 377 85 C382 194 382 372 386 514 C299 516 178 524 78 520 C73 408 69 236 70 96 Z";

const MIDDLE_LEAF =
  "M62 107 C133 103 238 100 366 97 C368 205 371 370 371 511 C280 510 160 516 68 514 C62 400 63 230 62 107 Z";

// Its left edge is the fold, rounded at both ends where the paper turns over.
const FRONT_LEAF =
  "M64 116 C132 109 252 112 353 105 C356 232 357 388 360 505 C262 504 156 510 66 509 C55 509 50 503 50 492 C47 380 44 240 45 132 C45 121 52 117 64 116 Z";

// The back of the front leaf's fold, which holds it to the leaves inside. The front leaf
// hides it until the Opening turns that leaf over.
const SPINE =
  "M48 134 C50 127 56 123 65 122 L82 123 L81 500 L64 501 C56 501 52 497 51 490 C49 380 46 240 48 134 Z";

// The bottom of the sheet, folded up so that its coloured side shows. A tongue on its
// upper edge tucks into a slot in the front leaf; the upper right corner is turned down.
const FLAP =
  "M49 377 C90 374.5 132 373.6 167 373.4 C169 366.6 170.6 360 173.4 353 C194 355.6 217 355.2 236.6 351.8 C239 358.6 241 365.4 243 372.6 C270 372 300 370.6 325 369.6 L359 403 C359 440 359.5 474 360 505 C262 504 156 510 66 509 C55 509 50 503 50 492 C49.5 456 49 416 49 377 Z";

const TURNED_CORNER =
  "M325 369.6 C327.5 381 327 392 325.4 401 C325.2 403.6 326.4 404.6 329 404.2 C339 402.6 349 402.4 359 403 Z";

// A crescent cut through the flap: the leaf beneath by day, a lamp by night.
const MOON =
  "M108 424 C93 426 84 438 86 452 C88 466 101 475 116 472 C123 470.6 128 467 131 462 C119 464 108 458 104 448 C101 440 102 431 108 424 Z";

const PETAL =
  "M0 0 C-9 -5 -19 -20 -13 -30 C-9 -36 -3 -33 -1 -28 C2 -35 11 -37 15 -29 C20 -18 10 -6 0 0 Z";

const PETALS = [
  { turn: -8, size: 1.02 },
  { turn: 63, size: 0.93 },
  { turn: 140, size: 1.06 },
  { turn: 212, size: 0.9 },
  { turn: 287, size: 0.98 },
];

// The endpapers: little pieces pasted inside the fold, which show once the cover is opened.
const SCRAPS = {
  moon: "M0 -9 C-7 -8 -11 0 -7 6 C-2 12 7 11 10 5 C4 8 -2 5 -3 0 C-4 -4 -2 -7 0 -9 Z",
  star: "M0 -10 C1 -3 3 -1 9 0 C3 1 1 3 0 10 C-1 3 -3 1 -9 0 C-3 -1 -1 -3 0 -10 Z",
  leaf: "M0 -12 C7 -7 8 4 1 12 C-7 6 -7 -5 0 -12 Z M-0.4 -6 L0.8 -6 L1 12 L-0.2 12 Z",
  dot: "M-3.6 -0.6 C-3 -4.4 2.8 -4.6 3.8 -0.8 C4.6 3 -0.6 5 -3 2.8 C-3.6 2 -3.8 0.8 -3.6 -0.6 Z",
  cloud: "M-15 5 C-19 -2 -10 -8 -5 -5 C-4 -13 9 -13 10 -4 C17 -7 21 3 14 5 C6 6.4 -8 6.2 -15 5 Z",
} as const;

type Scrap = readonly [keyof typeof SCRAPS, x: number, y: number, turn: number, size: number, face: string];

// Placed by eye: no two alike in size, turn, and spacing.
const RIGHT_PAGE: Scrap[] = [
  ["moon", 118, 168, -14, 1.5, "paper-corn"],
  ["star", 214, 150, 9, 0.8, "paper-chili"],
  ["cloud", 292, 196, -6, 1.3, "cut"],
  ["leaf", 134, 254, 38, 1.2, "paper-pandan"],
  ["dot", 190, 232, 0, 1.6, "paper-corn"],
  ["star", 316, 288, -18, 1.45, "paper-corn"],
  ["cloud", 172, 326, 4, 0.85, "cut"],
  ["leaf", 262, 340, -52, 0.95, "paper-chili"],
  ["dot", 106, 362, 0, 1.45, "paper-chili"],
  ["moon", 314, 400, 22, 0.8, "paper-corn"],
  ["star", 140, 438, -7, 1.05, "paper-pandan"],
];

const LEFT_PAGE: Scrap[] = [
  ["star", 112, 150, 14, 1.2, "paper-corn"],
  ["leaf", 236, 168, -33, 1.15, "paper-pandan"],
  ["dot", 312, 218, 0, 1.2, "paper-chili"],
  ["cloud", 160, 232, 7, 1.15, "cut"],
  ["moon", 272, 292, 31, 1.3, "paper-corn"],
  ["dot", 98, 306, 0, 1.3, "paper-corn"],
  ["leaf", 180, 372, 56, 0.9, "paper-chili"],
  ["star", 306, 396, -11, 0.85, "paper-pandan"],
  ["cloud", 112, 440, -5, 0.8, "cut"],
  ["star", 232, 452, 24, 1.1, "paper-corn"],
];

function Scraps({ of }: { of: Scrap[] }) {
  return of.map(([shape, x, y, turn, size, face]) => (
    <g key={`${x} ${y}`} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size * 1.3})`}>
      <path d={SCRAPS[shape]} transform="translate(0.9 1.7)" style={{ fill: "var(--color-cast)", opacity: 0.3 }} />
      <path d={SCRAPS[shape]} style={{ fill: `var(--color-${face})` }} />
    </g>
  ));
}

export function FoldedPaper() {
  return (
    <svg className="folded-paper" viewBox="0 0 440 560" aria-hidden="true" focusable="false">
      <defs>
        <filter id="fibre" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="3" seed="7" />
          <feColorMatrix values="0.46 0 0 0 0.27  0.46 0 0 0 0.27  0.46 0 0 0 0.27  0 0 0 0 1" />
          <feBlend in2="SourceGraphic" mode="soft-light" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="lift" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow
            dx="3"
            dy="5"
            stdDeviation="3.5"
            style={{ floodColor: "var(--color-cast)", floodOpacity: 0.3 }}
          />
        </filter>
        <filter id="lift-high" x="-20%" y="-20%" width="145%" height="145%">
          <feDropShadow
            dx="6"
            dy="9"
            stdDeviation="7"
            style={{ floodColor: "var(--color-cast)", floodOpacity: 0.3 }}
          />
        </filter>
        {/* Where one sheet lies against another, a little light is lost all round. */}
        <filter id="touch" x="-20%" y="-30%" width="140%" height="160%">
          <feDropShadow
            dx="0"
            dy="-0.5"
            stdDeviation="3"
            style={{ floodColor: "var(--color-cast)", floodOpacity: 0.34 }}
          />
        </filter>
        <filter id="rest" x="-30%" y="-30%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <filter id="soften" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="40" y1="40" x2="420" y2="540">
          <stop offset="0" style={{ stopColor: "var(--color-glint)", stopOpacity: 0.22 }} />
          <stop offset="0.45" style={{ stopColor: "var(--color-glint)", stopOpacity: 0 }} />
          <stop offset="0.55" style={{ stopColor: "var(--color-cast)", stopOpacity: 0 }} />
          <stop offset="1" style={{ stopColor: "var(--color-cast)", stopOpacity: 0.13 }} />
        </linearGradient>
        <linearGradient id="cut" gradientUnits="userSpaceOnUse" x1="60" y1="60" x2="330" y2="480">
          <stop offset="0" style={{ stopColor: "var(--color-cut)", stopOpacity: 1 }} />
          <stop offset="0.7" style={{ stopColor: "var(--color-cut)", stopOpacity: 0.45 }} />
          <stop offset="1" style={{ stopColor: "var(--color-cut)", stopOpacity: 0 }} />
        </linearGradient>
        {/* The rounded turn of a fold: dark at the very edge, then the light it catches. */}
        <linearGradient id="fold" gradientUnits="userSpaceOnUse" x1="45" y1="0" x2="68" y2="0">
          <stop offset="0" style={{ stopColor: "var(--color-cast)", stopOpacity: 0.2 }} />
          <stop offset="0.3" style={{ stopColor: "var(--color-glint)", stopOpacity: 0.42 }} />
          <stop offset="0.65" style={{ stopColor: "var(--color-cast)", stopOpacity: 0.08 }} />
          <stop offset="1" style={{ stopColor: "var(--color-cast)", stopOpacity: 0 }} />
        </linearGradient>
        <linearGradient id="fold-foot" gradientUnits="userSpaceOnUse" x1="0" y1="509" x2="0" y2="482">
          <stop offset="0" style={{ stopColor: "var(--color-cast)", stopOpacity: 0.22 }} />
          <stop offset="0.3" style={{ stopColor: "var(--color-glint)", stopOpacity: 0.09 }} />
          <stop offset="0.7" style={{ stopColor: "var(--color-cast)", stopOpacity: 0.07 }} />
          <stop offset="1" style={{ stopColor: "var(--color-cast)", stopOpacity: 0 }} />
        </linearGradient>
        <radialGradient id="lamp">
          <stop offset="0" style={{ stopColor: "var(--color-corn)", stopOpacity: 0.7 }} />
          <stop offset="0.55" style={{ stopColor: "var(--color-corn)", stopOpacity: 0.2 }} />
          <stop offset="1" style={{ stopColor: "var(--color-corn)", stopOpacity: 0 }} />
        </radialGradient>
        <clipPath id="front">
          <path d={FRONT_LEAF} />
        </clipPath>
        <clipPath id="flap">
          <path d={FLAP} />
        </clipPath>
      </defs>

      {/*
        Three layers, which the Opening unfolds one from another; scripts/render-sheet.mts
        takes each one's picture for the room (public/room).
      */}
      <g data-layer="back">
      {/* By night a lamp behind the paper spills around it. */}
      <ellipse className="night-only" cx="216" cy="300" rx="250" ry="296" fill="url(#lamp)" />

      {/* The shadow the whole stack rests on. */}
      <path
        d={BACK_LEAF}
        transform="translate(12 20)"
        filter="url(#rest)"
        style={{ fill: "var(--color-cast)", opacity: 0.34 }}
      />

      <g filter="url(#lift)">
        <Card d={BACK_LEAF} face="fold-back" side="fold-side" depth={3.2} />
      </g>
      </g>

      <g data-layer="inside">
      {/* Folded inside: pandan blades, a ladder for the shelf, a flower, and a pull tab. */}
      <Blade
        lit="M146 162 C132 132 112 92 82 56 C112 70 138 104 154 158 Z"
        shaded="M82 56 C118 74 148 112 166 158 L154 158 C138 104 112 70 82 56 Z"
        rib="M82 56 C112 70 138 104 154 158"
      />
      <Blade
        lit="M160 160 C150 116 148 72 160 22 C167 62 170 108 172 158 Z"
        shaded="M160 22 C181 58 187 110 186 158 L172 158 C170 108 167 62 160 22 Z"
        rib="M160 22 C167 62 170 108 172 158"
      />
      <Blade
        lit="M174 160 C180 126 193 92 222 62 C206 92 193 124 190 160 Z"
        shaded="M222 62 C221 98 211 130 204 160 L190 160 C193 124 206 92 222 62 Z"
        rib="M222 62 C206 92 193 124 190 160"
      />

      <g filter="url(#lift)">
        <Card
          d="M270 168 C278 118 286 70 295 27 C296.5 20.5 307 21.5 306.5 28.5 C299 76 292 122 284 169 Z"
          face="paper-kraft"
          side="paper-kraft-side" cut="paper-kraft-lit"
        />
        <Card
          d="M314 166 C320 115 328 66 338 20 C340 13.5 350.5 15 349.5 22 C342 68 334 119 328 167 Z"
          face="paper-kraft"
          side="paper-kraft-side" cut="paper-kraft-lit"
        />
        <g filter="url(#lift)">
          <Card d="M293 43 C309 41 325 40 342 37 L340.6 46.5 C325 48 308 50 291.4 52 Z" face="paper-kraft" side="paper-kraft-side" cut="paper-kraft-lit" />
          <Card d="M287.6 72 C304 70 320 68 336.6 67 L335.4 76.5 C320 78 303 80 286 81.5 Z" face="paper-kraft" side="paper-kraft-side" cut="paper-kraft-lit" />
          <Card d="M282 102 C299 101 315 98 332 97 L330.8 106.5 C314 108 297 110 281 111.5 Z" face="paper-kraft" side="paper-kraft-side" cut="paper-kraft-lit" />
        </g>
      </g>

      <g filter="url(#lift)">
        <Card
          d="M334 276 C362 262 388 232 393 190 L402 192 C400 236 374 270 340 286 Z"
          face="paper-pandan"
          side="paper-pandan-side" cut="paper-pandan-lit"
        />
        <Card
          d="M381 246 C392 228 412 224 427 228 C420 245 399 254 381 246 Z"
          face="paper-pandan"
          side="paper-pandan-side" cut="paper-pandan-lit"
        />
      </g>
      <g transform="translate(398 184)">
        {PETALS.map(({ turn, size }) => (
          <g key={turn} filter="url(#lift)">
            <g transform={`rotate(${turn}) scale(${size})`}>
              <Card d={PETAL} face="paper-chili" side="paper-chili-side" cut="paper-chili-lit" depth={2} />
              <path
                d="M0 -4 C1 -11 0 -17 2 -23"
                fill="none"
                strokeWidth={1.2}
                strokeLinecap="round"
                style={{ stroke: "var(--color-paper-chili-side)" }}
              />
            </g>
          </g>
        ))}
        <g filter="url(#lift)">
          <Card
            d="M-9 -5 C-6 -10 3 -11 8 -7 C12 -3 11 6 5 9 C-1 12 -9 10 -11 4 C-12 1 -11 -2 -9 -5 Z"
            face="paper-corn"
            side="paper-corn-side" cut="paper-corn-lit"
          />
          <path
            d="M-1.4 -6.4 l2.4 0.3 -1 2.1 z M3.8 -4.6 l2 1.5 -2.2 0.9 z M4.8 1 l1.2 2.3 -2.4 -0.3 z M1 4.6 l-0.7 2.5 -1.6 -1.9 z M-4.8 3.9 l-2.1 0.9 0.4 -2.4 z M-6.9 -1.4 l0.6 -2.4 1.6 1.8 z M-1 -1.2 l2.6 0.7 -1.9 1.8 z"
            style={{ fill: "var(--color-paper-chili-side)" }}
          />
        </g>
      </g>

      <g filter="url(#lift)">
        <Card d={MIDDLE_LEAF} face="fold-back" side="fold-side" depth={2.8} />
      </g>
      <Card d={SPINE} face="fold-side" side="fold-side" depth={0} />
      {/* A stitched path winds up the page, as one does across the floor it becomes. */}
      <g data-under="inside">
        <path
          d="M96 486 C170 470 250 450 236 404 C222 362 128 372 122 326 C116 278 240 300 256 260 C272 220 196 210 224 184"
          fill="none"
          strokeWidth={4.2}
          strokeLinecap="round"
          strokeDasharray="12 11"
          style={{ stroke: "var(--color-paper-kraft)" }}
        />
        <Scraps of={RIGHT_PAGE} />
      </g>

      {/* By night the lamp behind shows along the edges of the thin leaves. */}
      <path
        className="night-only"
        d={BACK_LEAF}
        fill="none"
        strokeWidth={5}
        filter="url(#soften)"
        style={{ stroke: "var(--color-corn)", opacity: 0.32 }}
      />

      </g>

      <g data-layer="cover">
      {/* The front leaf, lifted a little off what it covers. */}
      <g filter="url(#lift-high)">
        <Card d={FRONT_LEAF} face="fold-face" side="fold-side" depth={3.4} />
      </g>
      <g clipPath="url(#front)">
        <rect x="44" y="100" width="26" height="412" fill="url(#fold)" />
        {/* Creases left where the sheet was folded before: a shadow beside a light. */}
        <path d="M70 331 C150 327 262 332 357 326" fill="none" strokeWidth={1.2} style={{ stroke: "var(--color-cast)", opacity: 0.1 }} />
        <path d="M70 332.5 C150 328.5 262 333.5 357 327.5" fill="none" strokeWidth={1.2} style={{ stroke: "var(--color-cut)", opacity: 0.7 }} />
      </g>

      <g filter="url(#touch)">
        <Card d={FLAP} face="paper-chili" side="paper-chili-side" cut="paper-chili-lit" depth={2.6} />
      </g>
      {/* The slot: a cut wider than the tongue, whose lip throws a shade on what goes under. */}
      <path
        d="M157 351.6 C187 355.2 224 354.6 253 349.8 C232 360.4 184 361.8 157 351.6 Z"
        style={{ fill: "var(--color-cast)", opacity: 0.5 }}
      />
      <path
        d="M156 351.2 C187 355 224 354.4 254 349.2"
        fill="none"
        strokeWidth={1.2}
        strokeLinecap="round"
        style={{ stroke: "var(--color-cut)" }}
      />
      <g clipPath="url(#flap)">
        <rect x="44" y="340" width="26" height="174" fill="url(#fold)" />
        <rect x="44" y="480" width="320" height="30" fill="url(#fold-foot)" />
        <path d="M70 372 C76 410 71 462 75 510" fill="none" strokeWidth={1.3} style={{ stroke: "var(--color-paper-chili-side)", opacity: 0.55 }} />
        <path d="M71.8 372 C77.8 410 72.8 462 76.8 510" fill="none" strokeWidth={1.1} style={{ stroke: "var(--color-paper-chili-lit)", opacity: 0.7 }} />
      </g>

      {/* The crescent: its cut shows the thickness of the flap along one side. */}
      <path d={MOON} className="day-only" style={{ fill: "var(--color-fold-face)" }} />
      <circle className="night-only" cx="108" cy="449" r="34" fill="url(#lamp)" />
      <path d={MOON} className="night-only" style={{ fill: "var(--color-corn)" }} />
      <path
        d="M108 424 C102 431 101 440 104 448 C108 458 119 464 131 462"
        fill="none"
        strokeWidth={2.2}
        strokeLinecap="round"
        style={{ stroke: "var(--color-paper-chili-side)" }}
      />
      <path
        d="M108 424 C93 426 84 438 86 452 C88 466 101 475 116 472 C123 470.6 128 467 131 462"
        fill="none"
        strokeWidth={1.1}
        style={{ stroke: "var(--color-paper-chili-lit)", opacity: 0.8 }}
      />

      {/* The turned corner shows the white side again. */}
      <g filter="url(#lift)">
        <Card d={TURNED_CORNER} face="fold-face" side="fold-side" depth={1.4} />
      </g>

      <image className="day-only" href="/logo/foldlore_black.svg" x="130" y="160" width="148" height="148" />
      <image className="night-only" href="/logo/foldlore_white.svg" x="130" y="160" width="148" height="148" />
      </g>

      {/* The back of the front leaf, which only the room sees. */}
      <g data-under="flap">
        <Scraps of={LEFT_PAGE} />
      </g>
    </svg>
  );
}
