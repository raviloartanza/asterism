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

**One sky at two hours, and the visitor looks straight up into it.** By **night** hundreds of stars run clockwise round one pole, each at its own pace and each with its trail behind it, as dense and as true as in a photograph of a whole night; between and behind them a whirl of star dust turns the same way, like a galaxy with the book at its heart. By **day** one stands at the foot of a whirl of clouds and looks up into it: towers of cloud, heaped in a ring like walls, huge at the window's edge and smaller the higher they reach, bend inward to the eye, a hole of bright blue sky with the sun in it, and the book hangs right before that eye. The whole whirl turns clockwise as the stars do and is slowly drawn up into the light; birds cross its stream, and now and then rays of sun burst from behind one of the clouds. It is painted as the background of an animated film by Makoto Shinkai is: saturated noon blue, white edges that blaze, blue-violet shade in layers, and detail as far as one looks. The day holds nothing of the night, above all no star, and it is as deep, as alive, and as much of a spectacle by means of its own. Nothing in it is there all at once: clouds swell up at the edge and dissolve in the light of the eye, birds come out of a cloud and go into one, and what is taken away thins out. No figure stands in the sky: the only constellation is the one the visitor makes on the cover. It has no border: it goes on beyond the window. The book and its tooling keep the hand of an old atlas. The controls do not: they are plain, black or white, and step back behind both.

**One real book in front of it, and only one.** Bound in leather that belongs to the hour, midnight blue by night and the blue of the sky by day, tooled in gold, closed with a brass clasp, and lit like an object in a museum at night: one soft key light, a cool fill from the sky, and gold that answers every movement. It can be picked up, and the sky cannot. The pole of the sky lies behind the middle of the book, so the whole sky turns round it.

### Art Direction

The book is the whole application: it is there when the visitor arrives, it is what they touch first, and everything they make goes into it. Everything follows from one act: what is drawn becomes gold, and the gold opens the book.

- **Pushed:** the sky as a spectacle (by night many stars and great differences of brightness, length, and speed; by day cloud towering behind cloud, the pull of the eye, and light that comes through; at both hours one direction, and depth between the layers), the fineness of the engraved line, the weight and grain of the leather, the way foil goes from dull to blazing as it turns, the moment light comes out of the pages.
- **Softened:** the astronomy. There are no labels of real stars, no degrees to read, no lesson. The trails are there because they are beautiful. The stars look real and are not real ones, and each runs at a pace of its own, which no real star does.
- **Left out:** figures drawn into the sky, coloured nebulae, by night purple and turquoise gradients (the whirl of dust is pale and has no colour of its own), photographs of space, lens flares, showers of meteors, anything that flies or draws in against the turning, a ground that is only rings of colour round the book, by day whatever reads as a star or its trail, white lines, strands, or strokes in the blue, colours of dawn or evening, a sun with a hard disc, rain, rainbows, clouds like cotton wool or like smoke, flat clouds of two tones as in a cartoon, a whirl that threatens as a storm does (no lightning, no grey), a light or a bird that counts what the visitor has done, zodiac signs and fortune telling, runes, steampunk gears, and gold on everything. Bright gold is only what the visitor touched or made, and the piece that is in use.
- **References:** Johann Bode's [Uranographia](https://artsandculture.google.com/asset/bode-s-uranographia/jgEI3FxnmJMeBQ) of 1801 for the line, the stars, and the tints; [Shining](https://www.awwwards.com/sites/shining) for a book made of pages and light on the web. They are looked to for line, material, and light, never copied; no scan of an old chart is used anywhere, every drawing is made for Asterism.
- **It is not** a journal in which every entry becomes a star of a yearly sky; [Constellation Journal](https://www.producthunt.com/products/constellation-journal) is one. Here the visitor draws the figure, and it opens the book.

By **night** the ground is `midnight`, a deep blue round the book that has a little warm gold right at it, and nearly black at the window's edge; what lies between is no ring but fields of blue that pass through each other like ink in water. Its stars are pale blue, white, warm yellow, and now and then orange. The stars on an unopened cover wait, each with a small light in it, until they are joined; those in the sky run at the head of their trails. By **day** it is noon, and stays noon: `sunlight` right round the book, then the eye in `day-pale`, and between the clouds fields of blue that deepen through `day-blue` and `day-deep` to `day-cobalt` toward the window's edge. The clouds blaze in `cloud` along every edge that faces the eye, are `cloud-mid` in their bodies, and lie in `cloud-shade` and `cloud-deep` where they turn away from it, never in grey. Under and near a text the blue is never darker than `day-deep`, so that `black` can be read there. The book hangs before the sun, blue and solid, with its light all round it. The day is not a lighter night: it is another hour under the same sky.

## Design Principles

1. **The visitor's hand comes first.** The first thing on the screen answers the pointer. Watching comes after doing.
2. **The page belongs to the visitor.** While a page is being filled, the sky moves far off, dim and slow, and everything that is not the page stands at the edges and can be folded away.
3. **Gold is earned.** Bright gold marks what the visitor made, what is in use or selected, and the one primary action. Everything else of the interface is black and white.
4. **Everything has its place, and each place answers one question.** At the left: what can I add? Under the book: what does my hand do? At the item: what do I do with this now? At the right: how does it look in every detail? Left always adds, right always changes. No setting has to be looked for in two places.
5. **Movement explains.** Things come from where they were and go back there: the line becomes foil, the light comes out of the pages, the book closes over what was written.
6. **One wonder at a time.** Each moment has one movement to look at; the rest waits.
7. **Never lose a page.** Saving, storage, and removing are said in plain words, without a flourish.
8. **Beautiful and light, on every device.** Neither pays for the other: a costly effect is first built another way that looks the same, and only when no other way is left does the PO choose between the two (NFR-11).

## Color

Black and white are the workspace's two. The rest are the two skies, paper, metals, and the tints with which charts were coloured by hand.

| Token | Value | Use |
| --- | --- | --- |
| `black` | `oklch(0.17 0.008 50)` | Printed ink, text and icons on light surfaces and on `gold` |
| `white` | `oklch(0.93 0.012 85)` | Text and icons on dark surfaces, the plain page |
| `midnight` | `oklch(0.22 0.05 245)` | The sky by night, one map colour |
| `ivory` | `oklch(0.93 0.025 85)` | Photo corners on black paper |
| `gold` | `oklch(0.78 0.11 85)` | Foil, the line between stars, the primary button, the selected tool |
| `gold-day` | `oklch(0.86 0.11 88)` | The foil on the cover by day: a paler gold, as gilding is in sunlight |
| `brass` | `oklch(0.56 0.10 75)` | The clasp |
| `silver` | `oklch(0.80 0.012 245)` | Silver foil, star dust, the unlit stars on the cover |
| `star-blue`, `star-white`, `star-yellow`, `star-orange` | `oklch(0.87 0.05 245)`, `oklch(0.96 0.008 240)`, `oklch(0.91 0.065 92)`, `oklch(0.83 0.09 62)` | The stars and trails of the night sky, and nothing else |
| `sunlight`, `day-pale`, `day-blue`, `day-deep`, `day-cobalt` | `oklch(0.98 0.035 98)`, `oklch(0.88 0.065 215)`, `oklch(0.71 0.13 245)`, `oklch(0.60 0.15 252)`, `oklch(0.49 0.16 258)` | The sky by day, from the book to the window's edge, and nothing else |
| `cloud`, `cloud-mid`, `cloud-shade`, `cloud-deep` | `oklch(0.985 0.008 95)`, `oklch(0.88 0.04 258)`, `oklch(0.75 0.075 266)`, `oklch(0.64 0.095 266)` | The clouds, from the edge that faces the sun to the deepest shade |
| `leather` | `oklch(0.27 0.06 250)` | The book by night, a little lighter and bluer than the sky it stands in |
| `leather-day` | `oklch(0.49 0.11 240)` | The book by day: a sky blue deep enough that `gold-day` stands on it at 3:1 |
| `rubric` | `oklch(0.50 0.14 30)` | Map colour: the red of chart titles and wax |
| `rose` | `oklch(0.74 0.09 20)` | Map colour |
| `ochre` | `oklch(0.70 0.11 70)` | Map colour |
| `verdigris` | `oklch(0.62 0.08 185)` | Map colour: the green of old copper |
| `dusk` | `oklch(0.48 0.09 255)` | Map colour |

The **map colours** are `rubric`, `rose`, `ochre`, `verdigris`, `dusk`, and `midnight`.

The interface uses these through role tokens:

| Role | Dark | Light | Use |
| --- | --- | --- | --- |
| `surface` | `black` | `oklch(0.99 0.002 85)` | Panels, the dock, menus, dialogs |
| `surface-dim` | `oklch(0.17 0.04 245)` | `oklch(0.88 0.03 85)` | The sky behind an open book, and nothing else: by night what it dims to, by day the same noon, hazier |
| `surface-raised` | `oklch(0.24 0.005 60)` | `oklch(0.955 0.003 85)` | Fields and buttons on a panel, a piece under the pointer |
| `hairline` | `oklch(0.30 0.005 60)` | `oklch(0.90 0.004 85)` | What parts one surface or group from the next; never the only sign of a control |
| `text` | `white` | `black` | Text and icons |
| `text-muted` | `oklch(0.73 0.006 85)` | `oklch(0.45 0.006 60)` | Hints, page numbers, icons at rest |
| `border` | `oklch(0.57 0.006 60)` | `oklch(0.60 0.006 60)` | Edges of fields and of what can be switched |
| `action` | `gold` with `black` on it | `gold` with `black` on it | The one primary action of a view, and the piece in use |
| `danger` | `oklch(0.75 0.14 28)` | `oklch(0.50 0.17 28)` | Removing, errors |
| `success` | `oklch(0.79 0.10 165)` | `oklch(0.44 0.08 165)` | Saved, done |
| `focus` | `white` | `black` | The focus ring; on the cover's leather `white` in both modes |

On white, `gold` has too little contrast to carry a line, a word, or an icon by itself (2.0:1): in the interface it is always a filled surface with `black` on it, in both modes.

A page's own colours do not change with the mode. The ink and marker colours a visitor picks from are the map colours, `black`, `white`, a deep and a light tone of each map colour, and a free colour picker; `gold` and `silver` are finishes and not colours. Paper has four colours of its own and no picker (Papers).

## Typography

| Role | Typeface | Size and weight |
| --- | --- | --- |
| The application's name | Antonio | 700, upper case |
| The line beside the book | IM Fell Double Pica | 400; 48/54 px on the laptop, 34/40 px on the phone |
| The title field of the book | IM Fell English, italic | 400; 18/24 px |
| Dialog titles | Instrument Sans | 600; 18/24 px |
| Names of panels and of their parts | Instrument Sans | 600; 14/20 px |
| Interface text | Instrument Sans | 500; 14/20 px, 16/24 px on touch screens |
| Labels and hints | Instrument Sans | 500; 13/18 px, 14/20 px on touch screens; 12/16 px under an icon of the phone's bar |
| Page numbers, counters, figures | Instrument Sans with tabular figures | 500; 13/18 px |

The Fell types were cut in the century of the great star atlases and keep the unevenness of metal type. They are for the line in the sky and the title of the book and for nothing else in the interface; what the interface says is in Instrument Sans, and never below 12 px.

**Typefaces for the visitor's text**, all from Google Fonts under open licences, in five groups:

| Group | Typefaces |
| --- | --- |
| Handwriting | Caveat, Kalam, Reenie Beanie, Shadows Into Light, Homemade Apple |
| Marker | Permanent Marker, Rock Salt, Covered By Your Grace |
| Old print | IM Fell English, IM Fell Double Pica, Cinzel, Playfair Display, Lora, Young Serif |
| Typewriter | Special Elite, Courier Prime, Cutive Mono |
| Plain and loud | Instrument Sans, Nunito, Bagel Fat One, Shrikhand, Chango |

A new text box starts in the style Handwriting: Caveat, 44 units high on a page 1080 units wide, with a line spacing of 1.25: about 23 px on a laptop and 15 px on a phone. The lines of lined paper stand 55 units apart, so writing in the starting size keeps their pace. On lined and squared paper every text box keeps it: its lines are one pace apart, or as many whole paces as its size needs, and its letters stand 6 units above the line of the paper, close to it and never on it. The paper decides this whenever the page is drawn, and the text keeps its own line spacing for the day it lies on another paper. Where the wider pace would push a text box past the bottom of the page it moves up; one that is too long for that keeps its own spacing. Sizes up to 50 units take one pace. On lined paper no writing stands below the last line: what does not fit above it goes on to the next page. "Move up" and "Move down" move a box by one line there. Tilted text goes free.

A text box begun with a click is as wide as its words: it widens as they come, up to the margin of the page, and wraps from there on, and its frame stands close round them. Its left edge, its middle, or its right edge stays where it is, by its alignment. A box begun with a drag, or once set to a width by a handle or a step, keeps that width.

Letters that stand apart are set without kerning, ligatures, or alternate shapes, so that page and export agree in every browser.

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

The left panel and the properties panel show each as the words "Clear skies" set in that style on a piece of plain white paper, not as a name in a list. The eight pieces are of one size, with the corners of a control, and have no torn edge, no pin, and no shadow: the letters alone tell them apart. `black` ink in a style is the paper's own: `white` on black paper.

**Foil** is a picture of real foil, pressed a little into the paper: broad soft reflections, a fine crackle, small gaps at the edges of the letters. It lies still on the page, so that it looks the same in every export. Small writing in foil is worn and pressed less, and on white, cream, and grey paper its leaf is laid darker, so that it can be read.

## Layout and Spacing

- **Spacing:** 4 px steps: 4, 8, 12, 16, 24, 32, 48, 64.
- **Corners:** 8 px on controls, 10 px on the pieces of the dock, 12 px on dialogs, menus, and notices, 16 px on the dock and the item bar, and none where a panel meets the edge of the window. A corner flows into its sides without a visible start (`corner-shape: squircle`, where the browser has it). Only swatches are round.
- **Depth:** a panel is part of the window: flat, parted by a hairline, without a shadow. What floats (the dock, the item bar, menus, tooltips, dialogs, notices) has the hairline and one soft shadow. What is dragged lies highest.
- **Sizes:** controls are 32 px high under a pointer and 44 px on touch screens; the pieces of the dock and the rail 40 px and 44 px.
- **Touch targets:** at least 44×44 px on touch screens. The stars on the cover of a phone may stand closer, at least 38 px apart on a window of 360 by 800 or larger: the nearest one answers.

**Page format.** Every page is 3:4 upright, 1080×1440 units. Everything on it is placed in these units and scaled as a whole, so a page looks the same at every size.

The laptop is designed first. The phone gets the same features in a layout of its own, made for a thumb.

| Region | Laptop, from 1024 px | Tablet, 768 to 1023 px | Phone, below 768 px |
| --- | --- | --- | --- |
| The closed book | The book, and with it the pole of the sky, exactly in the middle of the window both ways, 62% of its height, and at the same place unopened and with its gold. The dock keeps to the lower edge, and in the middle of the room between the two stands one line of text while the book is unopened, at least 20 px from either, and nothing once it has gold. The line takes the size the room allows, down to 28 px; where that is not enough the book gives way in size and keeps the middle | The same, the book at 60% of the window's height, on a larger tablet with touch too | The same held upright, the book at 72% of the width, the line down to 24 px |
| Open book | Two facing pages in the middle of the room that the panels leave, as large as that room allows with 12 px free on each side and never under the buttons in the upper right corner, before the dimmed sky | Two facing pages held sideways, one upright, in the middle of the room beside the panels | One page; the book takes 90% of the width, and sky is seen on every side of it. Where one page is shown, on either device, what runs on to its left fades into the sky |
| Rail | At the left edge, 56 px wide, from the top of the window to its foot | The same | None |
| Left panel: stickers, photos, styles, paper, pages | Beside the rail, 248 px wide, from top to foot | The same | From below over the whole width, 55% high, above the bar; the page moves up and stays in view |
| Right panel: properties | At the right edge, 256 px wide, from top to foot | The same | From below over the whole width, 45% high; the page keeps its size and moves up once, so that the selected item stands in view above it |
| Dock of an open book | A short plate under the book, in the middle of the book's room | The same | A bar over the whole width at the lower edge, down to the system bar |
| Dock of a closed book | One plate at the bottom, in the middle | The same | The same, as wide as the window less 8 px on each side, above the system bar |
| Item bar | A short plate 12 px above the selected item, below it where there is no room, always inside the book's room and never over a handle | The same | At one place: right above the bar, and on the keyboard while text is typed. It slides sideways where it is longer than the window, and is away while the properties panel stands |
| Top row of an open book | None: the left panel and the corner at the upper right hold it | None | A thin row over the whole width: back, the title, the saved state as its sign, undo, redo, Share |
| The application's name | The logo and the name, small and quiet, in the upper left corner of the sky; never over an open book. It is the only thing there | The same | The same |

**The editor.** An open book is filled in an editor of the kind everybody knows: the book in the middle, what can be added at the left, how something looks at the right, and the tools of the hand under the book. Nobody has to learn where things are.

- **The rail** holds, from the top, back to the closed book, then Stickers, Photos, Styles, Paper, Pages, and at its foot Sky. Each is an icon alone; its name comes as a tooltip at its right side. The section whose panel stands open is gold. A press on another changes what the panel holds, a press on the same one folds the panel. The rail itself never goes.
- **The left panel** has at its head the title, which is also its field, with the saved state under it, then undo, redo, and the button that folds it; below that the section: its name and what it offers. What lies here is clicked or dragged onto the page. Folded, the panel slides under the rail, and undo, redo, and the sign of the saved state stand in the rail, under back.
- **The right panel** has at its head the name of what is selected, the button that folds it, and Share; below that every setting, in named parts, the most used first. "Details" in the item bar opens it, or its button; it never opens by itself, and it stays until it is folded. It changes what it holds with the selection while panel and book stand still. With nothing selected it holds one sentence. Folded, its button and Share stand by themselves in the upper right corner.
- **The dock** holds the tools of the hand, Select, Write, Draw, then the page buttons with the page number between them. Select is the empty hand, and gold while no other tool is in use.
- **The book and the panels move as one.** The book glides aside and takes its new size in the same movement in which a panel comes or goes, and never for any other reason: not when an item is selected, and not when a tool is taken.
- **How many at once.** From 1280 px on both panels can stand open, below that one: opening one folds the other. At the very first opening the left panel stands open at Stickers from 1280 px on and is folded below, and the right one is folded; from then on the browser remembers both.

**On the phone** the bar has two rows: the page buttons above, and under them Write, Draw, Stickers, Photos, Paper, Pages, each an icon with its name. An empty hand needs no piece of its own: it is what is left when no tool is gold. A press on a piece brings its panel up from below, a second press, pulling the panel down, or taking up Write or Draw sends it away. While Write is in use the eight styles stand in a row above the bar, to be slid sideways; a press on one takes it for the next text. Sky stands in Pages.

**In a low window,** under 500 px, the rail is 48 px wide, on the phone too, and the dock stands upright at the right edge of the book's room, its icons without names. There is no top row and no bar over the width, and one panel at a time. The head of a panel scrolls away there with what the panel holds, so that the section has the whole height; the section's name and the button that folds the panel stay.

**The dock** changes with the state of the book and with the tool in use, never because an item is selected. The plate keeps its place, and its width eases to what it holds. Groups are parted by a hairline with 12 px free on each side of it, 8 px on the phone.

| Before the visitor | In the dock |
| --- | --- |
| A book never opened | At first Sky, Theme, Report alone. From the first star joined "Take back", from the third star before it "Open", the primary action; then a line, and Sky, Theme, Report |
| A closed book with its gold | "Open", the primary action; a line; New, and behind one piece, File, open a book file and save the book file; a line; Sky, Theme, Report. On the phone at most five stand there, the rest behind "More" |
| An open book | Select, Write, Draw; a line; the page buttons with the page number between them |
| An open book, Draw in use | Pen, marker, gold, eraser; a line; width, colour; a line; the page buttons; "Done" |
| "Theme", once pressed | The dock changes to three pieces: Light, Dark, System, the one in use in gold. A press on one takes it, the sky begins to change, and 400 ms later the dock is as it was. A press anywhere else, inside the dock or outside it, brings it back and does nothing more, so the book does not open by it; Escape does the same |

A tool stands in the dock or the rail only once it works. In the dock of a closed book each piece is an icon with its name; in that of an open book an icon with its name as a tooltip, and on the phone under it. A line never stands at an end of the dock, nor alone. On the phone every state of a closed book's dock is one row; only on a window narrower than 360 px do "Open" and "Take back" have a row of their own, below the rest. Where text is set so large that the dock would lie over the book or the line under it, a closed book's dock stands after the page, to be scrolled to. As the dock changes, what goes is gone within the first third of the change and what comes begins after its first quarter. The arrow keys go along the dock and along the rail, except on the page buttons, where they turn the page.

**The hand.**

- **A tool in use** is gold in the dock and has a pointer of its own over the page. The first time it is taken one line above the dock says what it waits for; once it was used the line never comes again. Write lets go of itself after one text box, so that the box can be moved and set at once; Draw stays until "Done", also while Paper or Pages is opened; Stickers and Photos put it away. Escape or a press on Select puts any tool away.
- **An empty hand** selects and moves. What lands on the page is selected at once and has its item bar. A click on an empty place lets go of what is selected and does nothing else; a double click there, or a double tap, starts writing at that place, without the tool.
- **The item bar** holds only what is used most, five to seven pieces, by the kind of the item, and last always "Details", which opens the right panel. It comes after the selection, and goes while the item is dragged, enlarged, or tilted.

| Selected | In the item bar | In the right panel |
| --- | --- | --- |
| Writing | Typeface, size with - and +, colour, bold, italic, remove, Details | *Style*: the eight ready styles. *Letters*: typeface, weight, size, bold, italic, underline. *Colour*: ink colours, finish. *Lines*: alignment, letter spacing, line spacing. *Place* |
| Sticker, cut-out | Forward, back, copy, remove, Details | *Place*; for a cut-out also *Sticker*: its name and "Keep in My stickers" |
| Tape | Forward, back, copy, remove, Details | *Roll*: the eight patterns. *Place* |
| Photo | Crop, mount, cut out, copy, remove, Details | *Mount*. *Photo*: crop, cut out, replace, its description for screen readers. *Place* |
| Drawing | Colour, width, copy, remove, Details | *Line*: colour, width, finish, "Draw on", its description for screen readers. *Place* |
| Nothing | No bar | One sentence |
| Draw, while in use | No bar: its tools stand in the dock | *Line*: colour with the free picker, width; it opens with "More colours" |

*Place* is the same part for every item: size (for writing it stands in *Letters* instead) and tilt as figures with - and +, four arrows that move it (and two that make writing narrower and wider), forward, back, copy, remove. So nothing needs a drag (WCAG 2.5.7), and nothing that the bar leaves out is lost. A piece that the typeface in use cannot serve, such as italic with Caveat, is not in the bar.

No feature is left out on any device.

## Interface Components

**Style and movement,** as the PO chose them: modern and minimalist, like the editors people know, in black and white with gold as the accent; and **medium** movement, felt but tidy: a control answers the touch or the pointer, and nothing in the interface moves for its own sake (Motion). The book and the sky are not controls and keep their own movement.

**Material.** Flat surfaces, `black` by night and white by day, parted by hairlines; no texture, no gradient, no ornament, no glass, no blur. What makes the controls Asterism's own is their form and the way they move. Every one is drawn for it: the dock, buttons, fields, sliders, switches, swatches, menus, tooltips, dialogs, notices, and scroll bars share the corners, the sizes, and the hairline of Layout and Spacing, and none is left as the browser or a library draws it. They are quiet beside the book: if a control is looked at before the page, it is too loud.

**Gold in the interface** is one filled tile at a time in each group: the piece in use, with its icon in `black`. When another piece comes into use the tile glides over to it. The one primary action of a view is gold too. Nothing else is.

- **Focus ring.** A line of `focus`, 2 px wide, 2 px outside the outline of the piece and following its corners. It has at least 3:1 against what lies on both sides of it.
- **Tooltip.** A small plate in the opposite of the surface, white by night and black by day, with the name of a piece that shows its icon alone, and its key where it has one; beside the rail it stands at the right, over the dock above it. It comes after 300 ms under a pointer, at once when the pointer moves on to the next piece and with the keyboard's focus, and goes with Escape; on a touch screen a long press shows it. A piece with its name under it has none.
- **Waiting.** No spinner, no straight bar, and no grey blocks. A panel that opens stands at once, and what it holds comes in; from 300 ms on a small light runs along its inner edge until all is there. What takes seconds, such as an export, shows a line of stars that turn gold one after another, with the share in figures.
- **Error.** It stands where the thing went wrong: a sign in `danger`, one sentence that says what happened, and the one action that helps.
- **Empty.** One line that says what will be here and how it gets there, under one large, pale icon; never an empty panel.
- **Views in place of the book.** A book that cannot be read, a book open in a second tab, an error of the whole page, and an address with no page keep the sky and the closed book; the sentence stands under the book and the way on in the dock. A second tab offers no way on: it shows the book again by itself once the other tab closes it.

**Icons** come from one ready-made set, Lucide (`docs/ARCHITECTURE.md`), and are used as it draws them: 20 px in the rail and the dock, 18 px elsewhere, a line of 1.75, in `text-muted` at rest and `text` under the pointer. None is redrawn. For what the set does not know the nearest icon is taken, and the name says the rest; no two pieces that stand together have icons that could be taken for each other. When a piece is pressed its icon makes one small movement as a whole, once, in 160 ms: it dips, tilts, or slides the way the thing itself would; with reduced motion it only changes its colour. Asterism shows no logo of another brand.

| Component | Variants | States |
| --- | --- | --- |
| Button | Primary (`action`), plain (`surface-raised`), bare (an icon without a surface), danger | Under the pointer its surface comes or grows lighter by one step, pressed it gives way by 2%; focus shows the ring; disabled drops to 40% opacity; busy lets a small light run along its edge and keeps its width. A button that disables itself hands the focus to its neighbour |
| Star | Waiting, near, joined, last joined | Waiting it has its light (Effects, Stars that wait); it brightens and opens its rays toward a near pointer; joined it is gold; focus shows the ring; its name for a screen reader is its number and its place, "Star 3, upper left" |
| Dock | A book never opened, a closed book, an open book, Draw in use, Theme | Changing from one to the next: what was there fades, the plate's width eases, what comes fades in, together 240 ms. The piece in use is gold |
| Rail | A section open, all folded | The gold tile glides to the section that is opened, and fades where the panel is folded |
| Panel | Left, right; on the phone from below | Folded, opening, open. What it holds comes one after another, from the top, when it opens; when the section or the selection changes, the panel stands still and what it holds changes in 160 ms; it keeps to the part the visitor scrolled to where the new item has it too. On the phone it has a short handle at its upper edge and follows the finger that pulls it down |
| Item bar | By the kind of the item | Comes in 140 ms after the selection, growing a little out of the item's edge; away while the item moves, also while the book glides beside a panel; a value that opens a choice (typeface, colour, mount) opens it as a small plate at the bar, never as the panel. The colour plate holds the inks and the finishes; the free picker is in the panel. For a screen reader it is a toolbar named after the item, reached from the item with Tab |
| Paper, in the left panel | Papers, then colours, then "Use for all pages" | It acts on one page: where two pages lie open its head offers them by number, and it starts at the page last written on. Both rows begin and end at the same two edges. In the panel the papers are upright pieces in the shape of a page, three in a row, large enough to see their grain, and the four colours stand in one row below them. |
| Selection frame | Text, sticker, photo, drawing | It lies on the item's own edge, and only the item bar stands near it. It stands 3 px clear of the item and is never smaller than 44 px, or 60 px on touch screens, so that the handles cover neither each other nor the writing. On writing it stands further out at both sides, by what its letters reach past their box and 3 px more, so that the bars there cover no letter. Writing, whole photos, tape, and drawings have a thin line of gold round them; a sticker and a cut-out have it round their own shape. The handles sit on that edge, small and white with a gold rim: four rounded squares at the corners change the size, a round one on the upper side tilts, and on writing one short bar on the left and one on the right set the width. Where a sticker is too small for its handles to stand clear of one another on its edge, they stand at the corners of its box, as on a photo. On touch screens two fingers do the same. While the item is dragged only the line stays. Every line and handle has a thin dark edge, so that it is seen on each of the papers. A copy lies just under its original, by whole lines on lined and squared paper, or above it where there is no room below |
| Place, in the properties panel | Size, tilt, move, narrower and wider, order | Each step is 8 units, 1 with Alt, or 1°, 5° when held; a figure can also be typed |
| Styles, in the left panel | The eight ready styles | Each is a piece of paper with "Clear skies" in it (Ready Styles); a click puts a text box in that style in the middle of the page last used and starts writing, a drag puts it where it is let go |
| Sticker sheet | Groups, "My stickers", tape rolls, search result | Empty search: one line and a way to clear it; a peeled sticker leaves its outline behind; an empty "My stickers" shows how to cut one out |
| Photo catalogue | No photo yet, photos of this book, photos being read | A photo being read stands there at once in its place, with a light running round its edge; one that lies on no page is marked with a small empty star until it does; a photo goes from the catalogue when the book is closed and no page uses it |
| Mount, in the properties panel and as a plate at the bar | The five mounts | Each shows the upper left part of this very photo in that mount, near enough that edge, corner, tape, and tear are told apart at a glance, never a name alone; at least 56 px wide; its name is its tooltip and what a screen reader says; selected: a ring and a tick |
| Crop | Shapes, slider, "Cancel", "Done" | The same plate as the item bar, in its place; on the phone in the place of the bar, whose pieces have nothing to do meanwhile, so that it never lies over the picture |
| Cutting table | Drawing, the line waiting, closed | One plate under the photo with the actions of the moment; the focus stays inside; Escape is "Cancel" and asks nothing |
| Swatch row | Ink, paper, marker, finish | Selected: a ring and a tick |
| Slider | Size, width, letter spacing, line spacing | Shows its value while dragged; a double click sets it back |
| Page overview | Thumbnails, each with its number, two in a row in a panel at the side and three in one from below; add, move, and remove | Current page marked; dragged page lifts, and two buttons move it without a drag; an empty page shows its paper; a removed page leaves a notice with "Undo". It opens with the keyboard on the page the book lies open at, and an added page goes after the page in use and takes its paper |
| Title | At the head of the left panel, on the phone in the top row, and nowhere else | A field in its place: a click or Enter starts it, Enter, Escape, or a click elsewhere ends it, and what was typed is kept. Empty it reads "Give it a title" in muted text. Up to 60 characters. On the closed cover the title is stamped in gold and is not a control: a long one takes up to three lines and then a smaller size, and a click on it opens the book |
| Invitation | First page of a book without any item | One line of printed text in the middle of the page; it goes as soon as a first item is there, or while a tool is in use |
| Share panel | Picture, PDF, video, book file | One line on what each is good for; a preview that is the real result; progress with "Cancel"; then "Share" and "Download" |
| Dialog | Start a new book, make a file's book one's own | Closes with Escape; focus stays inside |
| Notice | Saved, warning, error | An error or a warning stays until dismissed; a success leaves after five seconds unless the pointer or the keyboard is on it. A notice does not move while it is pressed or holds the keyboard |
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

There is one, so it gets all the care that several would have shared: boards with a real thickness and softly rounded corners, fine goatskin, in `leather` by night and in `leather-day` by day, that is softer and shinier where hands would hold it, a spine with five raised bands, gilt page edges, head bands of silk in `rubric` and `ivory`, a brass clasp on the fore edge, endpapers printed with the chart. When the theme mode changes, the leather changes with the sky and at its pace, on the closed book and on what is seen of the cover round open pages; brass and paper stay as they are. By day the foil on the cover is `gold-day`: figure and title stand at 3:1 or better on the day's leather, also where the lamp lights it most.

An **unopened** cover carries 16 stars pressed blind into the leather, each with a small light in it while it waits to be joined, scattered so that every way of joining them makes a good figure: no two on one line with a third, none closer than 15% of the cover's width to another, none near the edge. Once joined, the figure is gold foil and the stars that were not used sink back until only their pressure can be seen in a slanting light.

The title stands below the figure, never touching it even with three lines, and again on the spine, in IM Fell Double Pica. Figure and title are stamped: they lie a little under the surface of the leather. A cover without a title keeps the place empty, and does not look as if something were missing.

### Papers

Five, and no more: *plain* (smooth, with the faintest tooth), *textured* (heavy handmade cotton paper: a grain that catches the light, a few fibres, soft hollows), *lined*, *squared*, and *dotted*. The last three share the pace of 55 units. Lines, squares, and dots are printed, thin and a little uneven in their ink, never drawn like a grid on a screen.

Each comes in four neutral colours, and no other can be picked: white (`white`), cream `oklch(0.88 0.04 85)`, grey `oklch(0.78 0.006 85)`, and black `oklch(0.23 0.008 50)`. The starting ink is `black` on the three light ones and `white` on black, with a contrast of at least 4.5:1; writing left in the starting ink follows when the paper's colour changes, and any other colour stays as it was picked. The page is shown as a small piece of the real paper in the panel, not as a name. "Use for all pages" stands below the choice.

### Photos and Mounts

A photo lies on the page as a print, not as a picture on a screen: it has the thickness of photo paper, a hair of light along its upper left edge, and one soft shadow where it touches the page. Its colours are left as they were taken; nothing tints, fades, or ages them.

| Mount | What it looks like |
| --- | --- |
| None | The print, cut clean, with nothing round it |
| White border | An even margin of `white` photo paper, 6% of the photo's shorter side and at least 16 units; smoother than any page, so that on white paper its edge and shadow alone part it from the page |
| Photo corners | Four folded corners of `midnight` paper with a fine line of `gold` hold the bare print; the fold and the slit the print is tucked into can be seen. 14% of the shorter side, 40 to 96 units. On black paper they are `ivory` |
| Taped | Two pieces of plain paper tape in a pale `ochre`, slightly see-through, lie aslant over the upper left and the lower right corner; their ends are torn, and no two photos have the same two pieces |
| Torn edge | Torn out of a larger print on all four sides: the picture ends in an uneven line, and under it the white core of the paper shows as a rim 6 to 18 units wide, with single fibres. Each photo is torn in its own way and keeps it for good |

Each mount is an asset and is made as one (Craft of Every Asset). It belongs to the item and grows with it. The handles and the guide lines take its outer edge; with tape and corners, the edge of the print. A new photo takes the mount that was last picked, at first the white border.

**Getting a photo onto the page.** "Photos" in the rail opens the catalogue: "Choose photos" at its top, with the line "They stay on this device." under it, then the photos of this book, the newest first, each in its own shape, in two columns that are packed, so that no gap is left under a wide one. One photo chosen from the device lies on the page at once; several wait in the catalogue, from where each is pressed or dragged onto the page. On the laptop a picture can also be dropped on a page, and lies where it was let go, several of them fanned by 32 units; a picture pasted from the clipboard lies in the middle of the page last used. A photo lands with its longer side at 560 units, never larger than its own pixels allow and never under 160, and is selected. From the catalogue it travels to its place in 280 ms and is pressed flat as a sticker is.

**Cropping** happens on the page. It starts with "Crop" in the item bar or the panel, or with a double click on the photo. The frame stays where the photo is, and the rest of the picture shows round it at 35%, while the page steps back. The visitor moves the picture under the frame, enlarges it with the wheel, two fingers, or a slider, and pulls the frame by its corners and sides (a side shorter than 150 px on the screen holds no handle of its own, so that the corners stay clear); fine lines at the thirds stand in the frame while something moves. In the place of the item bar stand the shapes (Free, As taken, Square, Upright 3:4, Wide 4:3), the slider, "Cancel", and "Done". There is never a gap between picture and frame. Enter or a press beside the photo is "Done", Escape is "Cancel", and all of it is one step to undo. The mount is away meanwhile and comes back in 160 ms. By keyboard the arrow keys move the picture by 8 units and `+` and `-` enlarge it.

**Cutting out** needs room, so "Cut out" lifts the photo off the page and holds it up large over the dimmed book, as the crop shows it. The visitor draws round the subject, in one line or in several: where the hand lifts, the line waits and is taken up again at its end, and "Close it" joins both ends straight. Two fingers, or the wheel, enlarge the photo up to five times while cutting, to cut finely; a stroke just begun when the second finger comes down is taken back. The line is smoothed a little as it is drawn, dashed in `gold` with a dark edge, so that it is seen on every photo. Once it is closed, all outside it fades and the piece stands there with its pale edge; then "Use it", "Again", or "Cancel". The piece takes the place of the photo on the page, with its subject exactly where it was, and joins "My stickers"; undo brings the photo back. Where a line crosses itself the largest shape it encloses is cut. A piece smaller than 40 units across is not cut, and one sentence says so.

### Drawing

A drawing is made on the page itself, and each tool leaves what its real counterpart would: ink that soaked into the paper, marker one can see through, foil that was pressed in.

| Tool | What it leaves | Width in units | At first |
| --- | --- | --- | --- |
| Pen | Ink. It swells where the hand is slow or presses and thins where it is quick, its ends run out fine, and its edge is a little uneven, as ink on paper is | 4 to 24 | 8, the paper's own ink |
| Marker | A broad line of even width with blunt, rounded ends. Where two lines cross it is darker; one line never darkens itself. It lies under the pen and the foil of its own drawing, and writing it passes over stays as dark as it was. On black paper, where nothing can soak in, it lies on top, like chalk | 16 to 80 | 40, the light tone of `ochre` |
| Gold | The foil of the writing, in gold or in silver, swelling and thinning as the pen does | 6 to 30 | 12, gold |
| Eraser | Nothing. It takes away what it passes over, of drawings alone: never writing, a photo, a sticker, or the paper | 16 to 120 | 48 |

**Draw in use.** The dock changes what it holds: the four tools, the one in use in gold, then width and colour, the page buttons, and "Done", which is always in sight. The book does not move for it. On the phone the tools stand in the lower row of the bar. Escape first puts away a plate that is open, then Draw. Each tool keeps its own width and colour, also after a reload. Width opens a small plate with a slider and above it a real line of the tool, in its colour and its width on the page's paper, which changes as the slider moves. Colour opens the same plate as at writing, without the finishes: for the pen and the marker the inks, and as the last piece "More colours", which opens the panel with the free picker; for gold the two foils; for the eraser the piece is disabled. The pointer over the page is a ring as wide as the line will be, with a light and a dark edge, never smaller than 6 px.

**One drawing** is what was drawn on a page from taking up Draw until "Done". It lies over what was there before, and each stroke is one step to undo. A stroke ends where the page ends, and where two pages lie open each has a drawing of its own. Turning the page ends the drawing and the next stroke begins another; so do Escape, another tool, and closing the book, and nothing drawn is lost by any of them. After "Done" the drawing is selected. It is selected by its strokes, never by the empty room between them, so what lies there stays within reach. A double click on it, or "Draw on" in the panel, takes up Draw again in the same drawing. The eraser works on every drawing of the page that it meets; one of which nothing is left is gone, and the frame of the others fits what is left.

**Afterwards** colour changes its pen and marker strokes, finish turns its pen strokes into foil and back, and width makes all its strokes wider or narrower by the same share. Enlarged, it grows with its strokes.

**The hand.** The line is under the pointer at once, and it is smoothed just enough to take the tremble out and never so much that handwriting loses its corners. With a mouse or a finger its width follows the speed, with a stylus the pressure. From the first touch of a stylus the hand that rests on the page and its fingers draw nothing until "Done", and the eraser end of a stylus erases. A second finger takes back a stroke just begun.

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

**My stickers** are the visitor's own cut-outs: a photo inside the line they drew, smoothed a little, with the same pale edge and shadow as an engraving. A sticker pressed in the catalogue lies in the middle of the page, aside from what already lies there.

**Tape** comes in eight rolls: plain in three map colours, stars, hours of the chart, waves, a woven one, and gold foil. It is slightly see-through, darker where it overlaps, and torn at both ends.

### The Asterism Mark

The name in Antonio 700, upper case, in `black` or `white`, whichever the background carries better, 28 px high at 1080 px wide, centred below the page. It stands on the background, never on the page.

## Motion

| Movement | Duration | Curve |
| --- | --- | --- |
| Control feedback | 120 ms | `cubic-bezier(0.2, 0, 0, 1)` |
| A panel coming, going, and the book with it | 240 ms, 200 ms | Long soft end; none overshoots |
| The gold tile gliding to another piece | 200 ms | Long soft end; it stretches a little on the way |
| What a panel holds coming in | 160 ms each, 24 ms apart, the first eight alone | Rises by 6 px and fades in |
| The item bar, a menu, a tooltip | 140 ms, going 100 ms | Grows from 96% out of what it belongs to |
| A star answering the pointer | 160 ms | Eases out |
| The line reaching a star | 140 ms | Snaps the last 24 px |
| Gilding | 900 ms | Runs from the first star to the last and settles |
| The wave over the sky, at a book's first opening | 1,400 ms, of which the book waits 800 ms | Sets out fast and thins out at the edges |
| The clasp and the cover | 1,500 ms | The clasp first, then the cover with weight |
| A new book | 2,000 ms, always seen in full | The book rises a little and tilts, the gold leaves it, it settles, the clasp locks |
| The dock changing | 240 ms | Long soft end |
| A page turning | 700 ms by button; follows the finger while dragged | Eases out; the paper lags at its free edge |

- Movements have weight and no bounce, in the book as in the controls. A movement of the interface takes less than 300 ms, can be overtaken by the next one from where it stands, and never makes the hand wait: a control works from the first frame.
- What the visitor waits for can be cut short, and is never cut off: during the opening or the closing a click, a tap, Enter, Space, or Escape makes the same movement run on to its end in under half a second, easing up and down through all that lies between, with no jump and no cross-fade. A second press changes nothing. Turning the device or giving the window another width ends it at once; the bars and the keyboard of a phone's browser, which come and go and change only the height, do not touch it. A click during a page turn lands it. The one exception is the change to a new book, which is always seen in full.
- **The closed and the open book are one book.** From the first frame of the opening to the last, and back, one and the same book is seen: whole from the first frame, with every part of its cover there, never two pictures over each other, never a gap or a blink, on every phone and tablet and in every browser on them as on the laptop. The pole of the sky does not move.
- **Waiting is hidden before it is shown.** Everything an opening needs is made ready while the book waits, so a click opens it at once. Where a slow device or network is not ready, warm light seeps out from between the pages, along the fore edge and the foot of the closed book, swells and ebbs a little stronger each time, and the clasp glows with it: from 150 ms after the click until the clasp gives way, when that same light becomes the light from the pages. It follows the book's own shape and never a box; with reduced motion it stands still.
- The sky moves all the time and never takes a frame from the book: the opening, a page turn, and a stroke being drawn come first.
- **Reduced motion:** gilding, the cover, and the page turn, and the change to a new book become a 150 ms cross-fade; the sky holds still, and near trails only brighten; by day the cloud under a click only thins and brightens, and the whirl does not run. Night and day change in a cross-fade of 400 ms. "Sky" in the dock does the same for the sky alone.

## Effects

| Effect | What the visitor sees | Where it is used | Settings | Tablet and phone |
| --- | --- | --- | --- | --- |
| Star trails | Each star runs clockwise round the pole at a pace of its own and draws its trail behind it: brightest at the star, thinner and fainter toward its end, with the small unevenness of light on film. Fast ones overtake slow ones. They lie in three depths, which shift against each other as the pointer moves | The night sky | About 900 trails on a laptop, each at a distance of its own from the pole, of 10° to 120°, 0.6 to 2.6 px wide. Strength from 5%, hardly there, to 100%, which only a star's head reaches, its trail stopping at 85%: many faint ones, some middling, about 25 that shine. One turn in 1 to 5 minutes, no two the same. Three in ten `star-blue`, four `star-white`, two `star-yellow`, one `star-orange`. Shift of 4, 10, and 22 px over the whole window | About 500 trails on a tablet, 350 on a phone, where each star and trail is 1.6 times as strong and 1.3 times as wide; the same paces; the shift follows a finger drawn over the sky and eases back; no use of the motion sensor |
| Star at the head | A bright point with a fine glow round it, never a disc and never a drawn star. The few brightest have a cross of two thin rays, as in a telescope's picture. Single stars brighten and dim, each in its own time | Every trail | Point 1 to 3 px; glow 4 to 14 px, by its strength; the cross on about 12 of them, 16 to 40 px long; twinkling up to 30% of a star's strength. | The cross on about 6 |
| Sky that is stirred | Where the pointer passes, the trails light up and bend after it, and the star dust parts and swirls behind it like stirred water; both ease back, and the dust flows on | The night sky, wherever no control and no book lies | Reach 130 px, light up to 95% at the middle, trails bent up to 18 px with the speed of the pointer, in a smooth bell round its path; the light is full while the pointer moves and eases to a third while it rests, and a lit trail swells a little; back in 900 ms with a long soft end. Dust pushed up to 44 px and turned, back in 1,600 ms | Reach 90 px, under a finger drawn over the sky |
| Race of stars | A click on the sky sets the stars round it off: a short flash at the place, and each of them flares, leaps ahead clockwise, and runs one whole lap round the book at a pace of its own, overtaking and overtaken, never in line, until it is back where it was and dims to what it was. Trails they pass light up for a moment | The night sky | 15 to 25 stars from within about 220 px of the click, a few of them at other distances from the pole; one lap in 3 to 6 s, most in about 4, setting off within 250 ms of each other and slowing at the end; at full strength, 1.6 times as wide and at least 2.2 px, the trail up to three times as long and at least 75° at its fastest; at most two races at once, a third takes the oldest's place | A tap; 10 to 15 stars, chosen so that some of them are in sight all the way round |
| Comets | Now and then one of the running stars becomes a comet, and one sees it coming: its trail draws in, the dust round it is pulled toward it in a small spiral, and it swells and trembles, brighter and brighter. Then it flares and leaps ahead, and its tail unrolls from the place it set out from: long, bright, and shedding sparks of dust. Toward the end the tail keeps its length and its light sinks, from the far end toward the head, while all of it runs on; the last sparks fall back into the dust, and what is left is the star that it was, with its own short trail, at its own pace. No part of a tail ever runs against the turning, neither at the start nor at the end, and nothing of it is there or gone all at once | The night sky | Gathering for 1.4 to 1.8 s, from dust within 90 px; one every 4 to 8 s, up to three at once, now and then two that set off a moment apart at different distances from the pole; a lap in 6 to 9 s, the last 2 s of it the sinking of the light; tail of 60° to 100° once it has run that far; never while stars are being joined on the cover, and never over the book or a text | One every 5 to 10 s, up to two at once |
| Whirl of star dust | Thousands of the finest stars and a pale haze turn clockwise round the book in long, loose arms, faster near the book and slower far out, and never stand in a pattern that repeats | The night sky, behind the trails | About 12,000 points of 0.5 to 2 px in `silver` and `star-white`, up to 50%, with a few young stars in the arms up to 100%, and a haze between `midnight`, `dusk`, and `silver`, never stronger than 20% over the plate. One turn of the arms in about 4 minutes, the inner dust in about 90 s | About 7,000 points on a tablet and 4,000 on a phone; the haze drawn coarser |
| Light behind the book | A soft light has its middle behind the book, so that the book stands out from the sky and seems to be what everything turns round. It has no edge of its own: it frays into the fields of blue round it | The night sky | A deep blue, about `oklch(0.36 0.09 245)`, that is lost in the fields by two thirds of the way to the window's edge, on no two sides at the same distance, and round the book a rim of `gold` at 14% at most, 40 px wide; it breathes by a tenth in about 12 s | The same |
| Fields of blue | The ground of either sky is never a plain ring of colour round the book. Large, soft fields of blue without a regular shape lie in depth one over another, each lighter or darker than what lies round it, and pass through each other as ink does in water: they swell, part, close, and drift on with the turning. The way from the middle outward stays plain to see: by night from deep blue round the book to a blue that is nearly black at the window's edge, by day from the warm light round the book, which seeps out between the fields and ends on no circle, to a rather dark blue. There is only blue in it, and no line, stroke, band, or edge that an eye could follow | Both skies, behind everything else | By night from `oklch(0.36 0.09 245)` through `midnight` to `surface-dim` of the dark mode, a field up to 0.06 lighter or darker in `oklch` than its surroundings, hue 235 to 262; by day from `sunlight` through `day-pale`, `day-blue`, and `day-deep` to `day-cobalt`, a field up to 0.09 lighter or darker, never below `day-cobalt` and near a text never below `day-deep`. Four to six fields in sight, each a third to four fifths of the window's shorter side; their shapes are clearly others after 10 to 15 s, and no movement of them draws the eye from the book; one turn in 4 to 8 minutes, the inner ones sooner. The opening and the light over the whole sky push them along; the pointer and a click do not. No step between tones and no visible noise | The same, three or four fields |
| Whirl of clouds | One looks up from the foot of a whirl. Heaped clouds with round, clear heads stand in rings one behind the other, the nearest at the window's edge and larger than the book, each ring farther in smaller, paler, and quicker, down to the eye. All of it turns clockwise and is slowly drawn inward: new clouds swell up beyond the window's edge, ride round, shrink with the distance, and dissolve in the light of the eye. Their arms lean into the turning, so that the eye is felt to pull even in a still picture. Their heads swell and fold as they go. The small clouds nearest the eye are drawn out along the stream into wisps and dissolve in its light | The sky by day | Four or five rings, each at a pace of its own: one turn in about 90 s next to the book and 4 minutes at the window's edge; from the edge to the eye in 5 to 7 minutes; about two thirds of the sky covered, never the same twice, the fields of blue and the far clouds in the gaps; the eye reaches about a quarter of the book's height beyond the book and has a frayed rim; shift of 4 to 28 px by depth with the pointer over the whole window. No visible noise, no smear, no repeat one can find | The same rings, drawn coarser, with fewer small heads; held upright the walls stand above and below the book, and the eye's radius is held to 29% of the window's longer side; the shift follows a finger |
| Sun in the eye | The sun stands in the eye, behind the book, and is never seen itself. Its light blooms round the book, catches the inner edge of every cloud, and thins those near the eye until they glow | The sky by day | The bloom reaches half the book's height beyond it; it breathes by a tenth in about 12 s | The same |
| Far clouds and haze | Far behind the great clouds, and wider than any of them, stand others so distant that the blue shines through them: round, full shapes with soft edges, hardly any shade, and no detail, and between them a thin haze that turns as the haze of the night does. The farther, the paler, the bluer, and the slower. They give the blue its distance and never close it. None of it is drawn out into a line, a strand, or a feather | The sky by day, over the fields of blue and behind every heaped cloud | Three to five banks of far cloud in sight, 35% to 55% at their thickest, in tones between `cloud-mid` and the blue behind them; haze up to 25%; together over about half of the blue; one turn in 6 to 8 minutes, slower than every ring before them; they swell up and thin out over 20 s or more | The same, two or three banks |
| Rays from behind a cloud | One great cloud, another one each time, darkens in its middle, its rim catches fire, and from behind it a fan of rays bursts out over the blue and the clouds farther off, each ray of another width, length, and strength, soft at its end. The fan turns on with its cloud, its rays slowly trade their strength, fine motes light up in them; then the rim cools and the cloud is as it was | The sky by day, now and then | One every 12 to 20 s, and about every third time a second one 1 to 4 s after it, from a cloud on the other side of the book; never more than two at once and never twice at one place; where no cloud in sight will do, it waits for one, 10 s at most; about 9 s, 2 s of it to come and 3 s to go; the middle toward `cloud-deep`, the rim in `cloud` and `sunlight`; 7 to 11 rays in a fan of 100° to 160° that opens away from the book, 35% to 60% of the window's height long, 40% at most; beside a ray the air is a shade deeper. Never over the book, a text, or a control; none while stars are being joined, and none behind an open book | The same, 5 to 7 rays; held upright from a cloud above or below the book, and of two at once one above and one below, or one alone where the line under the closed book leaves no room below it (before the book has first been opened); warm, and seen through the nearer clouds so that they show between them |
| Birds | Now and then birds come out of one cloud, ride the stream for a while, wings mostly still, and go into another: mostly one, two, or three of them, now and then a whole flock that swells, thins, and turns as one. They say nothing about the book | The sky by day | Every 12 to 25 s one to three birds, about once a minute a flock of 12 to 20, at a place, a distance, and a height of their own each time; at most two groups at once; dark against the light, 8 to 20 px across, never in line, a few wing beats now and then; 8 to 14 s in sight; a bird near the pointer turns away from it. Never over a text; none while stars are being joined | The same, a flock of 8 to 12 |
| Clouds that are blown at | Where the pointer passes, the clouds near it give way a little, as if someone blew at them, and their rims light up white; then the great stream takes them back. What lies far behind them stays as it is. Nothing curls and nothing turns round the pointer | The sky by day, wherever no control and no book lies | Reach 130 px; pushed aside up to 28 px, by the pointer's speed, in a smooth bell and without any turn of their own; back in 1,200 ms with a long soft end | Reach 90 px, under a finger drawn over the sky |
| Whirl that runs | A click sets the whole whirl off. The clouds at that place go first, and the push spreads from there over all of it; those near the book run farthest, those at the window's edge least. While it runs the clouds draw out along the stream, their edges blaze, and the light in the eye swells; then it eases back into its own pace, with no jolt anywhere. At the place of the click the cloud is twisted open, sunlight falls through the gap, and the gap rides on with the stream and closes: torn cloud with bright, curled edges, never a round hole and never a bubble. Over open blue, where there is no cloud to tear, it is only a soft swell of light. Another click while it runs adds to its speed and never starts it over | The sky by day | The push reaches the whole whirl in about 500 ms; near the book about 120° farther than its own pace would take it, at the window's edge about 40°; at its fastest after about a second, at its own pace again after about 4 s. Further clicks add up to three times the speed of one. The gap opens in 500 ms, about 240 px long, longer along the stream than across it, and is closed after 4 to 5 s; at most three at once | A tap; the gap about 180 px long |
| The sky wakes | On arrival the stars are points, and their trails grow behind them into arcs; by day the eye opens from the middle and the clouds rise round it and begin to turn. The book is there and answers from the first moment | The first paint of a visit | About 2 s, the bright ones first; not with a view that comes back from the open book | The same |
| The sky surges | As the cover lifts, the whole sky leaps ahead with it and then comes to rest, dimmed, behind the pages. By night trails and dust run on; by day the whirl quickens and its clouds are drawn into the light of the pages, long wisps first, until the eye is wide and calm behind the open book. Every frame of it is drawn, clouds, light, and haze alike, from where the sky stood to where it comes to rest: nothing is held and then jumps. The fields of blue and the far clouds are carried along, less than what stands before them. On closing it wakes the same way, gentler: the clouds swell out again from behind the book and close round it | Opening and closing | On the movement's clock: strongest at a third of the way, each star 25° to 70° further on than its own pace would have it, and trails up to twice as long; at rest when the camera arrives | The same |
| Light over the whole sky | When the figure on the cover has turned to gold, the book holds still and a wave of light goes out from it, over all that is in the sky. By night every star it passes flares in gold with its rays open and leaps ahead a little, the dust is driven outward and swirls back, and a golden glow stays behind for a moment; by day the wave drives the clouds outward, so that the eye stands wide for a moment, and lays gold along every edge it passes, and a flock breaks out of the clouds; the opening then draws the clouds back in. Only then the clasp gives way | The first opening of a book, after the gilding | The fields of blue give way outward before it and flow back; a bright front with a soft wake, 220 px wide together, from the book's edge past the window's corner in 1,400 ms; the clasp starts 800 ms after the wave does | The same |
| Small wave | The figure flashes from its first star to its last, and a quick ring goes out from it, which sets off the surge of the sky | Every later opening | 500 ms, within the time of the clasp, so that nothing takes longer; about a third as strong | The same |
| The sky behind an open book | The same sky, dimmer, softer, and slower: the eye stays on the page, and a glance beside it still sees the sky move | Around the open book | Half the pace, all of it at half its strength, no shift of the depths; a comet or a few birds about every 30 s, at half their light; by day the sky is hazier there, with less contrast, and no rays come. Stirring, races, and the run of the whirl go on at half their light and a third of their bend, and not at all while the visitor writes, drags, or draws; it slows and dims together with the opening of the book and wakes with its closing | The same, above and below the page |
| Gold that rises | On a new book the book lifts and tilts, the foil of figure and title loosens from the cover in flecks, streams up, and goes out among the stars or the clouds; the pressed stars stay behind, unlit | "Start a new book" | 2 s; about 200 flecks, all from where foil lay | 80 flecks |
| Stars that wait | Every star of an unopened cover has a small light in it that never goes out, so that each is seen at once as something to touch. From one of them after another, all over the cover, a soft ring of light widens and fades, as a drop does on still water. Once a star is joined the rings come only from those that can still be joined, and near the pointer they hold back, so that the star that answers is alone | The cover of an unopened book, until it opens | Core 3 to 4 px with a glow of 14 px, `star-white`; a ring from 8 to 34 px across in 1,600 ms, from 60% to nothing, a new one every 350 ms in a scattered order that is never the reading order; at half strength once "Open" is offered, none at twelve stars. It is there with the first paint. With reduced motion, while the sky is held, and where no moving sky can be had, each star has its core and one thin ring that stands still | Rings to 26 px, so that no two touch |
| Star that answers | A star on the cover near the pointer opens its rays and brightens, and a thin line reaches out to it | Joining, on the cover | Reach 90 px; rays grow by 60% | Reach 56 px, shown above the finger |
| Line of gold | From the last star a taut thread reaches to a star the pointer is near, or follows the pointer while it is dragged. It never hangs on a pointer that only moves, and once the figure is ready it is gone as soon as the pointer turns away. When it meets a star it lies down on the leather as a line of gold, with a spark that runs along it | Joining | Line 2 px at a book 600 px high; spark 240 ms | The same |
| Gilding | The finished figure presses into the leather and a wave of light runs through it from the first star to the last; where it passes, thread becomes foil and a few flecks of leaf drift off | After the last star | 900 ms; about 60 flecks, gone in 1 s | 24 flecks |
| Leather (normal mapping + roughness map) | Grain, pores, softer and shinier where hands would hold it | The book | One texture set | Smaller textures |
| Gold foil (metalness + environment light) | Dull from one side, blazing from the other as the book tilts under the pointer | Constellation and title on the cover, page edges, clasp | Roughness 0.22 to 0.38 with a fine crackle; the book tilts up to 6° toward the pointer, once it has gold; while stars are being joined it holds still and only the light moves | It tilts by itself, once, slowly, when the visitor arrives, and follows a finger dragged beside it |
| Clasp | The brass piece turns and falls open with weight | Before the cover | 320 ms | The same |
| Light from the pages | As the cover rises, warm light pours from the gap, lies on the inside of the board and on the visitor's side of the sky, and settles into plain paper; by day the sky round the book sinks a little, so that the light reads against it | Opening | Strongest at a third of the way, gone when the camera arrives; a light with a soft shadow and two gradient sheets, no fog and no bloom | One gradient sheet |
| Soft shadows + ambient occlusion | The book hangs in the air at both hours; joints and bands are darker | The book | One key light from the upper left; occlusion baked | Smaller shadow map |
| Cover open | The cover swings, and nothing swings with it: the pages lie still. The leather stays leather all the way: the light that crosses it is broad and low, its grain shows through it, and it never gathers into a white spot. Where two pages lie open, the first of them lies on the inside of the board and goes over with it as one piece; where the book opens further in, the leaves before that place go over with the cover as one block. The camera rises until it looks straight down | Opening | Part of the 1,500 ms; light evens out as the camera arrives | The same |
| Seamless hand-over | Nothing: the 3D page and the flat page being filled are the same to the eye | Whenever a page comes to rest or starts to turn | The page's material goes from lit to its exact colours over 200 ms, then the flat page takes its place at the same position | The same |
| Page turn | The sheet bends from the corner that is held, shows its back, and falls; the pages under it are shaded by it | Open book | A curved fold that follows the pointer; the sheet has a front and a back with the real content of both pages | One page at a time, the same bend |
| Sunrise and sunset | To Light: light rises behind the book, the eye opens from the middle outward, the stars pale before it, and the whirl of star dust thickens into the whirl of clouds and goes on turning as it was. To Dark: the light sinks behind the book, the blue deepens to `midnight` from the edges inward, the clouds thin out into dust, and the stars come through, the bright ones first | Changing the theme mode in the sky | 2,000 ms, during which every control works and a second change turns it round from where it stands; in an open book the interface changes in 200 ms and the sky behind it in the same 2,000 ms | The same |
| Guide line | While an item is dragged, a hair-thin line of gold stands where it meets something: the middle of the page, both ways, its margins, or the edge or the middle of another item. The item leans onto it for a moment and slides off again with a little more pull | Moving, sizing, and widening an item | Holds within 8 units, lets go past 12; Alt sets it aside; tilt leans in the same way at 0°, 45°, and 90°. On lined and squared paper the lines of the paper come first. The line is there in 80 ms and gone at once | The same, holding within 12 units |
| Sticker peel + press | A corner lifts, the sticker curls off its sheet and follows the pointer with a shadow; let go, it lies flat | Sticker catalogue to page | Peel 260 ms; tilt follows the speed of the drag up to 8°; press 160 ms with a 3% squash. An object sticker lifts whole instead of curling | The same under the finger, held 40 px above it so it stays visible |
| Cut-out | A dashed line follows the finger around the subject; when it closes, the piece lifts out of the photo, its pale edge appears, and with "Use it" it falls onto the page where the photo was, as the rest of the photo fades | Cutting a photo into a sticker | The line snaps shut within 40 units of its start, never less than 22 nor more than 56 px on the screen; lift 320 ms, landing 160 ms | The same; a loupe beside the finger shows the line under it |
| Tape pull | The tape unrolls from its roll to the pointer, tight and straight; let go, it tears and lies flat | Tape from the sticker catalogue to page | Tear 180 ms with a jagged end that differs each time; angles snap lightly at 0° and 90° | The same |
| Ink stroke | The line swells and thins with speed and pressure; marker overlaps darken; gold ink shows the same foil as writing | Drawing | Pen 4 to 24 units, marker 16 to 80 units at 55% opacity, gold 6 to 30 units; one stroke never darkens itself | The same; a stylus gives real pressure |

Techniques for realistic scenes that Asterism leaves out: planar reflection, caustics, volumetric fog, emissive bloom, glass, live depth of field, and rim light. The light from the pages is made of a real light and gradients, because fog and bloom cost a phone the most and would blur the engraved line.

## Accessibility

- WCAG 2.2 level AA. Text has a contrast of at least 4.5:1 and controls at least 3:1; every pair in the role table meets it.
- The stars on the cover are real buttons in reading order, and one stop for the Tab key. Arrow keys move to the nearest star in that direction, Enter joins it, Backspace takes the last step back, and "Open" ends it. How many stars are joined is announced.
- The closed book is a real button, said as "Open the book" with its title. "Open" in the dock does the same and is said with the same words.
- Keyboard in an open book: Tab moves between items on a page in reading order, arrow keys move the selected item by 8 units (1 with Alt), `+` and `-` change its size, `[` and `]` tilt it, Delete removes it, and with nothing selected the arrow keys turn the page.
- The rail and the dock of an open book are one stop each for the Tab key; each piece of a closed book's dock is its own. The order is rail, left panel, page, item bar, dock, right panel. A folded panel is out of the order.
- Write by keyboard: Enter on Write takes the tool and sends the keyboard to the page last written on, or the first in view; Enter there begins a text box at the next free place. Escape puts the tool away.
- Words that stand on the turning sky (the line of a first visit) are parted from it letter by letter with the surface colour, so that no star turns into a letter and no cloud takes their contrast, however the whirl stands.
- Screen readers read a page as its text boxes in reading order, photos with the description the visitor gave, stickers by name, and a drawing as "Drawing" with the description the visitor gave it.
- Status messages (saved, exported, storage full) are announced without taking the focus.

## Voice and Tone

Short, calm, and concrete. A little wonder is welcome in the sky and never appears in a warning. Words name the thing: book, page, star, sticker, never "project", "canvas", or "asset".

| Moment | Right | Wrong |
| --- | --- | --- |
| An unopened book | "Join the stars to open it." | "Welcome to your creative journey!" |
| Fewer than 3 stars | "Two more stars.", "One more star." | "Minimum 3 nodes required" |
| A figure is ready, or a closed book | "Open" | "Submit" |
| Undoing a step | "Take back" | "Undo last node" |
| The right panel with nothing selected | "Click something on the page to change how it looks.", on touch "Tap" | "No selection" |
| The first page | "Write, stick, draw. It's yours." | "Get started by adding your first element" |
| The first use of Write | "Click where you want to write.", on touch "Tap where you want to write.", by keyboard "Press Enter to write on this page." | "Select an insertion point" |
| The title | "Give it a title" | "Please enter a project name" |
| Saved | "Saved" | "All changes synced successfully" |
| Not saved yet | "Saving" | "Sync in progress" |
| A change that could not be saved, in the open book | "Not saved" | "Sync failed" |
| Backup | "Your book lives in this browser. Save a file of it, in case it forgets." | "Export your data to avoid data loss" |
| Reminder | "'Summer in Bandung' has grown. Save a file of it?" | "Warning: 12 unsaved changes" |
| What to share | Picture: "For a feed or a story." Video: "Your book, opened and leafed through." PDF: "To print or to keep." Book file: "For a friend to open here and leaf through." | "Select export format" |
| A book from a file | "You're reading a book from a file. Your own is safe." with the button "Make it my book" | "Import successful" |
| Making it one's own | "Put this book in the place of yours? Yours has 24 filled pages." with the buttons "Save a file of mine first", "Replace mine", "Keep mine" | "Overwrite existing data?" |
| The page stopped working | "This page stopped working. Nothing was deleted." with the button "Reload" | "Application error" |
| An address with no page | "There's no page here." with the button "Back to your book" | "404 Not Found" |
| A part that did not load | "This didn't load. Check your connection." with the button "Try again" | "ChunkLoadError" |
| No photo in the book yet | "Your photos will be here." under the button "Choose photos" | "No media uploaded" |
| Several photos chosen | "Click a photo, or drag it onto the page.", on touch "Tap a photo to put it on the page." | "Upload complete" |
| A picture that cannot be read | "This picture can't be read. Try a JPEG, PNG, or WebP."; of several: "2 of 9 pictures can't be read." | "Unsupported MIME type" |
| A picture that is too large | "This picture is too large. It can have up to 40 MB and 50 megapixels." | "Payload too large" |
| The description of a photo or a drawing | "What does it show? For someone who can't see it." | "Alt text" |
| A piece too small to cut | "Draw round something larger." | "Invalid path" |
| A file that is not a book | "This file isn't an Asterism book." | "Parse error" |
| A page that holds all the drawing it can | "This page can hold no more drawing. Turn to another page." | "Stroke limit exceeded" |
| Storage full | "This browser has no room left. Your last change isn't saved. Save the book as a file now." | "Oops! Something went wrong" |
| Storage refused | "This browser won't keep your book. It's gone when this tab closes." | "IndexedDB unavailable" |
| A book that cannot be read | "Your book can't be read. Nothing was deleted." with the buttons "Open a book file", "Start a new one" | "Data corrupted" |
| Starting a new book | "Start a new book? 'Summer in Bandung' and its 24 filled pages are gone for good." with the buttons "Save a file first", "Start a new book", "Keep this one". One page reads "its 1 filled page"; none, "'Summer in Bandung' is gone for good."; without a title, "This book and its 24 filled pages are gone for good." or "This book is gone for good." Afterwards a screen reader hears "A new book. Join the stars to open it." | "Are you sure?" |
| A tool that waits for the page | "Click where you want to write.", "Drag a sticker onto the page, or click it.", "Draw on the page." On a touch screen "Tap" | "Text tool activated" |
| Starting over, in the dock | "New", said to a screen reader as "Start a new book" | "Reset" |
| The sky's movement | "Sky" in the dock of a closed book and at the foot of the rail, said to a screen reader as "Hold the sky still", then "Let the sky move" | "Disable animations" |
| A page removed | "Page 5 is removed." with the button "Undo" | "Are you sure you want to delete this page?" |
| Text at the end of a page | "Continue on the next page" | "Text limit reached" |
| Book open in another tab | "Your book is open in another tab. Fill it there." | "Error: resource locked" |
| Video not possible | "This browser can't make videos. A picture or a PDF works." | "Unsupported codec" |
