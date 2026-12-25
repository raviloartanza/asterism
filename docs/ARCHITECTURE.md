# Architecture — Asterism

<!-- ARCHITECTURE owns the "how". Every decision is written with its reason; when a decision changes, its section is overwritten. Security controls live in SECURITY.md. -->

## Technology Stack

The workspace standard (`STACK.md`) in full, without a deviation. Beyond it:

| Layer | Technology | Reason |
| --- | --- | --- |
| 3D scene | Three.js, used directly with `WebGPURenderer` and TSL, pinned to an exact version | The book, its gold, its opening, and the page turn (`DESIGN.md`, Effects). Asterism owns its render loop, so no React stands in the render path. It falls back to WebGL 2 by itself (NFR-09). Its types, `@types/three` in the same version, are a development dependency |
| Motion | GSAP | Timelines for the gilding, the opening, and the ways between a constellation and a book. Movements of the interface and of the sky that CSS can do are CSS |
| Sky | SVG and CSS, without a library | An engraved chart is made of lines, which SVG draws exactly at every size; its layers move as compositor layers, which cost nearly nothing on a phone; and the first star answers before any 3D code is loaded (NFR-12) |
| Icons | Lucide | The tool strip and controls |
| Storage | IndexedDB, behind one module | FR-22, FR-23: the only browser storage that holds photos in quantity. Its interface is small enough to use without a package |
| Video files | mediabunny, loaded when a video is asked for | FR-27: the browser encodes H.264 and writes no file; this is the maintained way to write one. MPL-2.0, free, used unchanged |
| PDF files | Our own writer, about 100 lines | FR-26: the file is one picture per page. The packages are over 180 kB each, one unmaintained and one with critical advisories this year |
| Book file | Our own container, `.asterism` | FR-24, FR-46: photos are compressed already, so an archive format adds nothing |
| Page editor | The browser's own elements | FR-11: the device's keyboard, selection, and input methods work as everywhere else. A canvas editor would have to imitate them, badly on phones |
| Ink | perfect-freehand | FR-15 and the Ink stroke effect: 2 kB turn a pointer's path into a line that swells and thins; the canvas alone draws only lines of one width |
| One tab per book | The browser's Web Locks | FR-37: the lock ends by itself when a tab closes or crashes |

The facts behind these choices are in [docs/research/browser-capabilities.md](research/browser-capabilities.md) and [docs/research/libraries.md](research/libraries.md).

**No outside service** is used: no database, no sign-in, no storage, no email. Nothing has a quota that could stop the application, and the PO supplies no key.

## Components

| Folder | Responsible for | May import |
| --- | --- | --- |
| `src/book` | What a book is: types, the schema that checks a stored or imported one, the commands that change it, undo, filled pages; the rules of a constellation (its stars, its lines, its fit on a cover, a figure made on request); the leathers, the ready styles, and the rules of a title | Nothing |
| `src/store` | The open book and the list of books: applies commands, tells the interface, hands changes to storage | `book`, `storage` |
| `src/storage` | Reading and writing books and photos in IndexedDB, with an in-memory twin for tests; asking the browser to keep the data | `book` |
| `src/sky` | The chart in its layers, the stars within reach and the joining of them, the constellations of the visitor's books with their page stars | `book` |
| `src/page` | The flat page: items as elements, moving, resizing, tilting, text editing, ink capture; `drawPage`, which draws the same page on any canvas; the foil; and the gold of a cover (constellation and title) as a picture | `book`, `stickers` |
| `src/stickers` | The sticker catalogue: rendered pictures, names, groups, search words; the tape patterns; the edge and shadow of engravings and cut-outs | `book` |
| `src/scene` | The one book: closed, in hand, opening, and its turning sheet; light, camera, quality steps, and the render loop. Entered through one module | `book`, three, gsap |
| `src/export` | Picture, PDF, video, and book file | `book`, `page`, `scene` for the video, `storage` |
| `src/ui` | Panels, menus, dialogs, the text bar, and the tool strip | `store`, `page`, `stickers`, `export` |
| `src/app` | The one route, its metadata, its first paint, and the wiring of the parts: the way from the sky to a book and back | All |

**The sky and the book are two things.** The sky is SVG and never enters the 3D scene. The scene is a transparent canvas over it and holds one book, never more: other books are constellations. Where one becomes the other, both sides use the same figure: `src/book` gives the lines of a constellation in one square, `src/sky` says where that square stands on the screen, and the scene starts its gold exactly there, so the change of hands is not seen.

**The gold of a cover.** The constellation and the title are drawn once on a canvas (`src/page`) and become two maps of the cover's material: where the surface is metal, and how deep it is pressed. The leather is one texture set per grain, tinted. A change of title redraws only that canvas.

**The two halves of a book.** While a page rests it is a *flat page*: real elements, laid exactly over the 3D book: one layout (`src/book/open-book.ts`) places the flat pages, and the camera is derived from the same layout. When it turns it is a *sheet*: a bending mesh whose front and back are textures drawn by `drawPage`. The hand-over goes: draw both pages, upload the textures once, show the sheet with its exact colours, hide the flat page in the same frame, then bring the light in while it bends; and the reverse when it lands. Neighbouring pages are drawn while the browser is idle, so a turn starts without a pause. The two leaves the cover lifts carry their own pages, drawn by `drawPage` before the movement starts (`src/page/leaf-pictures.ts`). While a book is in hand, the pages its cover will show and lift are painted and sent to the graphics card (`paintAhead` in `src/app/use-turning.ts`), so the click on Open waits for none; one that comes before they are ready paints them then.

**One drawing for everything.** `drawPage(context, page, size)` is the only code that draws a page on a canvas. The sheet, the thumbnails, the pictures, the PDF, and the video all call it, which is what makes an export equal to the page (NFR-05). Foil is a picture laid through the letters or the stroke, the same one in CSS and on the canvas.

**Text.** A text box is laid out in page units and the page is scaled as a whole, so its line breaks do not depend on the window. When editing ends, the lines are read from the browser and stored with the text; from then on the flat page and `drawPage` both use the stored lines. Typefaces are awaited before a page is drawn, and a typeface is loaded when a page or a style first needs it.

**Stickers are rendered ahead.** The application ships only pictures: 1,024 px on the longer side for the page and 192 px for the catalogue, as WebP with a transparent background, so a sticker costs a page no more than a photo does, and every export has it as it is. Two scripts make them from sources in `assets/`:

- *Object stickers* are modelled in Three.js from curves and heights, with the materials of real things (wax, enamel, brass, foil, pressed paper), and rendered once with many samples under one light from the upper left.
- *Engravings* are drawn as outlines with a height for each part; the script lays lines along the form, thickens them where it falls into shade, sets the tints a little out of register, and adds the paper with its die-cut edge.

Source and pictures are both in the repository; a changed source is rendered again by the same script. Each script also writes a contact sheet of a group, which is what the Engineer looks at while refining it (`DESIGN.md`, Craft of Every Asset).

**First paint.** The server sends the chart and the stars within reach as inline SVG, with the first line of text. A small inline script knows before that paint which theme mode applies and whether the visitor has a book. The code that joins stars is part of the first load and needs no 3D. The scene is loaded once the page is idle or at the first star, whichever comes first, and builds the book while the visitor draws; it takes over only when its first frame is ready. If the figure is done before that, the line of gold keeps running along the constellation until it is.

**Quality steps.** The scene measures its frame time and steps down: pixel ratio, then shadow map size, then the number of flecks. Only frames of a steady movement count, never those of loading, building, or a change of size. A device with clear room to spare is tried one step sharper, and stays below for good where that did not hold, so quality never swings back and forth. It draws only when something moves; at rest the book is drawn at the device's own pixels. The drawing buffers are let go one second after the last frame and made again by the next movement. No step removes a movement or a feature.

**Where no graphics can be had** (NFR-09), the book is a drawing in CSS with the same gold picture on it, and every movement is a cross-fade.

## Data Model

Terms follow [GLOSSARY.md](../GLOSSARY.md). IndexedDB database `asterism`, with five stores and no unique index besides the keys.

| Store | Key | Holds |
| --- | --- | --- |
| `books` | `id` | Title, leather, constellation, order of page ids, last page seen, most filled pages ever, created and opened times, time of the last book file and the pages changed since, whether it is the example book, schema version |
| `pages` | `id` | Book id, paper (kind and tone), items in drawing order |
| `photos` | `id` | The re-encoded picture as a Blob, its width and height |
| `cutouts` | `id` | Photo id, the closed cutting line in the photo's own measure, a name, whether "My stickers" lists it |
| `settings` | name | Theme mode, the Asterism mark, last ink and typeface, whether the example book was placed, when the reminder was put away |

A **constellation** is 3 to 12 stars, each a point in a square of 1000 by 1000, and the lines between them as pairs in the order they were drawn. Its place in the sky is worked out from the order of the books and not stored.

Every item has an `id`, a place (`x`, `y`), a size, a tilt, and one of five kinds:

| Kind | Its own fields |
| --- | --- |
| Text box | Text, stored lines, typeface, size, weight, italic, underline, colour, finish, alignment, letter spacing, line spacing |
| Sticker | Name in the catalogue, or the id of a cut-out |
| Tape | Pattern, length, and the seed of its torn ends |
| Photo | Photo id, crop, mount, description |
| Drawing | Strokes: tool, colour or gold, width, points with pressure |

A page is stored by itself, so saving one change writes one page and not the book. The sky and the index read only the `books` store; a book's pages are read when it comes down. A photo or a cut-out is deleted when no page uses it and "My stickers" does not list it. A cut-out is kept as a line over its photo and not as a second picture, which saves space and stays sharp at every size. Theme mode is also kept in `localStorage`, because it has to be known before the first paint, and so is the fact that there is a book of the visitor's (`asterism.hasBooks`, never which). Where it differs from the database, the database is the truth.

The example book is content: `content/example-book/` holds it in the form of a book file's manifest with its photos, and it is placed in the sky by the same code that keeps a copy of a book file.

## Data Flow

1. **A change.** Gesture or key → command → `book` returns the changed page → the store shows it and records it for undo → storage writes that page at once. While a write is under way further changes gather, and go together as soon as it ends, so there is never a queue. There is no pause before a write, because WebKit drops one asked for while the page is being left. The interface says "Saved" when the write is complete, not before, and "Saving" only once a change has waited long enough to be noticed.
2. **A photo.** File from the device → checked and re-encoded as JPEG, or as PNG when it has transparent parts (`SECURITY.md`, Input Validation) → stored → a photo item refers to it. The file input names JPEG, PNG, and WebP, because that makes an iPhone hand over a converted picture instead of HEIC.
3. **A turn.** Flat page → `drawPage` → sheet → flat page of the next spread.
4. **A picture or a PDF.** Pages → `drawPage` at the export size → PNG, or JPEG inside the PDF.
5. **A video.** The scene runs its own clock at 30 frames per second on a separate 1080×1920 target; every frame is encoded in turn, faster than real time where the device can. A test frame decides first whether this browser can encode H.264. Where it cannot, among them Firefox on Android, the interface says so and offers pictures and PDF.
6. **Sharing.** When a file is ready the dialog shows a Share and a Download button. Sharing starts from that new tap, because browsers refuse it when the first tap is more than a few seconds old.
7. **A book file.** Books, pages, and photos → one `.asterism` file: a fixed header, the length of the manifest, the manifest as JSON, then the photos at the offsets it names. It is made in memory and handed to the share menu or saved.
8. **Opening one.** File → checked whole (`SECURITY.md`, Input Validation) → held in memory and shown in the reading view. "Keep a copy" gives every record a new id and stores the books beside those already there; without it nothing is written. A file with several books, a backup, asks first which to keep.

**Two tabs.** A book is held by a Web Lock on its id from Open, or from the first change of its name in the hand, until it is closed or put back, and removing one takes the same lock. Where the browser refuses locks along with the site's data, books open without one. The tab that gets the lock reads the book from storage again before it shows it, so a tab never writes over what another one saved. A tab that comes back into view reads the list of books again.

**The view** (sky, book in hand, open book, reading view) is kept in the browser's history without changing the address, so the Back button closes a book and nothing about a book is in the URL.

## API Contracts

There is no server route. The contracts between the parts:

| Interface | Input | Output | Errors |
| --- | --- | --- | --- |
| `storage.savePage(page)`, `saveBook`, `loadBook`, `listBooks`, `removeBook`, `putPhoto`, `getPhoto` | A record or an id | The record, or done; `listBooks` gives the book records and how many were set aside. `keep()` asks the browser not to clear the data, after the first real change | `full`, `refused`, `damaged` |
| `applyCommand(book, command)` | A book and one command | The changed book and the command that undoes it | None: a command that does not fit changes nothing |
| `drawPage(context, page, size)` | A 2D context, a page with its photos loaded, a size in pixels | The page, drawn | `photo-missing`, drawn as an empty mount |
| `exportPicture`, `exportPdf`, `exportVideo` | Pages, a shape, a progress callback, a signal to cancel | A file | `cannot-encode`, `cancelled`, `failed` |
| `openBookFile(file)` | A file | The books it holds, not yet stored | `not-a-book`, `damaged`, `newer-version` |
| `createSky(host, {stars, onJoin, onChoose})`; `placeOf(constellation)`, `show(books)` | The element with the chart of the first paint | The visitor's figure as it grows; which book was chosen; where a figure stands on the screen | None |
| `createScene(host, onLost)`; for the closed book `dress(leather, gold)`, `gild(from, done)`, `rise(from, done)`, `fold(to, done)`, `tilt(x, y)`; for the open one `opening(view, done)`, `closing(view, done)`, `show(view)`, `prepare(pictures)`, `turn(sheet, done)` returning `play()`, `drag(x, y)`, `release(velocity)`, `finish()`; `theme()`, `dispose()` | The element to draw in and what the interface wants; `from` and `to` are where a constellation stands on the screen | `done` when a movement ends; `onLost` when graphics are lost | `no-graphics` (`NoGraphics`), which selects the flat book (NFR-09) |

## Environments and Deployment

| Environment | Address | Variables |
| --- | --- | --- |
| Staging | https://staging-asterism.piloo.site | None |
| Production | https://asterism.piloo.site | None |

As in `STACK.md` (Hosting, Deployment). Books made at staging stay at staging's address: the browser keeps each address's storage apart.

## Testing Strategy

| Kind | Covers |
| --- | --- |
| Unit (Vitest) | `book`: every command and its undo, filled pages, the schema against damaged and hostile book files; the rules of a constellation. The PDF writer and the book file, read back byte by byte |
| Component (Vitest) | Panels, dialogs, and the page's keyboard control, with the in-memory storage |
| End to end (Playwright) | The path of each persona at the three sizes of `STACK.md`: join stars, name the book, fill it with every kind of item, close, come back, save its file, read that file and keep a copy, export; a second tab on the same book. The sky is driven through its buttons, and its pixels are not compared, because CI has no graphics hardware |
| Storage end to end (Playwright) | A real database: a reload keeps writing, order, title and last page; typing is written as the page is hidden; a second tab; removing; a full and a refusing browser; a record that cannot be read; the direct arrival. All on the laptop; those tagged `@engines` also on the phone and in Firefox and WebKit |
| Page drawing (Playwright, in Chromium, Firefox, and WebKit) | The flat page against `drawPage` at 1080 px, with each typeface: same line breaks, and every ink pixel of the resting page within 1 px both ways (NFR-05). The field being typed in is compared too, and held to what was measured where an engine sets a field differently: Caveat 5 px in Chromium and Firefox, and a tilted field in WebKit 2 px in Playfair Display and Special Elite; the line breaks are the same. The test page `/drawing-lab` exists only when the server runs with `FOLDLORE_LAB=1`. Photo import: orientation kept, location gone |
| Performance (Lighthouse CI) | The one page, with the budgets of `STACK.md` |
| By the PO at staging | Frame rate, the hand-over, how ink and paper feel, video on a real phone |

## Directory Structure

| Path | Holds |
| --- | --- |
| `src/` | The folders of Components, and `proxy.ts`, which sets the Content Security Policy with a new nonce for each response |
| `content/` | The example book |
| `public/` | Icons, the link preview picture, the copies of the logo, textures, and the pictures of the stickers |
| `tests/` | End-to-end and page drawing tests; unit tests sit beside the code they test |
| `assets/` | The sources of the stickers and the tape patterns, and the Antonio font file with its licence (`assets/fonts/antonio-latin-700.woff2`, from https://fonts.gstatic.com/s/antonio/v22/gNMbW3NwSYq_9WD34ngK5F8vR8T0PVyW9itPaWE.woff2, SIL Open Font License 1.1) |
| `scripts/` | The script that derives the icons from the logo files, the two that render the stickers and their contact sheets, and `start.mjs`, which runs the built application for the end-to-end and performance tests |
| `docs/` | These documents and the research behind them |

Textures are made in code first. The photos of the example book are CC0, and so is any texture code cannot make. Each such file is listed here with its address and its licence when the Engineer adds it.
