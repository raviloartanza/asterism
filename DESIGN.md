# Design — Foldlore

<!-- DESIGN owns the brand identity and the design system. It starts from the visual direction the PO picked among those the Tech Lead described in words, and what the PO approves in the application at staging is recorded here, so it always describes the application as it is. Machine-readable tokens may go in YAML frontmatter at the very top of this file, in the DESIGN.md format (https://github.com/google-labs-code/design.md). -->

## Brand Identity

### Name

**Foldlore**, said "FOLD-lor": *fold* and *lore*, a pun on *folklore*. Lore is what people tell each other; here it comes out of folded paper. The name holds the two halves of the application: the paper world and the visitor's own stories. Its category, for the page title, is **Digital Scrapbook**: `Foldlore | Digital Scrapbook`.

### Personality

- **Handmade.** Everything looks cut, folded, or glued by someone patient. Edges are slightly off, and that is the charm.
- **Mischievous.** The room has a sense of humour: things pop up, overshoot, and settle. The joke is in the movement, never at the visitor's expense.
- **Warm.** Light comes from a window or a lamp, and nothing is cold, glossy, or clinical.
- **Discreet.** A diary is private. Foldlore never comments on what is written, and says plainly where it is kept.

### Logo

`foldlore_black.svg` on light backgrounds and `foldlore_white.svg` on dark ones, from the workspace's `logos/`. The icon background is `corn`, with `foldlore_black.svg` on it.

## Theme and Art Direction

### Theme

**Papercraft leads.** The room, the shelf, the plants, and the weather outside are cut and folded card: flat sheets with a visible thickness, creases, tabs, and slots. Colours are those of coloured card, matt and full. The tempo is that of a pop-up book: a quick rise, a small overshoot, a rest. The copy is short and lightly playful.

**A stop-motion miniature carries the light.** The set is lit like a small stage photographed up close: soft shadows with a clear direction, a shallow depth of field while the camera travels, a warm key light. This is where the realism comes from: the paper is a model on a table, and it looks as if it could be touched.

### Art Direction

The visitor stands inside a giant pop-up book. Paper is the world; books are the only solid things in it, bound in cloth, leather, felt, and thread, with weight and a spine. That contrast says at a glance what can be picked up.

The world is made of the same acts as the visitor's hobby: cutting, folding, pasting. A book that is filled changes the room: **paper flowers** grow around it on the shelf, one more for each step it fills, so the shelf becomes a garden of what was made. The first idea was a grimoire; what stays of it is that a book does something to the room it stands in, and what goes is the dark.

- **Pushed:** thickness of the card, layered depth, creases that work as hinges, shadows between layers, the overshoot when something pops up.
- **Softened:** the childishness of papercraft. Shapes are simple and large, details are few, and faces and cartoon animals are absent.
- **Left out:** wooden library furniture, leather armchairs, candles, runes, gold filigree, pastel gradients, glass, glow for its own sake.
- **References:** [Lumino City](https://store.steampowered.com/app/205020) for a city of real card and small lights; [Aimee's Papercraft World](https://www.awwwards.com/inspiration/desktop-aimees-papercraft-world) for paper scenery on the web. They are looked to for material and light, never copied in layout or shape.
- **It is not** a room with a wooden bookcase and notebooks: [Interaction Library](https://library.jjangik.kr) already is one.

The room is lived in but not crowded: a rug, a lamp hanging on a thread, folded plants, a ladder at the shelf, and one window. Outside the window stand layers of paper hills, with clouds hung on threads. The shelf is always the thing to look at.

By **day** the sheets are lit from the window. By **night** the same sheets stand dark, and lamps behind them shine through the paper, so windows, flowers, and the edges of the shelf glow from within. Outside, a paper moon hangs over the hills, and the stars are holes punched in the sky sheet with a light behind them.

## Design Principles

1. **The page belongs to the visitor.** While a page is being filled, the world keeps still and quiet, and the tools stay at the edge.
2. **If it could not be made of paper, it is not in the room.** Every new object answers the question: cut, folded, or glued?
3. **Movement explains.** Things unfold from where they come from and fold back to where they go. Nothing fades in from nowhere.
4. **One surprise at a time.** Each moment has one movement to look at; the rest waits.
5. **Never lose a page.** Saving, storage, and removing are said in plain words, without a joke.
6. **Beautiful and light, on every device.** Neither pays for the other: a costly effect is first built another way that looks the same, and only when no other way is left does the PO choose between the two (NFR-11).

## Color

Every colour is that of a sheet of card. Black and white are the workspace's two.

| Token | Value | Use |
| --- | --- | --- |
| `black` | `oklch(0.17 0.008 50)` | Text and icons on light surfaces, text on `corn`, `sky`, `chili`, and `pandan` |
| `white` | `oklch(0.93 0.012 85)` | Light surfaces, the plain page, text and icons on dark surfaces |
| `sky` | `oklch(0.80 0.08 230)` | The room by day: walls and the sky outside |
| `chili` | `oklch(0.62 0.20 30)` | The strongest accent in the room: the shelf's edge, flowers, one book |
| `corn` | `oklch(0.86 0.14 90)` | The primary button, the selected tool, lamplight |
| `pandan` | `oklch(0.62 0.11 155)` | Stems and leaves, plants |
| `aubergine` | `oklch(0.28 0.07 310)` | The room by night |
| `kraft` | `oklch(0.70 0.06 70)` | The Kraft model, kraft paper, the shelf's inner layers |

The **card colours** are `sky`, `chili`, `corn`, `pandan`, `aubergine`, and `kraft`.

The interface uses these through role tokens:

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| `surface` | `white` | `aubergine` | Panels, menus, dialogs |
| `surface-dim` | `oklch(0.88 0.016 85)` | `oklch(0.21 0.05 310)` | The table behind an open book, wells |
| `surface-raised` | `white` | `oklch(0.36 0.075 310)` | Controls on a panel |
| `text` | `black` | `white` | Text and icons |
| `text-muted` | `oklch(0.42 0.02 50)` | `oklch(0.78 0.025 310)` | Hints, page numbers |
| `border` | `oklch(0.55 0.02 70)` | `oklch(0.66 0.04 310)` | Edges of controls |
| `action` | `corn` with `black` text | `corn` with `black` text | The one primary action of a view |
| `danger` | `oklch(0.50 0.18 30)` | `oklch(0.74 0.15 30)` | Removing, errors |
| `success` | `oklch(0.46 0.09 155)` | `oklch(0.78 0.11 155)` | Saved, done |
| `focus` | `oklch(0.45 0.09 240)` | `sky` | The focus ring |

A page's own colours do not change with the mode. Printed on its paper are the ruled line, `oklch(0.63 0.085 232)`, and the fibres, `oklch(0.45 0.045 70)`. The ink, paper, and marker colours a visitor picks from are the card colours, `black`, `white`, and the deep and light tones of the role tokens, plus a free colour picker.

## Typography

| Role | Typeface | Size and weight |
| --- | --- | --- |
| The application's name | Antonio | 700, upper case |
| Room titles, dialog titles | Bagel Fat One | 400; 48/52 px on the laptop, 36/40 px on the phone; 24/28 px in dialogs |
| Interface text | Hanken Grotesk | 500; 16/24 px |
| Labels and hints | Hanken Grotesk | 600; 14/20 px |
| Page numbers, counters | Hanken Grotesk with tabular figures | 600; 14/20 px |

Bagel Fat One is round and heavy, like letters cut with scissors. It is for a few words at a time and never for a sentence. Interface text is never below 14 px.

**Typefaces for the visitor's text**, all from Google Fonts under open licences, in five groups:

| Group | Typefaces |
| --- | --- |
| Handwriting | Caveat, Kalam, Reenie Beanie, Shadows Into Light, Homemade Apple |
| Marker | Permanent Marker, Rock Salt, Covered By Your Grace |
| Storybook | Young Serif, Lora, Playfair Display, IM Fell English |
| Typewriter | Special Elite, Courier Prime, Cutive Mono |
| Plain and loud | Hanken Grotesk, Nunito, Bagel Fat One, Shrikhand, Chango |

A new text box starts in Caveat, 44 units high on a page 1080 units wide, with a line spacing of 1.25: about 23 px on a laptop and 15 px on a phone. The lines of lined paper stand 55 units apart, so writing in the starting size keeps their pace.

## Layout and Spacing

- **Spacing:** 4 px steps: 4, 8, 12, 16, 24, 32, 48, 64.
- **Radii:** 6 px on controls, 10 px on panels. Card has cut corners, not pills; only colour swatches are round.
- **Depth:** three levels, each a hard edge of 1 px in a darker tone of the sheet plus one soft shadow below. Level 1 for controls, 2 for panels, 3 for what is being dragged.
- **Touch targets:** at least 44×44 px on touch screens.

**Page format.** Every page is 3:4 upright, 1080×1440 units. Everything on it is placed in these units and scaled as a whole, so a page looks the same at every size.

| Region | Laptop, from 1024 px | Tablet, 768 to 1023 px | Phone, below 768 px |
| --- | --- | --- | --- |
| Opening and shelf | Full window. The shelf shows two rows: blank models above, the visitor's books below | The same, camera further back | The camera stands closer; each row slides sideways under the finger |
| Open book | Two facing pages, centred on the table | Two facing pages held sideways, one upright | One page, as wide as the screen |
| Tools | A strip of card at the bottom: Write, Stickers, Photos, Draw, Paper, Pages | The same strip | The same strip, icons with short labels, above the system bar |
| Sticker, paper, and photo panels | A sheet that unfolds from the left edge, 320 px wide; the book moves aside and stays whole | A sheet from the bottom, 45% high | A sheet from the bottom, 55% high; the page moves up and stays in view |
| Font menu | A small sheet beside the selected text | The same | A bar directly above the keyboard, which slides sideways |
| Top | Left: back to the shelf. Centre: title. Right: undo, redo, Share | The same | Left: back. Right: undo, redo, Share; the title is in the page overview |
| Theme mode, sound, backup, install, replay of the opening, contact link | On the shelf, as paper tags hanging from its edge | The same | Behind one tag that unfolds |

No feature is left out on any device.

## Interface Components

Interface parts are made of the same card as the room, but flat, still, and exact, so that they read as tools.

| Component | Variants | States |
| --- | --- | --- |
| Button | Primary (`action`), plain (`surface-raised`), danger | Hover lifts by one level; pressed sits flat; focus shows a 3 px ring; disabled drops to 45% opacity with no shadow; busy shows a folding strip and keeps its width |
| Tool tab | Six tools | The selected one stands taller and turns `corn` |
| Panel | Left, bottom | Opening, open, closing; one at a time |
| Selection frame | Text, sticker, photo, drawing | A dashed cutting line with one handle for size, one for tilt, and a small bar for order, copy, and remove |
| Arrange buttons | Move left, up, down, right; narrower, wider; tilt left, tilt right | Take the place of the page buttons while an item is selected, so nothing needs a drag (WCAG 2.5.7) |
| Sticker sheet | Ready-made groups, "My stickers", tape rolls, search result | Empty search: one line and a way to clear it; a peeled sticker leaves its outline behind; an empty "My stickers" shows how to cut one out |
| Swatch row | Ink, paper, marker | Selected: a ring and a tick |
| Slider | Size, width, spacing | Shows its value while dragged |
| Page overview | Thumbnails | Current page marked; dragged page lifts; an empty page shows its paper |
| Title field | A strip of card under the book in hand, with the one primary button "Open" | What is typed appears on the label at once, in the label's lettering. Up to 60 characters; a long title takes up to three lines and then a smaller size. It may stay empty: the label is then blank and lists say "Untitled". The same field changes the title later |
| Dialog | Remove, backup, share | Closes with Escape; focus stays inside |
| Notice | Saved, warning, error | An error stays until dismissed |
| Backup reminder | One `chili` paper tag on the shelf | Appears by unfolding, sways once, and stays until the backup is saved or the tag is put away for a week |

Icons are from Lucide at 22 px with a stroke of 2.25, which sits well beside Bagel Fat One.

## Things in the Room

### Craft of Every Asset

Stickers, tape, papers, book models, flowers, the pieces of the room, the example book, and the sounds are finished work, each made and refined by itself. None is a placeholder, a quick shape, or a variation made by changing a colour. An asset is done when all of these hold:

1. **It is recognised at once** by its outline alone, at 64 px, without its name.
2. **It is built like paper.** At least three layers of card with their own height, a visible cut edge, a fibre in the surface, and folds or curls where the real thing would have them. The light and the shadows are real ones, from the same side as in the room.
3. **It has a detail worth finding** when it is enlarged: a second cut inside the shape, a pin, a stitch, a turned corner. A plain silhouette with a flat fill is not finished.
4. **It is cut by hand.** Curves are drawn, not assembled from circles and rectangles; edges are clean, and no two halves mirror each other exactly.
5. **It belongs.** Beside the others of its group it has the same scale of detail, the same light, and the same colours, and it is still a drawing of its own.
6. **It holds at every size:** clear at 64 px in the catalogue, sharp when it fills half a page and in an export at 1080 px.

How it gets there: study what the real thing looks like, draw it, render it, look at it large, at its real size, and beside its group, write down what is weakest, and redo that. At least two such rounds for each asset, and the weakest quarter of a group gets a third. The PO judges the result at staging, and an asset the PO rejects is drawn again, not adjusted.

### Book Models

Each model has its own material, binding, first paper, label, and flower. The label holds the title and is the only thing on the cover; its lettering is the model's own. The cover shows a title whole; a spine ends a long one in an ellipsis rather than set it under 11 px on a laptop. A Ring book's pages lie on the wire, with no fold's shade at the spine.

| Model | Cover and binding | First paper | Label and lettering | Flower |
| --- | --- | --- | --- | --- |
| Linen | `chili` linen, spine sewn with pale thread | Plain | A sewn cotton patch, Courier Prime | Poppy |
| Leather | `aubergine` leather, closed with a strap | Lined | A plate pressed into the leather, IM Fell English | Iris |
| Flannel | `pandan` flannel, closed with a button | Dotted | A felt patch, Caveat | Daisy |
| Kraft | Brown kraft card, Japanese binding in red waxed thread | Kraft | An upright paper slip, Special Elite | Camellia |
| Marbled | Paper marbled in `sky` and `white`, cloth spine and corners | Plain | An oval bookplate, Playfair Display | Hydrangea |
| Ring | `corn` card on a wire ring | Squared | An index tab, Permanent Marker | Sunflower |
| Patchwork | Scraps of cloth in all card colours, quilted | Gingham | A quilted square, Bagel Fat One | Cosmos, in mixed colours |
| Board | Plain `black` board, spine held with cloth tape | Plain | A strip of masking tape, Rock Salt | White anemone |

By night the books stand in the light of the lamp. Their colours sink and stay themselves: Board reads black and not blue, Kraft keeps its fibres, the marbling keeps its pale veins, and a spine never outshines its own cover. A label is pale paper under warm light, never a neutral grey, and is dimmed less than the book around it, so that its title keeps a contrast of 4.5:1. Every model stands out from the `aubergine` niche: Board by its raw edges, its cloth tape, and a black lifted a little; Leather by its pale worn edges, its strap, and an aubergine lifted a little.

### Papers

Four plain ones: plain, lined, squared, dotted. Eight patterns: gingham, wide stripes, terrazzo, clouds, leaves, map, torn newsprint, kraft. Each comes in up to six card tones, quiet enough that `black` text on it keeps a contrast of 4.5:1. The map and the newsprint are invented: they show no real place and no readable text. Dotted has one dot every 55 units, at the pace of the lines of lined paper and inside the same margins. Squared is ruled both ways at the same 55 units. Gingham is woven in one card tone on white, darker where the bands cross; a Patchwork book begins with `sky`.

### Stickers

**Ready-made stickers** are small paper models: layered card in three to six tones, a thin white die-cut edge, real light and real shadows between the layers, all made for Foldlore. Each is designed as cut shapes with heights and folds, then rendered once with the paper material and the light of the room, so a sticker looks as real as the shelf it came from. There are 72 in six groups of twelve: Flowers, Pins and clips, Weather and sky, Little things, Words and labels, Shapes and frames. They carry no faces, no brands, and no emoji.

**My stickers** are the visitor's own cut-outs: a photo inside the line they drew, smoothed a little, with the same white edge and the same shadow.

**Tape** comes in ten rolls: plain in four card colours, and stripes, checks, dots, leaves, waves, and a stitched line. It is slightly see-through, darker where it overlaps, and torn at both ends.

### Example Book

*Anything Goes*, a Patchwork book of 12 pages in full bloom. Each spread is another person's use of the same book: a diary entry, a train journey, a family recipe, a birthday in photos, a page of doodles; the last spread is empty and says "Your turn." Its photos are CC0, and the people it speaks of are invented.

### The Foldlore Mark

The name in Antonio 700, upper case, in `black` or `white`, whichever the background carries better, 28 px high at 1080 px wide, centred below the page. It stands on the background, never on the page.

### Sounds

Small, dry, and close, like paper on a desk; never a chime. Each has two or three variants, so that a repeated act does not repeat its sound, and none is louder than a page being turned in a quiet room.

| Act | Sound |
| --- | --- |
| Turning a page | A sheet sliding over another, then settling |
| Peeling, then pressing a sticker | A light tear off the backing, then a soft pat |
| Pulling tape, then tearing it | The roll's hiss, then a short rip |
| Cutting out a photo | Two snips |
| Taking a book, putting it back | Cloth against card, a muffled knock |
| Opening, closing the cover | A hinge of board, a soft thud |
| Flowers opening | Tissue paper rustling, once |

## Motion

| Movement | Duration | Curve |
| --- | --- | --- |
| Control feedback | 120 ms | `cubic-bezier(0.2, 0, 0, 1)` |
| A panel unfolding, folding back | 320 ms, 220 ms | Overshoot by 4% on opening, none on closing |
| A paper piece popping up | 500 to 700 ms, 60 ms between neighbours | Overshoot by 8%, one settle |
| The book coming off the shelf | 1,400 ms | Slow start, long soft end |
| The cover opening | 1,100 ms | Slow start, small settle |
| A page turning | 700 ms by button; follows the finger while dragged | Eases out; the paper lags at its free edge |

- The opening follows the scroll and lags it by about 0.6 s, so a mouse wheel does not make it jump.
- Something the visitor waits for can always be cut short: a click during the pull or the opening of the cover jumps to its end.
- While a page is being filled, nothing in the room moves.
- **Reduced motion:** the opening is replaced by the finished room; the pull, the cover, the page turn, and every unfolding become a 150 ms cross-fade; idle movement stops.

## Effects

| Effect | What the visitor sees | Where it is used | Settings | Tablet and phone |
| --- | --- | --- | --- | --- |
| Pop-up unfold + scroll scrub | A folded sheet opens like a book; the floor flattens, walls stand up, the window folds open, plants rise, and last the shelf stands up out of a crease | Opening | Five steps over four screen heights; pieces hinge on their creases, neighbours 60 ms apart. The camera stands close to the window while it opens, so that the hills outside fill the view, draws back as the rug, the plants, and the lamp arrive, and moves in on the shelf as it rises; no step shows mostly bare wall and floor | The same steps over three screen heights, with fewer small pieces |
| Tilt-shift depth of field | The set looks like a miniature: sharp in the middle, soft in front and behind | Opening and shelf, while the camera travels | Focus follows the shelf; the blur fades to none once the camera rests | A background blurred beforehand |
| Paper material (procedural noise + normal mapping + roughness map) | Card with fine fibres, a slightly rough surface, and a pale cut edge | Everything in the room | Fibre relief faint enough to vanish at 2 m of camera distance; roughness 0.85 to 0.95; edge one tone lighter | One tiling texture instead of live noise |
| Bound material (normal mapping + roughness map) | Cloth weave, leather grain, felt, stitching | The eight book models | One texture set per material; stitching is real geometry on the open book, texture on the shelf | Smaller textures |
| Soft shadows + ambient occlusion | Layers of card throw soft shadows on each other; creases and corners are darker | Room, shelf, book | One key light from the window side; occlusion baked for the room, live for nothing | Smaller shadow map; the same baked occlusion |
| Lit from behind | By night, lamps shine through the paper: windows, flowers, and shelf edges glow warm | Room in dark mode | `corn` light through thin sheets, stronger where the paper is thin; a soft halo sprite around lamps, no bloom | The same, fewer lamps |
| Day to night | The light sinks, the sky sheet outside slides to the night one, the lamps come on one after the other | Changing the theme mode on the shelf | 1,200 ms; in an open book the interface changes in 200 ms and the room follows unseen | The same |
| Idle sway + pointer parallax | Hanging paper sways a little; the view shifts slightly with the pointer | Shelf | Sway under 2°; view shift under 1.5° | Sway only |
| Shelf hover | A book leans out by a finger's width and its title tag lifts | Shelf | 180 ms; one book at a time | On tap the book leans out and its title shows; a second tap takes it |
| Book pull | The book slides out, turns its cover to the visitor, and comes close while the room softens behind it. A blank model leaves its place on the shelf filled: the one in hand is a new book | Choosing a book | 1,400 ms; a turn of 90° around its spine; ends filling 60% of the window's height | The same, ending at 80% of the width |
| Cover open | The cover swings on its hinge, the first pages lift and fall, the camera rises until it looks straight down | Opening a book | 1,100 ms; light evens out as the camera arrives. What holds a book shut, Leather's strap or Flannel's loop, is undone before the cover swings and fastened again on the way back, inside the same time; under reduced motion it only fades with the book | The same |
| Seamless hand-over | Nothing: the 3D page and the flat page being filled are the same to the eye | Whenever a page comes to rest or starts to turn | The page's material goes from lit to its exact colours over 200 ms, then the flat page takes its place at the same position | The same |
| Page turn | The sheet bends from the corner that is held, shows its back, and falls; the pages under it are shaded by it | Open book | A curved fold that follows the pointer; the sheet has a front and a back with the real content of both pages | One page at a time, the same bend |
| Sticker peel + press | A corner lifts, the sticker curls off its sheet and follows the pointer with a shadow; let go, it slaps flat | Sticker catalogue to page | Peel 260 ms; tilt follows the speed of the drag up to 8°; press 160 ms with a 3% squash | The same under the finger, held 40 px above it so it stays visible |
| Panel unfold | A panel opens along one crease like a leaflet | All panels | 320 ms; one fold | The same, from the bottom |
| Paper bloom | A bud pushes out of the shelf, unfolds petal by petal, and settles | The visitor's books, on closing a book that reached a new step | Steps at 1, 3, 6, 12, 24, and 48 filled pages, counted by the most the book ever had; petals 70 ms apart; the flower is the model's own (Book Models) | The same, with fewer petals |
| Cut-out | A dashed line follows the finger around the subject; when it closes, the piece lifts out of the photo, its white edge appears, and it falls onto the page | Cutting a photo into a sticker | The line snaps shut within 40 units of its start; lift 320 ms, landing 160 ms | The same; a loupe beside the finger shows the line under it |
| Tape pull | The tape unrolls from its roll to the pointer, tight and straight; let go, it tears and lies flat | Tape from the sticker menu to page | Tear 180 ms with a jagged end that differs each time; angles snap lightly at 0° and 90° | The same |
| Ink stroke | The line swells and thins with speed and pressure; marker overlaps darken | Drawing | Pen 4 to 24 units, marker 16 to 80 units at 55% opacity; one stroke never darkens itself | The same; a stylus gives real pressure |

Techniques for realistic scenes that Foldlore leaves out: planar reflection, caustics, volumetric fog, emissive bloom, clearcoat, glass, and rim light. Paper has none of them.

## Accessibility

- WCAG 2.2 level AA. Text has a contrast of at least 4.5:1 and controls at least 3:1; every pair in the role table meets it.
- The 3D scene is described by a list of real buttons laid over the spines, one per book model and one per book, in reading order. What the pointer can do on the shelf, the keyboard can do there.
- Sound never carries information by itself: whatever is heard is also seen.
- Keyboard: Tab moves between items on a page in reading order, arrow keys move the selected item by 8 units (1 with Alt), `+` and `-` change its size, `[` and `]` tilt it, Delete removes it, and with nothing selected the arrow keys turn the page.
- Screen readers read a page as its text boxes in reading order, photos with the description the visitor gave, and stickers by name.
- Status messages (saved, exported, storage full) are announced without taking the focus.

## Voice and Tone

Short, warm, and concrete. A light joke is welcome in the room and never appears in a warning. Words name the thing: book, page, sticker, never "project", "canvas", or "asset".

| Moment | Right | Wrong |
| --- | --- | --- |
| Opening | "Scroll to unfold." | "Welcome to your creative journey!" |
| Shelf without a book | "Take one. They're blank." | "You have no projects yet." |
| Naming a book | "What's it called?" | "Please enter a project name" |
| Saved | "Saved" | "All changes synced successfully" |
| Backup | "Your books live in this browser. Save a copy, in case it forgets." | "Export your data to avoid data loss" |
| Not saved yet | "Saving" | "Sync in progress" |
| A change that could not be saved, in the open book | "Not saved" | "Sync failed" |
| Storage full | "This browser has no room left. Your last change isn't saved. Save the book as a file now." Until backups exist, without its last sentence | "Oops! Something went wrong" |
| Removing a book | "Remove 'Summer in Bandung' for good? Its 24 pages go with it." with the buttons "Save a copy first" (once backups exist), "Remove", "Keep it". One page: "Its 1 page goes with it." A book without a name is 'Untitled' | "Are you sure?" |
| Storage refused | "This browser won't keep your books. They're gone when this tab closes." | "IndexedDB unavailable" |
| A book that cannot be read | "One book can't be read, so it isn't on the shelf. Nothing was deleted." Several: "2 books can't be read, so they aren't on the shelf. Nothing was deleted." | "Data corrupted" |
| Backup reminder | "'Summer in Bandung' has grown. Save a copy?" | "Warning: 12 unsaved changes" |
| Installing | "Put Foldlore on your home screen, so your phone keeps your books." | "Install our app for the best experience" |
| Text at the end of a page | "Continue on the next page" | "Text limit reached" |
| Book open in another tab | "This book is open in another tab. Fill it there." | "Error: resource locked" |
| Video not possible | "This browser can't make videos. A picture or a PDF works." | "Unsupported codec" |
