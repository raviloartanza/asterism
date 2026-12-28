# Architecture — Asterism

<!-- ARCHITECTURE owns the "how". Every decision is written with its reason; when a decision changes, its section is overwritten. Security controls live in SECURITY.md. -->

## Technology Stack

The workspace standard (`STACK.md`) in full, without a deviation. Beyond it:

| Layer | Technology | Reason |
| --- | --- | --- |
| 3D scene | Three.js, used directly with `WebGPURenderer` and TSL, pinned to an exact version | The book, its gold, its opening, and the page turn (`DESIGN.md`, Effects). Asterism owns its render loop, so no React stands in the render path. It falls back to WebGL 2 by itself (NFR-09). One place, `smoothFor`, sets fields inside it that are not part of its interface; check it at every upgrade. Its types, `@types/three` in the same version, are a development dependency |
| Motion | GSAP | Timelines for the gilding, the opening, and the closing. Movements of the interface and of the sky that CSS can do are CSS |
| Sky, and the cover of the first paint | SVG and CSS, without a library | The first paint shows the brighter stars as points, which SVG draws exactly at every size; without WebGL 2 a script adds their trails; and the first star on the cover answers before any 3D code is loaded (NFR-12) |
| Icons | Asterism's own, drawn as SVG paths in `src/ui/icons` | The dock and every control: the PO chose a set in the hand of an old engraver (`DESIGN.md`, Icons), which no library has. No icon package is installed |
| Storage | IndexedDB, behind one module | FR-22, FR-23: the only browser storage that holds photos in quantity. Its interface is small enough to use without a package |
| Video files | mediabunny, loaded when a video is asked for | FR-27: the browser encodes H.264 and writes no file; this is the maintained way to write one. MPL-2.0, free, used unchanged |
| PDF files | Our own writer, about 100 lines | FR-26: the file is one picture per page. The packages are over 180 kB each, one unmaintained and one with critical advisories this year |
| Book file | Our own container, `.asterism` | FR-24, FR-46: photos are compressed already, so an archive format adds nothing |
| Page editor | The browser's own elements | FR-11: the device's keyboard, selection, and input methods work as everywhere else. A canvas editor would have to imitate them, badly on phones |
| Ink | perfect-freehand | FR-15 and the Ink stroke effect: 2 kB turn a pointer's path into a line that swells and thins; the canvas alone draws only lines of one width |
| One tab at a time | The browser's Web Locks | FR-37: the lock ends by itself when a tab closes or crashes |

The facts behind these choices are in [docs/research/browser-capabilities.md](research/browser-capabilities.md) and [docs/research/libraries.md](research/libraries.md).

**No outside service** is used: no database, no sign-in, no storage, no email. Nothing has a quota that could stop the application, and the PO supplies no key.

## Components

| Folder | Responsible for | May import |
| --- | --- | --- |
| `src/book` | What the book is: types, the schema that checks a stored or imported one, the commands that change it, undo, filled pages; the rules of a constellation (the stars a cover offers, the lines, a figure made on request); the ready styles, and the rules of a title | Nothing |
| `src/store` | The book in use: applies commands, tells the interface, hands changes to storage | `book`, `storage` |
| `src/storage` | Reading and writing the book and its photos in IndexedDB, with an in-memory twin for tests; asking the browser to keep the data | `book` |
| `src/sky` | The night's stars with their trails and dust, the day's clouds, light, and birds, their movement, how they answer the hand, the aura of the book, and the page birds | `book` |
| `src/cover` | The closed book as a drawing, the stars on it and the joining of them, and the gold of the cover (constellation and title) as a picture | `book` |
| `src/page` | The flat page: items as elements, moving, resizing, tilting, text editing, ink capture; `drawPage`, which draws the same page on any canvas; and the foil of writing and ink | `book`, `stickers` |
| `src/stickers` | The sticker catalogue: rendered pictures, names, groups, search words; the tape patterns; the edge and shadow of engravings and cut-outs | `book` |
| `src/scene` | The book in 3D: closed, opening, open, its turning sheet, and the new book's movement; light, camera, quality steps, and the render loop. Entered through one module | `book`, three, gsap |
| `src/export` | Picture, PDF, video, and book file | `book`, `cover`, `page`, `scene` for the video, `storage` |
| `src/ui` | The dock, the item bar, the properties panel, the top row, catalogues, menus, dialogs, the icons, and the material they share | `book`, `store`, `page`, `stickers`, `export` |
| `src/app` | The one route, its metadata, its first paint, and the wiring of the parts: from the closed book to the open one and back | All |

**Sky, cover, scene: three layers.** The sky is the stars, their trails, and the dust by night, and clouds, light, and birds by day: SVG and gradients in the first paint, then a canvas of its own that makes the same drawing move (The living sky). It never enters the 3D scene. The scene is a transparent canvas over it that holds the one book. The cover is a picture of the same closed book, seen straight from the front: a script renders it, once by night and once by day, from the scene's own code with its camera and its first light, so the two are one book. The script is `npm run cover`: it opens `/cover-lab`, a page that exists only with `ASTERISM_LAB=1`, and writes AVIF pictures 720, 1,080, and 1,440 px wide into `public/cover/`. From the night picture of 720 px it also draws the light an opening is waited with, `seep.avif` and `seep-clasp.avif` (`scripts/seep.mts`). The picture has two uses: it is what the first paint shows, and it is the book where no graphics can be had. One layout (`src/book/closed-book.ts`) says where the closed book stands on the screen; the drawing is placed by it and the camera is derived from it, so the 3D book takes the place of the drawing without a visible step. The same layout gives the pole of the sky: the middle of the closed book, a point of the window that stays where it is while the book opens.

**Joining.** The stars and the lines between them are SVG in both cases: while the visitor joins, they lie over the drawing or over the canvas, on the same coordinates. The book therefore holds still until the figure is finished, and only its light follows the pointer. With the gilding the lines go into the material of the cover and the SVG is taken away in the same frame; from then on the book may tilt.

The rules of a figure are in `src/book` and know nothing of a pointer. A figure is a list of steps, and one star is always its end. A step to another star lays a line from the end to it, whether that star is new or already joined, so a shape can be closed; where that line lies already, only the end moves there. A drag may start at any joined star, which makes that star the end, so a figure can branch. The twelfth star is the last new one; lines between joined stars are still possible. Taking back undoes the last step. A figure made on request has 5 to 8 stars and no two lines that cross, and asking again gives another. The figure becomes part of the book only when the visitor opens it; until then it is lost with the page.

On the unopened cover touch moves are cancelled as well as `touch-action` set to `none`: with `touch-action` alone Chromium takes a quick stroke for a fling, and the next tap is lost. Every other surface that is dragged on needs the same.

**The gold of the cover.** The constellation and the title are drawn once on a canvas (`src/cover`) and become two maps of the cover's material: where the surface is metal, and how deep it is pressed. The unlit stars are in the depth map only. A change of title redraws only that canvas. The drawn cover shows the same shapes as SVG and the title as text, because both have to be there in the first paint.

**The two forms of a page.** While a page rests it is a *flat page*: real elements, laid exactly over the 3D book: one layout (`src/book/open-book.ts`) places the flat pages, and the camera is derived from the same layout. When it turns it is a *sheet*: a bending mesh whose front and back are textures drawn by `drawPage`. The hand-over goes: draw both pages, upload the textures once, show the sheet with its exact colours, hide the flat page in the same frame, then bring the light in while it bends; and the reverse when it lands. Neighbouring pages are drawn while the browser is idle, so a turn starts without a pause. Only the cover moves: the open book lies under it, taken apart into parts that ride with it, and no leaf lifts; where two pages lie open, the first page rests on the cover's inside and goes over with it. While the book waits closed, the pages that will lie open are painted (`paintAhead` in `src/app/use-turning.ts`) and the scene is built and sent (`useWarmUp` in `src/app/use-movement.ts`): after the first pointer move, tap, or key, or after six quiet seconds, and at once when the closed book stands there again after an opening or a new book; a click that comes sooner does it then.

**One drawing for everything.** `drawPage(context, page, size)` is the only code that draws a page on a canvas. The sheet, the thumbnails, the pictures, the PDF, and the video all call it, which is what makes an export equal to the page (NFR-05). Foil is a picture laid through the letters or the stroke, the same one in CSS and on the canvas.

**Text.** A text box is laid out in page units and the page is scaled as a whole, so its line breaks do not depend on the window. When editing ends, the lines are read from the browser and stored with the text; from then on the flat page and `drawPage` both use the stored lines. Typefaces are awaited before a page is drawn, and a typeface is loaded when a page or a style first needs it.

**Stickers are rendered ahead.** The application ships only pictures: 1,024 px on the longer side for the page and 192 px for the catalogue, as WebP with a transparent background, so a sticker costs a page no more than a photo does, and every export has it as it is. Two scripts make them from sources in `assets/`:

- *Object stickers* are modelled in Three.js from curves and heights, with the materials of real things (wax, enamel, brass, foil, pressed paper), and rendered once with many samples under one light from the upper left.
- *Engravings* are drawn as outlines with a height for each part; the script lays lines along the form, thickens them where it falls into shade, sets the tints a little out of register, and adds the paper with its die-cut edge.

Source and pictures are both in the repository; a changed source is rendered again by the same script. Each script also writes a contact sheet of a group, which is what the Engineer looks at while refining it (`DESIGN.md`, Craft of Every Asset).

**The chart** (the first paint's sky by night: the brighter stars of `src/sky/trails.ts`, as points drawn by `src/sky/still.ts`) is drawn ahead of time by `scripts/draw-chart.mts` and stands only in the HTML the server sends: the browser's bundle resolves `@/sky/drawing` to an empty stand-in (`turbopack.resolveAlias` in `next.config.ts`), so it is not sent a second time with the data React takes the page over with, and is fetched only where the server's is missing. The application's name is drawn from the outlines of Antonio 700, so no typeface is loaded for it. A second inline script says before the first paint how strong the book's aura is, from `asterism.stars`, and the styles draw its light without its streamers, which come with the canvas.

**The living sky.** The movement is drawn with WebGL 2 on one canvas, by the browser alone: the browser can do it, and Three.js would hold back the sky until it is loaded and draw the whole scene again for every frame of it. The stars come from one seeded list (`src/sky/trails.ts`), dealt so that any front of it holds the same mix of bright and faint, and a smaller screen draws the front of the same list; on a phone each is a little stronger. Each star has a distance of its own from the pole, so stars of different paces overtake each other and no two trails ever cross. Its place is worked out in the vertex shader from its pace and the sky's time, and whatever is added to it is worked out there too: a race and a comet add exactly one whole lap along a curve, so the star comes back into its own place, and the surge of an opening carries each star 25° to 70° on, for good. Nothing is read back and nothing is remembered from one frame to the next. Any moment of the sky is therefore drawn from one `Frame` (the sky's time, the depths' shift, how far it is dimmed, how far the trails have grown, the races and comets that run with their beginnings, the wave of light, the last places of the pointer with their strength), with every random choice seeded, so the video draws the same sky frame by frame (FR-27). `src/sky/hand.ts` keeps what the hand does. The dust is one call of points, each with its own distance and pace, bent and turned by the same places of the pointer; its arms are a pattern of brightness that turns more slowly than the dust runs through it, as in a real galaxy, so they never wind up. The haze is one shader on a small buffer, a quarter of the size and half the frames; the pass that lays it on the canvas also lets the light behind the book breathe, over the light the styles paint. The open book's place is marked by an empty `[data-book]` element, which the sky leaves alone under the hand; where one page is open, what runs on to its left is masked into the sky (`data-one`). The canvas is fetched after the first paint and takes the place of the SVG without a visible step, at the moment in which both show the same. The aura is a layer of the same canvas, night and day, worked out from the distance to the book's outline and the angle round the pole; what is soft of it is drawn on the small buffer. The sky gives way first: during the opening, a page turn, or a stroke its haze holds its frame. Its own quality steps (`src/sky/quality.ts`) take only what the eye does not miss: the size of the buffer the haze is drawn on, then how often it is drawn, then the pixel ratio. The haze, every point of dust, and every star stay on each device with a graphics chip, however slow it is. A step is a trial: one that brings no better rate is taken back for good, because then it is not the sky that is slow. About thirty frames a second, wavering or steady, is read as a screen the device holds back to save its battery, and nothing is tried. A change of step fades and is never seen. Where the processor does the drawing (no graphics chip) there is a lighter sky, without haze and with 350 stars, from the first frame, and so in the checks in CI. It judges itself by 120 of its own frames, or by fewer once two seconds of them have gone by. It stops when the tab is hidden. With reduced motion or held still it is one drawing that does not move; without WebGL 2 the SVG stands, and a script adds the trails to it (`src/sky/still.ts`).

**The sky by day** is drawn on the same canvas from the same `Frame`, so that the hand, the hold, the dimming, the surge, the wave, and the video work for both skies alike, and only one of the two is drawn, except during a sunrise or a sunset. Its clouds are far too rich to be worked out while they move, so they are painted beforehand: `npm run clouds` reckons rings of heaped clouds with their light and shade, at a quality no frame could pay for, and writes them into `public/sky/` as pictures that hold how much each point is lit, how deep it lies in shade, and how thick the cloud is there. The colours are laid on from the tokens in the shader. Each ring's picture is unrolled, the angle round the pole along one side and the logarithm of the distance along the other, and closes on itself both ways: turning it is a shift along the one, being drawn inward a shift along the other, a cloud shrinks with its distance by itself, and neither ever comes to an end or winds itself up. The rings lie over one another at paces of their own, so the sky does not repeat. A run and the surge add an angle of their own to each ring for good, as a race adds a lap by night; spreading from the click is a delay by distance, so it bends the clouds only while it lasts. The hand and the gaps bend and tear the clouds in that shader: no field is kept. Birds, drops, and motes are instanced shapes whose places are pure functions of the time, and the moments come from one seeded list. Nothing is there all at once: what is newly made, counted, or taken away comes up or thins out over a moment. The first paint by day is the noon's colours as gradients in the styles, without clouds: they come with the canvas and rise from the edge, so nothing has to match, and their pictures are fetched after the first paint, smaller ones on a phone. Where there is no WebGL 2 a still picture of the whirl stands in their place, which the same script writes with the living sky's own shader, by `scripts/draw-clouds.mts` and `/sky-lab`, a page that exists only with `ASTERISM_LAB=1`. The day gives way by the same rule in steps of its own: the size of the buffer the clouds are drawn on, then how often it is drawn, and never a ring, a cloud, or a drop. Where the processor does the drawing, and in the checks, the still picture turns as a whole, the canvas draws only the birds and the gaps, and compiles only those, and the styles carry the sunrise.

**First paint.** The server sends the chart, the picture of the closed book, its unlit stars, and the line of text as HTML and inline SVG. A small inline script knows before that paint which theme mode applies and, from the visitor's constellation in `localStorage`, whether to show the unlit stars or their figure in gold, and whether the sky is held still; it also asks for the one picture that fits the theme mode and the window, with high priority. The code that joins stars is part of the first load and needs no 3D. The scene is loaded once the page is idle or at the first star, whichever comes first, and only where the browser has WebGPU or WebGL 2; it builds the book behind the drawing; it takes over only when its first frame is ready. If the figure is finished before that, light seeps from between the pages until it is. The title field's typeface is not preloaded, because the field comes only with the gold; nor is the title's own on the cover, because a first visit shows no title, and where a figure is kept the first paint's script asks for it.

**Panels.** The properties panel, the catalogues, and the page overview are fetched when they are first asked for, never in the first load. What the item bar and the properties panel offer for an item is one list by the item's kind, so that a new kind of item brings its settings to both places at once, and both change the book through the same commands.

**Quality steps.** The scene measures its frame time and steps down: pixel ratio, then shadow map size, then the number of flecks. A frame drawn at 2.5 or more device pixels to one of the page's is drawn without multisampling. Only frames of a steady movement count, never those of loading, building, or a change of size. A device with clear room to spare is tried one step sharper, and stays below for good where that did not hold, so quality never swings back and forth. It draws only when something moves; at rest the book is drawn at the device's own pixels. The drawing buffers are let go one second after the last frame and made again by the next movement. No step removes a movement or a feature.

**Where no graphics can be had** (NFR-09), the picture of the closed book stays, and every movement is a cross-fade.

## Data Model

Terms follow [GLOSSARY.md](../GLOSSARY.md). IndexedDB database `asterism`, with five stores and no unique index besides the keys.

| Store | Key | Holds |
| --- | --- | --- |
| `books` | `id` | Title, constellation (none while unopened), order of page ids, last page seen, most filled pages ever, created and opened times, time of the last book file and the pages changed since, schema version |
| `pages` | `id` | Book id, paper (kind and colour), items in drawing order; an ink is a colour or "the paper's own", which follows the paper |
| `photos` | `id` | The re-encoded picture as a Blob, its width and height |
| `cutouts` | `id` | Photo id, the closed cutting line in the photo's own measure, a name, whether "My stickers" lists it |
| `settings` | name | The id of the visitor's book, theme mode, the Asterism mark, last ink and typeface, when the reminder was put away |

A **constellation** is 3 to 12 stars, each a point in a square of 1000 by 1000, and the lines between them as pairs in the order they were drawn. The square stands in the upper part of the cover, clear of its edges and of the place of the title, and `src/book/closed-book.ts` says where. The stars an unopened cover offers are one fixed, hand-placed set in `src/book`, the same for everybody.

Every item has an `id`, a place (`x`, `y`), a size, a tilt, and one of five kinds:

| Kind | Its own fields |
| --- | --- |
| Text box | Text, stored lines, typeface, size, weight, italic, underline, colour, finish, alignment, letter spacing, line spacing |
| Sticker | Name in the catalogue, or the id of a cut-out |
| Tape | Pattern, length, and the seed of its torn ends |
| Photo | Photo id, crop, mount, description |
| Drawing | Strokes: tool, colour or gold, width, points with pressure |

**One book.** The settings name the visitor's book, and the application never shows or lists another. The first book is written when its figure is finished, with 12 blank pages. A second record exists only when a book could not be read: it stays in the store untouched, and the settings name the new one that was started in its place.

**Starting a new book and replacing** each happen in one transaction, before its movement starts: the new book, its pages, and its photos are written, the settings name it, and the old book is deleted. If any of it fails, the old book is as it was. Both keep "My stickers".

A page is stored by itself, so saving one change writes one page and not the book. The closed book needs only its own record; its pages are read right after the first paint, so opening does not wait for them. A photo or a cut-out is deleted when no page uses it and "My stickers" does not list it. A cut-out is kept as a line over its photo and not as a second picture, which saves space and stays sharp at every size. Four things are also kept in `localStorage`, because they have to be known before the first paint: the theme mode, the constellation of the book, which is only numbers (`asterism.figure`), the most pages the book ever had filled (`asterism.stars`), and whether the sky is held still (`asterism.skyStill`). Where they differ from the database, the database is the truth.

## Data Flow

1. **A change.** Gesture or key → command → `book` returns the changed page → the store shows it and records it for undo → storage writes that page at once. While a write is under way further changes gather, and go together as soon as it ends, so there is never a queue. There is no pause before a write, because WebKit drops one asked for while the page is being left. The interface says "Saved" when the write is complete, not before, and "Saving" only once a change has waited long enough to be noticed.
2. **A photo.** File from the device → checked and re-encoded as JPEG, or as PNG when it has transparent parts (`SECURITY.md`, Input Validation) → stored → a photo item refers to it. The file input names JPEG, PNG, and WebP, because that makes an iPhone hand over a converted picture instead of HEIC.
3. **A turn.** Flat page → `drawPage` → sheet → flat page of the next spread.
4. **A picture or a PDF.** Pages → `drawPage` at the export size → PNG, or JPEG inside the PDF.
5. **A video.** The scene runs its own clock at 30 frames per second on a separate 1080×1920 target; every frame is encoded in turn, faster than real time where the device can. A test frame decides first whether this browser can encode H.264. Where it cannot, among them Firefox on Android, the interface says so and offers pictures and PDF.
6. **Sharing.** When a file is ready the dialog shows a Share and a Download button. Sharing starts from that new tap, because browsers refuse it when the first tap is more than a few seconds old.
7. **A book file.** The book, its pages, and what they use → one `.asterism` file: a fixed header, the length of the manifest, the manifest as JSON, then the photos at the offsets it names. It holds only the photos and cut-outs that stand on a page, so nothing goes to a friend that the book does not show. It is made in memory and handed to the share menu or saved.
8. **Opening one.** File, chosen or dropped on the window → checked whole (`SECURITY.md`, Input Validation) → held in memory and shown in the reading view, where the scene and the pages are given that book and the tools are not there. "Make it my book" gives every record a new id and replaces the visitor's own (Data Model); the cut-outs in it join "My stickers". Without it nothing is written.

**Two tabs.** One Web Lock stands for the visitor's book. A tab takes it when it opens the book, writes its title, finishes its figure, empties it, or replaces it, and lets it go when the book is closed again. The reading view needs none. Where the browser refuses locks along with the site's data, the book opens without one. The tab that gets the lock reads the book from storage again before it shows it, so a tab never writes over what another one saved. A tab that comes back into view reads the closed book again.

**The view** (closed book, open book, reading view) is kept in the browser's history without changing the address, so the Back button closes the book and nothing about it is in the URL.

## API Contracts

There is no server route. The contracts between the parts:

| Interface | Input | Output | Errors |
| --- | --- | --- | --- |
| `storage.loadBook()`, `savePage(page)`, `saveBook(record)`, `replaceBook(book)`, `putPhoto`, `getPhoto` | A record, an id, or a whole book | The record, or done; `loadBook` gives nothing when there is no book yet. A new book is `replaceBook` with a blank one. `keep()` asks the browser not to clear the data, after the first real change | `full`, `refused`, `damaged` |
| `applyCommand(book, command)` | A book and one command | The changed book and the command that undoes it | None: a command that does not fit changes nothing |
| `drawPage(context, page, size)` | A 2D context, a page with its photos loaded, a size in pixels | The page, drawn | `photo-missing`, drawn as an empty mount |
| `exportPicture`, `exportPdf`, `exportVideo` | Pages, a shape, a progress callback, a signal to cancel | A file | `cannot-encode`, `cancelled`, `failed` |
| `openBookFile(file)`, `makeBookFile(book)` | A file; a book | The book it holds, not yet stored; a file | `not-a-book`, `damaged`, `newer-version` |
| `createSky(host)`; `show(count)`, `light(from, to)`, `hold(held)`, `dim(share)`, `busy(moving)`, `wave()`, `depart(share)`, `dispose()` | The element with the chart of the first paint; how many pages were filled, for the aura and the birds; whether the depths stop following the pointer (a figure being joined); how far the sky lies behind the open book (0 to 1, on the movement's clock, which also surges it); whether the book is moving, when the haze holds its frame; that the figure has turned to gold, when a light runs out over the whole sky; how far the page birds have flown off as a new book is started. The sky lays itself again when the window changes size, when the fonts arrive, and when its chart changes size | The living sky; the aura that grows; the page birds that join one after another | None |
| `createCover(host, {onStar, onFinish, inScene})`; `show(constellation)`, `press(star)`, `attend(star)`, `take()`, `draw()`, `finish()`, `settle()`, `unfinish()`, `gold(title)`, `wave()` (the map of the gilding's wave, for the scene), `frame()`, `holds()`, `lettering(title)`, `leaving(title)` (the gold that leaves the cover, for the new book's movement), `stands(on, fade)`, `wait()` (the light from between the pages while an opening is not yet ready), `unwait()`, `passOn()` (as the movement begins: what the movement does not have goes out above it, and the waiting light is held there), `handOver()` (as the clasp gives way: the waiting light goes out), `dispose()` | The element with the drawn cover of the first paint | Each star as it is joined; the finished figure, with a promise that ends with the wave of light; the gold as a canvas, for the scene | None |
| `createScene(onLost)`, which resolves with the scene; for the closed book `stand(frame)` (resolves once the book is drawn there), `dress(gold)` (another sheet of gold, drawn at once; at the end of the wave of light the page calls it in the frame in which the drawing's figure leaves), `light(x, y)`, `tilt(x, y)`, `sway()`; for a new book `readyRenewal()` and `renewal({host, frame, sheet}, {moment, done})`, which plays the gold rising and returns `finish()`, or nothing where it cannot draw; `open(host)` moves the one canvas to the open book; for that one `ready(view)` (builds and sends what a movement of that view draws), `opening(view, told)` and `closing(view, told)`, each returning `hurry()`, `finish()`, `turn(way)`, and `lay(layout)` (the window changed its height: the movement goes on from where it stands, laid out anew), `show(view)`, `prepare(pictures)`, `turn(sheet, done)` returning `play()`, `drag(x, y)`, `release(velocity)`, `finish()`; `theme()`, `dispose()` | The element to draw in and what the interface wants | `told.moment(moment)` at each frame of the opening or the closing and `told.done(way)` at its end; `done` when a page turn ends; `onLost` when graphics are lost | `no-graphics` (`NoGraphics`), which selects the drawn cover (NFR-09) |

## Environments and Deployment

| Environment | Address | Variables |
| --- | --- | --- |
| Staging | https://staging-asterism.piloo.site | None |
| Production | https://asterism.piloo.site | None |

As in `STACK.md` (Hosting, Deployment). A book made at staging stays at staging's address: the browser keeps each address's storage apart.

## Testing Strategy

| Kind | Covers |
| --- | --- |
| Unit (Vitest) | `book`: every command and its undo, filled pages, the schema against damaged and hostile book files; the rules of a constellation. The PDF writer and the book file, read back byte by byte |
| Component (Vitest) | Panels, dialogs, and the page's keyboard control, with the in-memory storage |
| End to end (Playwright) | The path of each persona at the three sizes of `STACK.md`: join the stars on the cover, fill the book with every kind of item, give it a title, close, come back, save its file, start a new book, read that file and make it one's own, export; a second tab. The cover is driven through its buttons, and the pixels of the scene are not compared, because CI has no graphics hardware |
| Storage end to end (Playwright) | A real database: a reload keeps writing, order, title and last page; typing is written as the page is hidden; a second tab; a new book and replacing, also when the browser runs full in the middle of it; a full and a refusing browser; a record that cannot be read; the direct arrival. All on the laptop; those tagged `@engines` also on the phone and in Firefox and WebKit |
| The main flow in every engine (Playwright) | One short walk with touch, at the phone's and the tablet's size, in Chromium, Firefox, and WebKit: join the stars, open the book, write, turn the page, choose a paper, close, come back and find it all. It fails on any error the page throws. Firefox and WebKit run it in CI only, each in a job of its own, because their software drawing is slow; it looks at where a movement ends, not at how it runs |
| The living sky (Playwright) | On the laptop; the test tagged `@engines` (the sky is there, and a click on it does nothing else) also in Firefox and WebKit |
| Page drawing (Playwright, in Chromium, Firefox, and WebKit) | The flat page against `drawPage` at 1080 px, with each typeface: same line breaks, and every ink pixel of the resting page within 1 px both ways (NFR-05). The field being typed in is compared too, and held to what was measured where an engine sets a field differently: Caveat 5 px in Chromium and Firefox, and a tilted field in WebKit 2 px in Playfair Display and Special Elite; the line breaks are the same. The test page `/drawing-lab` exists only when the server runs with `ASTERISM_LAB=1`. Photo import: orientation kept, location gone |
| Performance (Lighthouse CI) | The one page, with the budgets of `STACK.md` |
| By the PO at staging | Frame rate, the hand-over, how ink and paper feel, video on a real phone |

## Directory Structure

| Path | Holds |
| --- | --- |
| `src/` | The folders of Components, and `proxy.ts`, which sets the Content Security Policy with a new nonce for each response |
| `public/` | Icons, the link preview picture, the copies of the logo, textures, the pictures of the closed book, the pictures of the day's clouds, and the pictures of the stickers |
| `tests/` | End-to-end and page drawing tests; unit tests sit beside the code they test |
| `assets/` | The sources of the stickers and the tape patterns, and the Antonio font file with its licence (`assets/fonts/antonio-latin-700.woff2`, from https://fonts.gstatic.com/s/antonio/v22/gNMbW3NwSYq_9WD34ngK5F8vR8T0PVyW9itPaWE.woff2, SIL Open Font License 1.1) |
| `scripts/` | The script that derives the icons from the logo files, the one that draws the star chart, the one that renders the pictures of the closed book, the one that paints the day's clouds and their still picture (`draw-clouds.mts`), the two that render the stickers and their contact sheets, the two that cut the interface's icons and the dock's plates (`cut-icons.mts`, `cut-plates.mts`), and `start.mjs`, which runs the built application for the end-to-end and performance tests |
| `docs/` | These documents and the research behind them |

Textures are made in code first. A texture code cannot make is CC0. Each such file is listed here with its address and its licence when the Engineer adds it.
