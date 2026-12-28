# Design — Asterism

<!-- DESIGN owns the brand identity and the design system. It starts from the visual direction the PO picked among those the Tech Lead described in words, and what the PO approves in the application at staging is recorded here, so it always describes the application as it is. Machine-readable tokens may go in YAML frontmatter at the very top of this file, in the DESIGN.md format (https://github.com/google-labs-code/design.md). -->

## Brand Identity

### Name

**Asterism**, said "AS-ter-iz-um": a small group of stars that people see a figure in, and the mark ⁂ that printers set between the sections of a book. One word holds the sky and the book. Its category, for the page title, is **Digital Scrapbook**: `Asterism | Digital Scrapbook`.

### Personality

- **Quietly magical.** Something wonderful happens when the visitor touches it, and then it is still. It never shows off by itself.
- **Exact.** Lines are fine and drawn with care, like an engraver's. Nothing glows without a reason, nothing is blurred to look mysterious.
- **Tactile.** The book is a real thing: leather with a grain, gold that catches the light, paper with a tooth.
- **Discreet.** A diary is private. Asterism never comments on what is written, and says plainly where it is kept.

### Logo

`asterism_black.svg` on light backgrounds and `asterism_white.svg` on dark ones, from the workspace's `logos/`. The icon background is `midnight`, with `asterism_white.svg` on it.

## Theme and Art Direction

### Theme

**A night of stars, exposed for hours, that is alive.** Hundreds of stars run clockwise round one pole, each at its own pace and each with its trail behind it, as dense and as true as in a photograph of a whole night; between and behind them a whirl of star dust turns the same way, like a galaxy with the book at its heart. By night the stars have the colours real ones have; by day the same sky is printed on ivory in rich ink, and its dust is gold. No figure stands in it: the only constellation is the one the visitor makes on the cover. It has no border: it goes on beyond the window. The book, its tooling, and the controls keep the hand of an old atlas and its instruments.

**One real book in front of it, and only one.** Bound in midnight blue leather, tooled in gold, closed with a brass clasp, and lit like an object in a museum at night: one soft key light, a cool fill from the sky, and gold that answers every movement. It can be picked up, and the sky cannot. The pole of the sky lies behind the middle of the book, so the whole sky turns round it.

### Art Direction

The book is the whole application: it is there when the visitor arrives, it is what they touch first, and everything they make goes into it. Everything follows from one act: what is drawn becomes gold, what is written lights a star.

- **Pushed:** the sky as a spectacle (many stars, great differences of brightness, length, and speed, one direction, and depth between its layers), the fineness of the engraved line, the weight and grain of the leather, the way foil goes from dull to blazing as it turns, the moment light comes out of the pages.
- **Softened:** the astronomy. There are no labels of real stars, no degrees to read, no lesson. The trails are there because they are beautiful. The stars look real and are not real ones, and each runs at a pace of its own, which no real star does.
- **Left out:** figures drawn into the sky, coloured nebulae, purple and turquoise gradients (the whirl of dust is pale and has no colour of its own), photographs of space, lens flares, showers of meteors, anything that flies against the turning, zodiac signs and fortune telling, runes, steampunk gears, and gold on everything. Bright gold is only what the visitor touched or made, and the piece that is in use.
- **References:** Johann Bode's [Uranographia](https://artsandculture.google.com/asset/bode-s-uranographia/jgEI3FxnmJMeBQ) of 1801 for the line, the stars, and the tints; [Shining](https://www.awwwards.com/sites/shining) for a book made of pages and light on the web. They are looked to for line, material, and light, never copied; no scan of an old chart is used anywhere, every drawing is made for Asterism.
- **It is not** a journal in which every entry becomes a star of a yearly sky; [Constellation Journal](https://www.producthunt.com/products/constellation-journal) is one. Here the visitor draws the figure, and it opens the book.

By **night** the plate is `midnight`, darkest at its edges, with a deep blue light behind the book that has a little warm gold right round it. Its stars are pale blue, white, warm yellow, and now and then orange. The stars on the cover wait, pale and pressed into the leather, until they are touched; those in the sky run at the head of their trails, and the page stars among them stand still and burn gold. By **day** the plate is `ivory`, with the fibre of old paper, brighter round the book; trails and stars are ink, thick and thin, some with a wash of a map colour laid along them, the dust is gold leaf that glitters as it turns, and the book lies on it with a warm shadow. The day is not a lighter night: it is a printed sheet on a table, and the shadows of clouds pass over it.

## Design Principles

1. **The visitor's hand comes first.** The first thing on the screen answers the pointer. Watching comes after doing.
2. **The page belongs to the visitor.** While a page is being filled, the sky moves far off, dim and slow, and the tools stay at the edge.
3. **Gold is earned.** Bright gold marks what the visitor made, what is selected, and the one primary action. The edges of the controls are `brass`, dull beside it.
4. **Everything has its place.** The controls stand in one dock, and it is the same dock all the way; nothing lies scattered over the sky.
5. **Movement explains.** Things come from where they were and go back there: the line becomes foil, the light comes out of the pages, the book closes over what was written.
6. **One wonder at a time.** Each moment has one movement to look at; the rest waits.
7. **Never lose a page.** Saving, storage, and removing are said in plain words, without a flourish.
8. **Beautiful and light, on every device.** Neither pays for the other: a costly effect is first built another way that looks the same, and only when no other way is left does the PO choose between the two (NFR-11).

## Color

Black and white are the workspace's two. The rest are the plate, its paper, its metals, and the tints with which charts were coloured by hand.

| Token | Value | Use |
| --- | --- | --- |
| `black` | `oklch(0.17 0.008 50)` | Printed ink, text and icons on light surfaces and on `gold` |
| `white` | `oklch(0.93 0.012 85)` | Text and icons on dark surfaces, the plain page |
| `midnight` | `oklch(0.22 0.05 245)` | The sky by night, one map colour |
| `ivory` | `oklch(0.93 0.025 85)` | The sky by day |
| `gold` | `oklch(0.78 0.11 85)` | Foil, the line between stars, the primary button, the selected tool |
| `brass` | `oklch(0.56 0.10 75)` | The engraved lines by day, the clasp |
| `silver` | `oklch(0.80 0.012 245)` | Silver foil, star dust, the unlit stars on the cover |
| `star-blue`, `star-white`, `star-yellow`, `star-orange` | `oklch(0.87 0.05 245)`, `oklch(0.96 0.008 240)`, `oklch(0.91 0.065 92)`, `oklch(0.83 0.09 62)` | The stars and trails of the night sky, and nothing else |
| `leather` | `oklch(0.27 0.06 250)` | The book, a little lighter and bluer than the sky it stands in |
| `rubric` | `oklch(0.50 0.14 30)` | Map colour: the red of chart titles and wax |
| `rose` | `oklch(0.74 0.09 20)` | Map colour |
| `ochre` | `oklch(0.70 0.11 70)` | Map colour |
| `verdigris` | `oklch(0.62 0.08 185)` | Map colour: the green of old copper |
| `dusk` | `oklch(0.48 0.09 255)` | Map colour |

The **map colours** are `rubric`, `rose`, `ochre`, `verdigris`, `dusk`, and `midnight`.

The interface uses these through role tokens:

| Role | Dark | Light | Use |
| --- | --- | --- | --- |
| `surface` | `midnight` | `ivory` | Panels, menus, dialogs |
| `surface-dim` | `oklch(0.17 0.04 245)` | `oklch(0.88 0.03 85)` | What the sky dims to behind an open book, wells |
| `surface-raised` | `oklch(0.30 0.055 245)` | `oklch(0.955 0.018 85)` | Controls on a panel |
| `text` | `white` | `black` | Text and icons |
| `text-muted` | `oklch(0.78 0.03 245)` | `oklch(0.42 0.03 60)` | Hints, page numbers |
| `border` | `oklch(0.60 0.05 245)` | `oklch(0.55 0.04 75)` | Edges of controls |
| `action` | `gold` with `black` text | `gold` with `black` text and a `brass` edge | The one primary action of a view |
| `danger` | `oklch(0.75 0.14 28)` | `oklch(0.50 0.17 28)` | Removing, errors |
| `success` | `oklch(0.79 0.10 165)` | `oklch(0.44 0.08 165)` | Saved, done |
| `focus` | `oklch(0.86 0.09 220)` | `oklch(0.45 0.10 250)` | The focus ring; on the cover's leather the dark value in both modes |

On `ivory`, `gold` has too little contrast to carry a line or an icon by itself (1.6:1): there it is always a filled surface with a `brass` edge.

A page's own colours do not change with the mode. The ink and marker colours a visitor picks from are the map colours, `black`, `white`, a deep and a light tone of each map colour, and a free colour picker; `gold` and `silver` are finishes and not colours. Paper has four colours of its own and no picker (Papers).

## Typography

| Role | Typeface | Size and weight |
| --- | --- | --- |
| The application's name | Antonio | 700, upper case |
| The line beside the book, dialog titles | IM Fell Double Pica | 400; 48/54 px on the laptop, 34/40 px on the phone; 26/32 px in dialogs |
| The title field of the book | IM Fell English, italic | 400; 18/24 px |
| Interface text | Instrument Sans | 500; 16/24 px |
| Labels and hints | Instrument Sans | 600; 14/20 px |
| Page numbers, counters | Instrument Sans with tabular figures | 600; 14/20 px |

The Fell types were cut in the century of the great star atlases and keep the unevenness of metal type. They are for titles and never for a control. Interface text is never below 14 px. The mark ⁂ is used as an ornament between parts of a long panel, never as a logo.

**Typefaces for the visitor's text**, all from Google Fonts under open licences, in five groups:

| Group | Typefaces |
| --- | --- |
| Handwriting | Caveat, Kalam, Reenie Beanie, Shadows Into Light, Homemade Apple |
| Marker | Permanent Marker, Rock Salt, Covered By Your Grace |
| Old print | IM Fell English, IM Fell Double Pica, Cinzel, Playfair Display, Lora, Young Serif |
| Typewriter | Special Elite, Courier Prime, Cutive Mono |
| Plain and loud | Instrument Sans, Nunito, Bagel Fat One, Shrikhand, Chango |

A new text box starts in the style Handwriting: Caveat, 44 units high on a page 1080 units wide, with a line spacing of 1.25: about 23 px on a laptop and 15 px on a phone. The lines of lined paper stand 55 units apart, so writing in the starting size keeps their pace. On lined and squared paper every text box keeps it: its lines are one pace apart, or as many whole paces as its size needs, and its letters stand 6 units above the line of the paper, close to it and never on it. The paper decides this whenever the page is drawn, and the text keeps its own line spacing for the day it lies on another paper. Where the wider pace would push a text box past the bottom of the page it moves up; one that is too long for that keeps its own spacing. Sizes up to 50 units take one pace. On lined paper no writing stands below the last line: what does not fit above it goes on to the next page. "Move up" and "Move down" move a box by one line there. Tilted text goes free.

### Ready Styles

| Style | Typeface and size | Spacing | Colour and finish | For |
| --- | --- | --- | --- | --- |
| Gold title | Cinzel 600, 84 units | Letters +4%, lines 1.1 | Gold foil | The title of a page |
| Chapter | IM Fell Double Pica, 72 units | Lines 1.1 | `black` ink | A heading |
| Map note | IM Fell English italic, 34 units | Letters +2%, lines 1.3 | `rubric` ink | Captions, places, dates |
| Handwriting | Caveat 500, 44 units | Lines 1.25 | `black` ink | Everyday writing |
| Letter | Homemade Apple, 34 units | Lines 1.6 | `dusk` ink | Something addressed to someone |
| Typed | Special Elite, 34 units | Lines 1.4 | `black` ink | Notes, tickets, recipes |
| Marker | Permanent Marker, 56 units | Lines 1.15 | `midnight` ink | Loud words |
| Plain | Instrument Sans 500, 34 units | Lines 1.45 | `black` ink | Long text |

The text panel shows each as the words "Clear skies" set in that style on a scrap of paper, not as a name in a list.

**Foil** is a picture of real foil, pressed a little into the paper: broad soft reflections, a fine crackle, small gaps at the edges of the letters. It lies still on the page, so that it looks the same in every export.

## Layout and Spacing

- **Spacing:** 4 px steps: 4, 8, 12, 16, 24, 32, 48, 64.
- **Radii:** 4 px on controls, 8 px on panels and the dock; only colour swatches are round.
- **Depth:** three levels. Every plate is of the material below, with one soft shadow. Level 1 for controls, 2 for panels, 3 for what is being dragged.
- **Touch targets:** at least 44×44 px on touch screens. The stars on the cover of a phone may stand closer, at least 38 px apart on a window of 360 by 800 or larger: the nearest one answers.

**Page format.** Every page is 3:4 upright, 1080×1440 units. Everything on it is placed in these units and scaled as a whole, so a page looks the same at every size.

The laptop is designed first. The phone gets the same features in a layout of its own, made for a thumb.

| Region | Laptop, from 1024 px | Tablet, 768 to 1023 px | Phone, below 768 px |
| --- | --- | --- | --- |
| The closed book | The book in the middle, 68% of the window's height; on a window too low for the words below it, the book gives way to them and stands a little higher. Between it and the dock one line of text while it is unopened, and nothing once it has gold | The book at 60% of the window's height, on a larger tablet with touch too | The book at 72% of the width, with sky on every side of it; the line and the dock below |
| Open book | Two facing pages, centred before the dimmed sky | Two facing pages held sideways, one upright; where one page is shown the book takes 92% of the width, with sky on every side of it | One page; the book takes 90% of the width, and sky is seen on every side of it. Where one page is shown, on either device, what runs on to its left fades into the sky |
| Dock | One plate at the bottom, in the middle | The same | The same, as wide as the window less 8 px on each side, above the system bar |
| Sticker, paper, and photo panels | A plate at the left edge, 340 px wide; the book moves aside and stays whole | A plate from the bottom, 45% high | A plate from the bottom, 55% high; the page moves up and stays in view |
| Text panel | A plate at the right edge, 320 px wide | From the bottom, 45% high | From the bottom, 55% high |
| Top row, open book | A thin row of the same plate: close at the left; the title, which is also its field, and the saved state in the middle; undo, redo, Share at the right | The same | The same, the saved state as its sign alone |
| The application's name | The logo and the name, small and quiet, in the upper left corner of the sky; never over an open book. It is the only thing there | The same | The same |

**The dock.** All that can be done stands in it, and it changes with what is before the visitor; the plate keeps its place, and its width eases to what it holds. Each piece is an icon with its name under it.

| Before the visitor | In the dock |
| --- | --- |
| A book never opened | "Draw one for me"; from the first star joined by hand "Take back" in its place; from the third star "Open the book", the primary action; then Sky, Theme, Report |
| A closed book with its gold | Title, New book, Sky, Theme, Report; open a book file and save the book file behind one piece, File. On the phone at most five stand there, the rest behind "More" |
| An open book | Write, Stickers, Photos, Draw, Paper, Pages; parted from them by an engraved line the page buttons with the page number between them, and on the laptop Sky. On the phone the page buttons are the upper row of the same plate, and Sky stands in the page overview |
| An item that is selected | The settings of that item. Writing: typeface, size, B, I, U, colour, alignment, "More". Every item: "Adjust", forward, back, copy, remove. Last "Done", the primary action. On the phone it slides sideways, and while text is typed it stands on the keyboard |

A tool stands in the dock only once it works. "Adjust" opens a second row with the buttons that move, widen, and tilt without a drag. "Theme" opens three pieces over the dock: light, dark, system. In a window lower than 500 px the dock holds icons without their names.

**Panels in odd windows.** A window wider than it is high and lower than 500 px has the panel at the left, 45% of its width and at most 340 px. A panel from the bottom holds the page buttons in its head, beside its name.

No feature is left out on any device.

## Interface Components

**Material.** The controls are pieces of one instrument, such as a navigator took the stars with: by night a plate of `midnight` with a fine engraved edge of `brass`, a second hairline 4 px inside it, and at the corners a small cut ornament; by day a plate of `ivory` with the same edge. The piece in use is a piece of gold let into the plate, with `black` engraving. Plates are exact and still: they have an edge that catches a little light at the upper left and one soft shadow, and no gears, rivets, glass, or blur. Every control of the application is of this material and drawn for it: buttons, sliders, swatches, fields, menus, dialogs, notices, and scroll bars. None is left as the browser or a library draws it.

- **Focus ring.** A line of `focus`, 3 px wide, 2 px outside the outline of the piece and following it, with a small four-rayed star set into its upper right corner. It has at least 3:1 against what lies on both sides of it.
- **Tooltip.** A small engraved plate with the name of a piece that shows its icon alone, and its key where it has one. It comes after 500 ms under a pointer and at once with the keyboard's focus, and goes with Escape; on a touch screen a long press shows it. A piece with its name under it has none.
- **Waiting.** No spinner, no straight bar, and no grey blocks. A plate that opens stands at once, and what it holds fades in; from 300 ms on a light runs round its edge until all is there. What takes seconds, such as an export, shows a line of stars that turn gold one after another, with the share in figures.
- **Error.** It stands where the thing went wrong: a small star with a broken ray in `danger`, one sentence that says what happened, and the one action that helps.
- **Empty.** One line that says what will be here and how it gets there, under a small engraving in fine lines; never an empty plate.
- **Views in place of the book.** A book that cannot be read, a book open in a second tab, and an error of the whole page keep the sky and the closed book; the sentence stands under the book and the way on in the dock.

**Icons** are Asterism's own, one set drawn for it in the hand of an old engraver: on a grid of 24, a line that swells and thins slightly between 1.25 and 2 units, open ends cut like a burin's, and one small four-rayed star where the meaning allows it. Each is recognised at 20 px without its name, and the set is made as any asset is (Craft of Every Asset). When a piece is pressed or comes into use, one stroke of its icon is drawn anew, once, in 120 ms; with reduced motion it only changes its colour. Asterism shows no logo of another brand.

| Component | Variants | States |
| --- | --- | --- |
| Button | Primary (`action`), plain (`surface-raised`), danger | Hover brightens the hairline; pressed sits flat; focus shows a 3 px ring; disabled drops to 45% opacity with no shadow; busy lets a light run round its edge and keeps its width. A button that disables itself hands the focus to its neighbour |
| Star | Unlit, near, joined, last joined | It brightens and opens its rays toward a near pointer; joined it is gold; focus shows the ring; its name for a screen reader is its number and its place, "Star 3, upper left" |
| Dock | The four of Layout | Changing from one to the next: what was there fades, the plate's width eases, what comes fades in, together 280 ms. The piece in use is gold |
| Panel | Left, right, bottom | Opening, open, closing; one at a time |
| Paper panel | Papers, then colours, then "Use for all pages" | It acts on one page: where two pages lie open its head offers them by number, and it starts at the page last written on. Both rows begin and end at the same two edges. In the plate at the left the papers are upright pieces in the shape of a page, three in a row, large enough to see their grain, and the four colours stand in one row below them. In a window 768 px or wider and up to 896 px high, a panel from the bottom shows papers and colours in one row |
| Selection frame | Text, sticker, photo, drawing | It lies on the item's own edge, and nothing floats beside it. Writing, whole photos, tape, and drawings have four engraved corners of gold and no full box; a sticker and a cut-out have a thin gold line round their own shape. The handles sit on that edge: four at the corners change the size, a small star on the upper side tilts, and on writing one on the left and one on the right set the width. On touch screens two fingers do the same. While the item is dragged only the corners stay. Every line and handle has a thin dark edge, so that it is seen on each of the papers. A copy lies just under its original, by whole lines on lined and squared paper, or above it where there is no room below |
| Adjust row | Move left, up, down, right; narrower, wider; tilt left, tilt right | A second row of the dock, so nothing needs a drag (WCAG 2.5.7) |
| Sticker sheet | Groups, "My stickers", tape rolls, search result | Empty search: one line and a way to clear it; a peeled sticker leaves its outline behind; an empty "My stickers" shows how to cut one out |
| Swatch row | Ink, paper, marker, finish | Selected: a ring and a tick |
| Slider | Size, width, letter spacing, line spacing | Shows its value while dragged; a double click sets it back |
| Page overview | Thumbnails, each with its number; add, move, and remove | Current page marked; dragged page lifts, and two buttons move it without a drag; an empty page shows its paper; a removed page leaves a notice with "Undo". It opens with the keyboard on the page the book lies open at, and an added page goes after the page in use and takes its paper |
| Title | On the closed cover, in the top row of the open book | "Title" in the dock lets the visitor type on the cover itself: the book holds still, a caret stands in the title's place, and each letter comes in gold; Enter, "Done", or a click elsewhere ends it and a light runs over it. On the phone the book moves up until the place stands above the keyboard. Empty it reads "Give it a title" in muted text while it is typed in, and nothing otherwise. Up to 60 characters; a long title takes up to three lines and then a smaller size. A click on the cover opens the book, on its title too |
| Invitation | First page of a book without any item | One line of printed text in the middle of the page; it goes as soon as a first item is there, or while a tool is in use |
| Share panel | Picture, PDF, video, book file | One line on what each is good for; a preview that is the real result; progress with "Cancel"; then "Share" and "Download" |
| Dialog | Start a new book, make a file's book one's own | Closes with Escape; focus stays inside |
| Notice | Saved, warning, error | An error stays until dismissed |
| Reminder | One line beside the closed book | Stays until the file is saved or it is put away for a week |


## Things Made for Asterism

### Craft of Every Asset

Stickers, tape, papers, the book, and the ready styles are finished work, each made and refined by itself. None is a placeholder, a quick shape, a scan, a font's glyph, or a variation made by changing a colour. An asset is done when all of these hold:

1. **It is recognised at once** by its outline alone, at 64 px, without its name.
2. **It is made of something.** An object sticker has real form, a material that answers light, and a shadow where it touches the paper. An engraving is built of lines that follow its form and swell with the shade, as a burin cuts them, with a tint laid slightly out of register.
3. **It has a detail worth finding** when it is enlarged: a maker's thumbprint in the wax, a second star in the whale's eye, a worn edge on the brass.
4. **It is drawn, not assembled.** Curves are drawn for this shape, not put together from circles and rectangles, and no two halves mirror each other exactly.
5. **It belongs.** Beside the others of its group it has the same scale of detail, the same light from the upper left, and the same colours, and it is still a drawing of its own.
6. **It holds at every size:** clear at 64 px in the catalogue, sharp when it fills half a page and in an export at 1080 px.

How it gets there: study what the real thing looks like, draw it, render it, look at it large, at its real size, and beside its group, write down what is weakest, and redo that. At least two such rounds for each asset, and the weakest quarter of a group gets a third. The PO judges the result at staging, and an asset the PO rejects is drawn again, not adjusted.

### The Book

There is one, so it gets all the care that several would have shared: boards with a real thickness and softly rounded corners, fine goatskin in `leather` that is softer and shinier where hands would hold it, a spine with five raised bands, gilt page edges, head bands of silk in `rubric` and `ivory`, a brass clasp on the fore edge, endpapers printed with the chart.

An **unopened** cover carries 16 stars pressed blind into the leather, faint in `silver`, scattered so that every way of joining them makes a good figure: no two on one line with a third, none closer than 15% of the cover's width to another, none near the edge. Once joined, the figure is gold foil and the stars that were not used sink back until only their pressure can be seen in a slanting light.

The title stands below the figure, never touching it even with three lines, and again on the spine, in IM Fell Double Pica. Figure and title are stamped: they lie a little under the surface of the leather. A cover without a title keeps the place empty, and does not look as if something were missing.

### Papers

Five, and no more: *plain* (smooth, with the faintest tooth), *textured* (heavy handmade cotton paper: a grain that catches the light, a few fibres, soft hollows), *lined*, *squared*, and *dotted*. The last three share the pace of 55 units. Lines, squares, and dots are printed, thin and a little uneven in their ink, never drawn like a grid on a screen.

Each comes in four neutral colours, and no other can be picked: white (`white`), cream `oklch(0.88 0.04 85)`, grey `oklch(0.78 0.006 85)`, and black `oklch(0.23 0.008 50)`. The starting ink is `black` on the three light ones and `white` on black, with a contrast of at least 4.5:1; writing left in the starting ink follows when the paper's colour changes, and any other colour stays as it was picked. The page is shown as a small piece of the real paper in the panel, not as a name. "Use for all pages" stands below the choice.

### Stickers

72 stickers in nine groups, mixed in every group from two makes: **object stickers**, which look like small real things (wax, enamel pins, brass charms, foil, pressed paper), and **engravings**, printed in ink on paper, tinted by hand, with a pale die-cut edge.

| Group | Count | What is in it |
| --- | --- | --- |
| Heavens | 12 | Phases of the moon, a sun with rays, planets, a comet, an eclipse, a cluster, a shooting star |
| Creatures | 10 | Bear, lion, whale, swan, scorpion, dragon, hare, horse, fish, owl, each with the stars that make its figure |
| Paper and seals | 12 | Labels, tickets, postage stamps, a torn piece of a chart, photo corners, an envelope, wax seals |
| Flowers | 6 | Flowers and leaves, pressed and engraved |
| Table | 6 | Coffee, cake, fruit, a bowl of noodles, bread, a teapot |
| Journeys | 6 | Suitcase, train, boat, tent, mountain, signpost |
| Celebrations | 6 | Candle, balloon, gift, garland, a glass, a crown |
| Weather | 6 | Cloud, rain, snow, wind, a rainbow, an umbrella |
| Marks | 8 | Arrows, hearts, an exclamation, a frame, a bracket, underlines |

The first three groups carry the theme, the other six serve any page. None carries a brand, readable small print, or an emoji.

**My stickers** are the visitor's own cut-outs: a photo inside the line they drew, smoothed a little, with the same pale edge and shadow as an engraving.

**Tape** comes in eight rolls: plain in three map colours, stars, hours of the chart, waves, a woven one, and gold foil. It is slightly see-through, darker where it overlaps, and torn at both ends.

### The Asterism Mark

The name in Antonio 700, upper case, in `black` or `white`, whichever the background carries better, 28 px high at 1080 px wide, centred below the page. It stands on the background, never on the page.

## Motion

| Movement | Duration | Curve |
| --- | --- | --- |
| Control feedback | 120 ms | `cubic-bezier(0.2, 0, 0, 1)` |
| A panel sliding in, out | 280 ms, 200 ms | Long soft end; none overshoots |
| A star answering the pointer | 160 ms | Eases out |
| The line reaching a star | 140 ms | Snaps the last 24 px |
| Gilding | 900 ms | Runs from the first star to the last and settles |
| The clasp and the cover | 1,500 ms | The clasp first, then the cover with weight |
| A new book | 2,000 ms, always seen in full | The book rises a little and tilts, the gold leaves it, it settles, the clasp locks |
| The dock changing | 280 ms | Long soft end |
| A page turning | 700 ms by button; follows the finger while dragged | Eases out; the paper lags at its free edge |

- Movements have weight and no bounce: this is brass, leather, and paper.
- What the visitor waits for can be cut short, and is never cut off: during the opening or the closing a click, a tap, Enter, Space, or Escape makes the same movement run on to its end in under half a second, easing up and down through all that lies between, with no jump and no cross-fade. A second press changes nothing. Turning the device or giving the window another width ends it at once; the bars and the keyboard of a phone's browser, which come and go and change only the height, do not touch it. A click during a page turn lands it. The one exception is the change to a new book, which is always seen in full.
- **The closed and the open book are one book.** From the first frame of the opening to the last, and back, one and the same book is seen: whole from the first frame, with every part of its cover there, never two pictures over each other, never a gap or a blink, on every phone and tablet and in every browser on them as on the laptop. The pole of the sky does not move.
- **Waiting is hidden before it is shown.** Everything an opening needs is made ready while the book waits, so a click opens it at once. Where a slow device or network is not ready, light runs from star to star along the gold figure, again and again, from 150 ms after the click until the clasp gives way.
- The sky moves all the time and never takes a frame from the book: the opening, a page turn, and a stroke being drawn come first.
- **Reduced motion:** gilding, the cover, and the page turn, and the change to a new book become a 150 ms cross-fade; the sky holds still, and near trails only brighten. "Sky" in the dock does the same for the sky alone.

## Effects

| Effect | What the visitor sees | Where it is used | Settings | Tablet and phone |
| --- | --- | --- | --- | --- |
| Star trails | Each star runs clockwise round the pole at a pace of its own and draws its trail behind it: brightest at the star, thinner and fainter toward its end, with the small unevenness of light on film. Fast ones overtake slow ones. They lie in three depths, which shift against each other as the pointer moves | The sky | About 900 trails on a laptop, each at a distance of its own from the pole, of 10° to 120°, 0.6 to 2.6 px wide. Strength from 5%, hardly there, to 100%, which only a star's head reaches, its trail stopping at 85% by night: many faint ones, some middling, about 25 that shine. One turn in 1 to 5 minutes, no two the same. By night three in ten `star-blue`, four `star-white`, two `star-yellow`, one `star-orange`; by day `black` and `brass` ink from about 25% to 70%, so that the faint ones still read on ivory, one in six with a wash of a map colour. Shift of 4, 10, and 22 px over the whole window | About 500 trails on a tablet, 350 on a phone, where each star and trail is 1.6 times as strong and 1.3 times as wide; the same paces; the shift follows a finger drawn over the sky and eases back; no use of the motion sensor |
| Star at the head | A bright point with a fine glow round it, never a disc and never a drawn star. The few brightest have a cross of two thin rays, as in a telescope's picture. Single stars brighten and dim, each in its own time | Every trail | Point 1 to 3 px; glow 4 to 14 px, by its strength; the cross on about 12 of them, 16 to 40 px long; twinkling up to 30% of a star's strength. By day a point of ink with a fine ring of its own colour | The cross on about 6 |
| Sky that is stirred | Where the pointer passes, the trails light up and bend after it, and the star dust parts and swirls behind it like stirred water; both ease back, and the dust flows on | The sky, wherever no control and no book lies | Reach 180 px, light up to 95% at the middle, trails bent up to 24 px with the speed of the pointer, in a smooth bell round its path; the light is full while the pointer moves and eases to a third while it rests, and a lit trail swells a little; back in 900 ms with a long soft end. Dust pushed up to 60 px and turned, back in 1,600 ms | Reach 120 px, under a finger drawn over the sky |
| Race of stars | A click on the sky sets the stars round it off: a short flash at the place, and each of them flares, leaps ahead clockwise, and runs one whole lap round the book at a pace of its own, overtaking and overtaken, never in line, until it is back where it was and dims to what it was. Trails they pass light up for a moment | The sky | 15 to 25 stars from within about 220 px of the click, a few of them at other distances from the pole; one lap in 3 to 6 s, most in about 4, setting off within 250 ms of each other and slowing at the end; at full strength, 1.6 times as wide and at least 2.2 px, the trail up to three times as long and at least 75° at its fastest; at most two races at once, a third takes the oldest's place | A tap; 10 to 15 stars, chosen so that some of them are in sight all the way round |
| Comets | Now and then one of the running stars turns into a comet: it flares, gathers speed, runs a lap with a long bright tail that sheds sparks of dust, and falls back into its own pace as the star it was | The sky, by day in ink and gold | One every 6 to 12 s, seldom two at once; a lap in 6 to 9 s; tail of 60° to 100°; never while stars are being joined on the cover, and never over the book or a text | One every 8 to 15 s |
| Whirl of star dust | Thousands of the finest stars and a pale haze turn clockwise round the book in long, loose arms, faster near the book and slower far out, and never stand in a pattern that repeats | The sky, behind the trails | By night about 12,000 points of 0.5 to 2 px in `silver` and `star-white`, up to 50%, with a few young stars in the arms up to 100%, and a haze between `midnight`, `dusk`, and `silver`, never stronger than 20% over the plate; by day gold leaf in `brass` and `gold`, each grain flashing as it turns. One turn of the arms in about 4 minutes, the inner dust in about 90 s | About 7,000 points on a tablet and 4,000 on a phone; the haze drawn coarser |
| Light behind the book | A soft light has its middle behind the book, so that the book stands out from the sky and seems to be what everything turns round | The sky | By night a deep blue, about `oklch(0.36 0.09 245)`, that fades into `midnight` by two thirds of the way to the window's edge, and round the book a rim of `gold` at 14% at most, 40 px wide; it breathes by a tenth in about 12 s. By day the ivory is lighter there, with the same rim in `brass` | The same |
| The sky wakes | On arrival the stars are points, and their trails grow behind them into arcs. The book is there and answers from the first moment | The first paint of a visit | About 2 s, the bright ones first; not with a view that comes back from the open book | The same |
| The sky surges | As the cover lifts, the whole sky leaps ahead with it, trails and dust, and then comes to rest, dimmed, behind the pages. On closing it wakes the same way, gentler | Opening and closing | On the movement's clock: strongest at a third of the way, each star 25° to 70° further on than its own pace would have it, and trails up to twice as long; at rest when the camera arrives | The same |
| Light over all the stars | When the figure on the cover has turned to gold, a wave of light goes out from the book, and every star it passes flares in gold and settles | After the gilding | A soft ring 160 px wide, from the book's edge to the window's corner in 1,200 ms | The same |
| Shadows of clouds | Wide soft shadows cross the ivory sheet, as on a table by a window | The sky by day | `black` at 6% at most, 15 to 25 px a second, one or two at a time | The same; on a phone held upright both cross below the book |
| The sky behind an open book | The same sky, dimmer, softer, and slower: the eye stays on the page, and a glance beside it still sees the sky move | Around the open book | Half the pace, all of it at half its strength, no shift of the depths; a comet about every 30 s, at half its light. Stirring and races go on at half their light and a third of their bend, and not at all while the visitor writes, drags, or draws; it slows and dims together with the opening of the book and wakes with its closing | The same, above and below the page |
| Gold that rises | On a new book the book lifts and tilts, the foil of figure and title loosens from the cover in flecks, streams up, and goes out among the stars; the pressed stars stay behind, unlit | "Start a new book" | 2 s; about 200 flecks, all from where foil lay; the page stars go out with the last of them | 80 flecks |
| Star that answers | A star on the cover near the pointer opens its rays and brightens, and a thin line reaches out to it | Joining, on the cover | Reach 90 px; rays grow by 60% | Reach 56 px, shown above the finger |
| Line of gold | From the last star a taut thread reaches to a star the pointer is near, or follows the pointer while it is dragged. It never hangs on a pointer that only moves, and once the figure is ready it is gone as soon as the pointer turns away. When it meets a star it lies down on the leather as a line of gold, with a spark that runs along it | Joining | Line 2 px at a book 600 px high; spark 240 ms | The same |
| Gilding | The finished figure presses into the leather and a wave of light runs through it from the first star to the last; where it passes, thread becomes foil and a few flecks of leaf drift off | After the last star | 900 ms; about 60 flecks, gone in 1 s | 24 flecks |
| Leather (normal mapping + roughness map) | Grain, pores, softer and shinier where hands would hold it | The book | One texture set | Smaller textures |
| Gold foil (metalness + environment light) | Dull from one side, blazing from the other as the book tilts under the pointer | Constellation and title on the cover, page edges, clasp | Roughness 0.22 to 0.38 with a fine crackle; the book tilts up to 6° toward the pointer, once it has gold; while stars are being joined it holds still and only the light moves | It tilts by itself, once, slowly, when the visitor arrives, and follows a finger dragged beside it |
| Clasp | The brass piece turns and falls open with weight | Before the cover | 320 ms | The same |
| Light from the pages | As the cover rises, warm light pours from the gap, lies on the inside of the board and on the visitor's side of the sky, and settles into plain paper; by day the sky round the book sinks a little on a laptop, so that the light reads on ivory | Opening | Strongest at a third of the way, gone when the camera arrives; a light with a soft shadow and two gradient sheets, no fog and no bloom | One gradient sheet |
| Soft shadows + ambient occlusion | The book stands on the sheet by day and in the air by night; joints and bands are darker | The book | One key light from the upper left; occlusion baked | Smaller shadow map |
| Cover open | The cover swings, and nothing swings with it: the pages lie still. Where two pages lie open, the first of them lies on the inside of the board and goes over with it as one piece; where the book opens further in, the leaves before that place go over with the cover as one block. The camera rises until it looks straight down | Opening | Part of the 1,500 ms; light evens out as the camera arrives | The same |
| Seamless hand-over | Nothing: the 3D page and the flat page being filled are the same to the eye | Whenever a page comes to rest or starts to turn | The page's material goes from lit to its exact colours over 200 ms, then the flat page takes its place at the same position | The same |
| Page turn | The sheet bends from the corner that is held, shows its back, and falls; the pages under it are shaded by it | Open book | A curved fold that follows the pointer; the sheet has a front and a back with the real content of both pages | One page at a time, the same bend |
| Page star | A star in the sky near the book turns gold, with one ring that widens and fades | On closing the book after it gained filled pages | 500 ms each, 80 ms apart, at most 8 one by one and the rest together; 60 places in the sky, nearest to the book first, none under the book, a text, or a control | The same |
| Night to day | The plate pales from the middle outward, gold lines turn to ink, the book's shadow appears | Changing the theme mode in the sky | 900 ms; in an open book the interface changes in 200 ms and the sky follows unseen | A cross-fade of 400 ms |
| Sticker peel + press | A corner lifts, the sticker curls off its sheet and follows the pointer with a shadow; let go, it lies flat | Sticker catalogue to page | Peel 260 ms; tilt follows the speed of the drag up to 8°; press 160 ms with a 3% squash. An object sticker lifts whole instead of curling | The same under the finger, held 40 px above it so it stays visible |
| Cut-out | A dashed line follows the finger around the subject; when it closes, the piece lifts out of the photo, its pale edge appears, and it falls onto the page | Cutting a photo into a sticker | The line snaps shut within 40 units of its start; lift 320 ms, landing 160 ms | The same; a loupe beside the finger shows the line under it |
| Tape pull | The tape unrolls from its roll to the pointer, tight and straight; let go, it tears and lies flat | Tape from the sticker catalogue to page | Tear 180 ms with a jagged end that differs each time; angles snap lightly at 0° and 90° | The same |
| Ink stroke | The line swells and thins with speed and pressure; marker overlaps darken; gold ink shows the same foil as writing | Drawing | Pen 4 to 24 units, marker 16 to 80 units at 55% opacity, gold 6 to 30 units; one stroke never darkens itself | The same; a stylus gives real pressure |

Techniques for realistic scenes that Asterism leaves out: planar reflection, caustics, volumetric fog, emissive bloom, glass, live depth of field, and rim light. The light from the pages is made of a real light and gradients, because fog and bloom cost a phone the most and would blur the engraved line.

## Accessibility

- WCAG 2.2 level AA. Text has a contrast of at least 4.5:1 and controls at least 3:1; every pair in the role table meets it.
- The stars on the cover are real buttons in reading order, and one stop for the Tab key. Arrow keys move to the nearest star in that direction, Enter joins it, Backspace takes the last step back, and "Open the book" ends it. How many stars are joined is announced. "Draw one for me" makes a figure without any of that.
- The closed book is a real button, "Open the book", with its title. The number of filled pages is said in text, so the page stars carry no information of their own.
- Keyboard in an open book: Tab moves between items on a page in reading order, arrow keys move the selected item by 8 units (1 with Alt), `+` and `-` change its size, `[` and `]` tilt it, Delete removes it, and with nothing selected the arrow keys turn the page.
- Words that stand on the turning sky (the line of a first visit) are parted from it letter by letter with the surface colour, so that no star turns into a letter.
- Screen readers read a page as its text boxes in reading order, photos with the description the visitor gave, and stickers by name.
- Status messages (saved, exported, storage full) are announced without taking the focus.

## Voice and Tone

Short, calm, and concrete. A little wonder is welcome in the sky and never appears in a warning. Words name the thing: book, page, star, sticker, never "project", "canvas", or "asset".

| Moment | Right | Wrong |
| --- | --- | --- |
| An unopened book | "Join the stars to open it." | "Welcome to your creative journey!" |
| Fewer than 3 stars | "Two more stars.", "One more star." | "Minimum 3 nodes required" |
| A figure is ready | "Open the book" | "Submit" |
| Not wanting to draw | "Draw one for me", then "Draw another" | "Skip onboarding" |
| Undoing a step | "Take back" | "Undo last node" |
| The first page | "Write, stick, draw. It's yours." | "Get started by adding your first element" |
| The title | "Give it a title" | "Please enter a project name" |
| Saved | "Saved" | "All changes synced successfully" |
| Not saved yet | "Saving" | "Sync in progress" |
| A change that could not be saved, in the open book | "Not saved" | "Sync failed" |
| Backup | "Your book lives in this browser. Save a file of it, in case it forgets." | "Export your data to avoid data loss" |
| Reminder | "'Summer in Bandung' has grown. Save a file of it?" | "Warning: 12 unsaved changes" |
| What to share | Picture: "For a feed or a story." Video: "Your book, opened and leafed through." PDF: "To print or to keep." Book file: "For a friend to open here and leaf through." | "Select export format" |
| A book from a file | "You're reading a book from a file. Your own is safe." with the button "Make it my book" | "Import successful" |
| Making it one's own | "Put this book in the place of yours? Yours has 24 filled pages." with the buttons "Save a file of mine first", "Replace mine", "Keep mine" | "Overwrite existing data?" |
| A file that is not a book | "This file isn't an Asterism book." | "Parse error" |
| Storage full | "This browser has no room left. Your last change isn't saved. Save the book as a file now." | "Oops! Something went wrong" |
| Storage refused | "This browser won't keep your book. It's gone when this tab closes." | "IndexedDB unavailable" |
| A book that cannot be read | "Your book can't be read. Nothing was deleted." with the buttons "Open a book file", "Start a new one" | "Data corrupted" |
| Starting a new book | "Start a new book? 'Summer in Bandung' and its 24 filled pages are gone for good." with the buttons "Save a file first", "Start a new book", "Keep this one". One page reads "its 1 filled page"; none, "'Summer in Bandung' is gone for good."; without a title, "This book and its 24 filled pages are gone for good." or "This book is gone for good." Afterwards a screen reader hears "A new book. Join the stars to open it." | "Are you sure?" |
| The sky's movement | "Sky" in the dock, said to a screen reader as "Hold the sky still", then "Let the sky move" | "Disable animations" |
| A page removed | "Page 5 is removed." with the button "Undo" | "Are you sure you want to delete this page?" |
| Text at the end of a page | "Continue on the next page" | "Text limit reached" |
| Book open in another tab | "Your book is open in another tab. Fill it there." | "Error: resource locked" |
| Video not possible | "This browser can't make videos. A picture or a PDF works." | "Unsupported codec" |
