# Architecture — Foldlore

<!-- ARCHITECTURE owns the "how". Every decision is written with its reason; when a decision changes, its section is overwritten. Security controls live in SECURITY.md. -->

## Technology Stack

The workspace standard (`STACK.md`) in full, without a deviation. Beyond it:

| Layer | Technology | Reason |
| --- | --- | --- |
| 3D scene | Three.js, used directly with `WebGPURenderer` and TSL, pinned to an exact version | The opening, the shelf, the book, and the page turn (`DESIGN.md`, Effects). Foldlore owns its render loop, so no React stands in the render path. It falls back to WebGL 2 by itself (NFR-09). Its types, `@types/three` in the same version, are a development dependency |
| Motion | GSAP with ScrollTrigger | One long authored sequence tied to the scroll, and timelines for the pull, the cover, and the bloom. Its own scrub does the lag, so no smooth-scroll library is added. Movements of the interface that CSS can do are CSS |
| Icons | Lucide | The tool strip and controls |
| Storage | IndexedDB, behind one module | FR-22, FR-23: the only browser storage that holds photos in quantity. Its interface is small enough to use without a package |
| Video files | mediabunny, loaded when a video is asked for | FR-27: the browser encodes H.264 and writes no file; this is the maintained way to write one. MPL-2.0, free, used unchanged |
| PDF files | Our own writer, about 100 lines | FR-26: the file is one picture per page. The packages are over 180 kB each, one unmaintained and one with critical advisories this year |
| Backup file | Our own container | FR-24: photos are compressed already, so an archive format adds nothing |
| Page editor | The browser's own elements | FR-11: the device's keyboard, selection, and input methods work as everywhere else. A canvas editor would have to imitate them, badly on phones |
| Ink | perfect-freehand | FR-15 and the Ink stroke effect: 2 kB turn a pointer's path into a line that swells and thins; the canvas alone draws only lines of one width |
| Sound | The browser's Web Audio | FR-34: a dozen short files played on an act need no library |
| One tab per book | The browser's Web Locks | FR-37: the lock ends by itself when a tab closes or crashes |

The facts behind these choices are in [docs/research/browser-capabilities.md](research/browser-capabilities.md) and [docs/research/libraries.md](research/libraries.md).

**No outside service** is used: no database, no sign-in, no storage, no email. Nothing has a quota that could stop the application, and the PO supplies no key.

## Components

| Folder | Responsible for | May import |
| --- | --- | --- |
| `src/book` | What a book is: types, the schema that checks a stored or imported one, the commands that change it, undo, filled pages, and the bloom step; the description of each model (its label, the measures of its spine) and the rules of a title; the marbling of the Marbled model's paper (`marble.ts`), one drawing for its cover, its labels, and the flat room; the quilt of the Patchwork model (`quilt.ts`), one drawing for its cover, its spine, and the flat room | Nothing |
| `src/store` | The open book and the list of books: applies commands, tells the interface, hands changes to storage | `book`, `storage` |
| `src/storage` | Reading and writing books and photos in IndexedDB, with an in-memory twin for tests; asking the browser to keep the data | `book` |
| `src/page` | The flat page: items as elements, moving, resizing, tilting, text editing, ink capture; `drawPage`, which draws the same page on any canvas; and the painting of a book's title labels | `book`, `stickers` |
| `src/stickers` | The sticker catalogue: rendered pictures, names, groups, search words; the tape patterns; the edge and shadow every sticker shares, cut-outs included | `book` |
| `src/scene` | The room, the shelf, the book, the turning sheet, light, camera, quality steps, and the render loop; the closed books (`books/`, one module per model with its geometry and materials). Entered through one module | `book`, three, gsap |
| `src/export` | Picture, PDF, video, and backup file | `book`, `page`, `scene` for the video, `storage` |
| `src/sound` | Loading the sound files after the first act, playing a variant, muting | Nothing |
| `src/ui` | Panels, menus, dialogs, and the tool strip | `store`, `page`, `stickers`, `export`, `sound` |
| `src/app` | The one route, its metadata, its first paint, and the wiring of the parts; the buttons over the shelf's spines that mirror it, the path of a book from the shelf into the hand and back, and the soft picture of the room behind it | All |

**The two halves of a book.** While a page rests it is a *flat page*: real elements, laid exactly over the 3D book: one layout (`src/book/open-book.ts`) places the flat pages, and the camera is derived from the same layout. When it turns it is a *sheet*: a bending mesh whose front and back are textures drawn by `drawPage`. The hand-over goes: draw both pages, upload the textures once, show the sheet with its exact colours, hide the flat page in the same frame, then bring the light in while it bends; and the reverse when it lands. Neighbouring pages are drawn while the browser is idle, so a turn starts without a pause. The two leaves the cover lifts carry their own pages, drawn by `drawPage` before the movement starts (`src/page/leaf-pictures.ts`); a page with nothing on it uses the resting picture again. A leaf on a wire has no fold: it takes no shade at the spine and no cut edge there, on the flat page and the sheet alike (`Layout.fold`).

**A book off the shelf.** The room's worker and the page's thread draw the same closed book: both build it from `src/scene/books` and place it by `books/place.ts`, under the same light. The room draws it on the shelf; when it is taken, the book's scene draws its first frame exactly over it with the room's own camera, and only then does the room hide its book and pause. From there the camera moves and not the book, so the open book and the hand-over to the flat pages stay as they are. Closing runs the same way backwards. Every closed book is built by `books/codex.ts`; a model's module says what each part is cut from and what it carries. On the shelf the books are instanced (`books/shelved.ts`): one body per model and thickness, merged by the pictures it uses, and only the books in view are drawn; the shelf's labels share one atlas, which keeps each picture at a whole fraction of its size. A label is painted as wide as the spine it lies on (`src/app/shelf-layout.ts`). A model that is held shut gives a `Fastening` (`books/model.ts`), driven by the cover's movement. A model whose leaves are on a wire says `channel` and `punch` (`src/book/models.ts`): the layout keeps that channel on each side of the spine, a page stays 1080×1440, and each leaf carries a punched strip that continues its paper (`punchedSheet` in `src/scene/sheet.ts`). Shut, the wire is a narrow oval along the boards; while the front cover swings it opens into the ring that passes through the holes of both boards. Title labels are painted by the page (`src/page/label.ts`), which has the typefaces, and sent to both. While a book is held, the pages its cover will show and lift are painted and sent to the graphics card (`paintAhead` in `src/app/use-turning.ts`), and the open view takes them from the same painter, so the tap on Open waits for none; a tap that comes before they are ready paints them then.

**One drawing for everything.** `drawPage(context, page, size)` is the only code that draws a page on a canvas. The sheet, the thumbnails, the pictures, the PDF, and the video all call it, which is what makes an export equal to the page (NFR-05).

**Text.** A text box is laid out in page units and the page is scaled as a whole, so its line breaks do not depend on the window. When editing ends, the lines are read from the browser and stored with the text; from then on the flat page and `drawPage` both use the stored lines. Typefaces are awaited before a page is drawn.

**Stickers are rendered ahead.** Each one is a source file of cut shapes with heights, folds, and card colours. A script lays the shapes out as sheets of card in Three.js, with the paper material and the key light of the room, and writes a picture with a transparent background: 1,024 px on the longer side for the page and 192 px for the catalogue, as WebP. The application ships only the pictures, so a sticker costs a page no more than a photo does, and every export has it as it is. Source and pictures are both in the repository; a changed source is rendered again by the same script. The same script writes a contact sheet of each group, which is what the Engineer looks at while refining it (`DESIGN.md`, Craft of Every Asset). Flat SVG was set aside: it cannot show the depth, the light, and the fibre that make the stickers belong to the room.

**First paint.** The server sends the folded sheet as inline SVG with the name and "Scroll to unfold." as text. The room's code is loaded when the browser is idle after that, or at the visitor's first sign. The room is built and drawn in a worker on a canvas handed to it (`src/scene/room/client.ts`), so it does not hold up the page; where a browser cannot hand a canvas over, it runs on the page's thread. It takes over from the same picture: its first frame shows pictures of the sheet's layers (`public/room/`), made from that SVG by `npm run sheet`. A visitor who scrolls first sees the sheet answer at once in CSS until the room is ready, even before the page's code has run where the browser has scroll timelines. The page's thread loads no Three.js before the visitor's first act, and paints the shelf's labels one canvas at a time, so that no long task holds up that act. A visitor who arrives at the shelf waits up to 1.5 s for the drawn room before the flat shelf stands in.

**Quality steps.** The scene measures its frame time and steps down: pixel ratio, then depth of field, shadow map size, and the number of small paper pieces. Only frames of a steady movement count, never those of loading, building, or a change of size. A device with clear room to spare is tried one step sharper, and stays below for good where that did not hold, so quality never swings back and forth. It draws only when something moves. The book in hand starts at the room's step: its movements are drawn at that step's pixel ratio and shadow map size, and it steps down further from its own movements; at rest it is drawn at the device's own pixels. The drawing buffers are let go one second after the last frame and made again by the next movement; nothing is drawn less sharp for it. The room behind it is one small picture, blurred beforehand. No step removes a movement, a model, or a feature.

## Data Model

Terms follow [GLOSSARY.md](../GLOSSARY.md). IndexedDB database `foldlore`, with five stores and no unique index besides the keys.

| Store | Key | Holds |
| --- | --- | --- |
| `books` | `id` | Title, model, order of page ids, last page seen, most filled pages ever, created and opened times, time of the last backup and the pages changed since, whether it is the example book, schema version |
| `pages` | `id` | Book id, paper (kind and colour), items in drawing order |
| `photos` | `id` | The re-encoded picture as a Blob, its width and height |
| `cutouts` | `id` | Photo id, the closed cutting line in the photo's own measure, a name, whether "My stickers" lists it |
| `settings` | name | Theme mode, sound, the Foldlore mark, last ink and typeface, whether the example book was placed, when the backup reminder was put away |

Every item has an `id`, a place (`x`, `y`), a size, a tilt, and one of five kinds:

| Kind | Its own fields |
| --- | --- |
| Text box | Text, stored lines, typeface, size, weight, italic, underline, colour, alignment, line spacing |
| Sticker | Name in the catalogue, or the id of a cut-out |
| Tape | Pattern, length, and the seed of its torn ends |
| Photo | Photo id, crop, mount, description |
| Drawing | Strokes: tool, colour, width, points with pressure |

A page is stored by itself, so saving one change writes one page and not the book. The shelf reads only the `books` store; a book's pages are read when it is taken. All five stores are made in version 1 of the database. A photo or a cut-out is deleted when no page uses it and "My stickers" does not list it. A cut-out is kept as a line over its photo and not as a second picture, which saves space and stays sharp at every size. Theme mode is also kept in `localStorage`, because it has to be known before the first paint. So is the fact that there is a book of the visitor's (`foldlore.hasBooks`, never which), so that they arrive at the shelf (FR-03). Where it differs from the database, the database is the truth.

The example book is content: `content/example-book/` holds it in the form of a backup file's manifest with its photos, and it is placed on the shelf by the same code that opens a backup.

## Data Flow

1. **A change.** Gesture or key → command → `book` returns the changed page → the store shows it and records it for undo → storage writes that page at once. While a write is under way further changes gather, and go together as soon as it ends, so there is never a queue. There is no pause before a write, because WebKit drops one asked for while the page is being left. The interface says "Saved" when the write is complete, not before, and "Saving" only once a change has waited long enough to be noticed.
2. **A photo.** File from the device → checked and re-encoded as JPEG, or as PNG when it has transparent parts (`SECURITY.md`, Input Validation) → stored → a photo item refers to it. The file input names JPEG, PNG, and WebP, because that makes an iPhone hand over a converted picture instead of HEIC.
3. **A turn.** Flat page → `drawPage` → sheet → flat page of the next spread.
4. **A picture or a PDF.** Pages → `drawPage` at the export size → PNG, or JPEG inside the PDF.
5. **A video.** The scene runs its own clock at 30 frames per second on a separate 1080×1920 target; every frame is encoded in turn, faster than real time where the device can. A test frame decides first whether this browser can encode H.264. Where it cannot, among them Firefox on Android, the interface says so and offers pictures and PDF.
6. **Sharing.** When a file is ready the dialog shows a Share and a Download button. Sharing starts from that new tap, because browsers refuse it when the first tap is more than a few seconds old.
7. **A backup.** Books, pages, and photos → one `.foldlore` file: a fixed header, the length of the manifest, the manifest as JSON, then the photos at the offsets it names. Opening one checks it, gives every record a new id, and adds the books beside those already there.

**Two tabs.** A book is held by a Web Lock on its id from Open, or from the first change of its name in the hand, until it is closed or put back, and removing one takes the same lock. Where the browser refuses locks along with the site's data, books open without one. The tab that gets the lock reads the book from storage again before it shows it, so a tab never writes over what another one saved. A tab that comes back into view reads the list of books again.

**The view** (opening, shelf, book in hand, open book) is kept in the browser's history without changing the address, so the Back button closes a book and nothing about a book is in the URL.

## API Contracts

There is no server route. The contracts between the parts:

| Interface | Input | Output | Errors |
| --- | --- | --- | --- |
| `storage.savePage(page)`, `saveBook`, `loadBook`, `listBooks`, `removeBook`, `putPhoto`, `getPhoto` | A record or an id | The record, or done; `listBooks` gives the book records and how many were set aside. `keep()` asks the browser not to clear the data, after the first real change | `full`, `refused`, `damaged` |
| `applyCommand(book, command)` | A book and one command | The changed book and the command that undoes it | None: a command that does not fit changes nothing |
| `drawPage(context, page, size)` | A 2D context, a page with its photos loaded, a size in pixels | The page, drawn | `photo-missing`, drawn as an empty mount |
| `createRoom(host, {sheet, progress, night, onLost})`; `room.progress(p)`, `theme(night, within)`, `pointer(x, y)`, `still(still)`, `pause(paused)`, `dispose()`; for the books `shelve(books, away)`, `lean(key)`, `slide(row, offset)`, `grab(key)` (how far the book leans, where the camera is, the quality step), `lift(key)`, `release()`, `picture()` (the room as it stands, for the soft background) | The element to draw in, where the sheet of the first paint stands, how far the opening has gone, and the theme mode | A room that draws itself, on `webgl2` or `webgpu`; `onLost` when graphics are lost | `no-graphics` (`NoGraphics`), which selects the flat room (NFR-09) |
| `createScene(host, onLost)`; `scene.show(view)`, `prepare(pictures)`, `turn(sheet, done)` returning `play()`, `drag(x, y)`, `release(velocity)`, `finish()`; `theme()`; `dispose()`; for the closed book `ready(model, stand)`, `hold(taken)`, `dress(labels)`, `pull(done)`, `putBack(stand, done)`, `still(still)`, `outline()`, `opening(view, done)`, `closing(view, home, done)`, `reframe(frame, camera, stand)` | The element to draw in and what the interface wants | `done` when the sheet lands, turned or fallen back; `onLost` when graphics are lost | `no-graphics` (`NoGraphics`), which selects the flat presentation (NFR-09) |
| `exportPicture`, `exportPdf`, `exportVideo` | Pages, a shape, a progress callback, a signal to cancel | A file | `cannot-encode`, `cancelled`, `failed` |
| `openBackup(file)` | A file | The books it holds | `not-a-backup`, `damaged`, `newer-version` |

## Environments and Deployment

| Environment | Address | Variables |
| --- | --- | --- |
| Staging | https://staging-foldlore.piloo.site | None |
| Production | https://foldlore.piloo.site | None |

As in `STACK.md` (Hosting, Deployment). Books made at staging stay at staging's address: the browser keeps each address's storage apart.

FR-31 adds a web app manifest, the install icons, and a service worker of our own that keeps the application's files, typefaces, stickers, and sounds for use without a connection. A new release takes effect at the next visit, never while a book is open. Chrome and Edge show their own install prompt when Foldlore asks; Safari has none, so there the invitation shows the two steps by hand. On an iPhone or iPad the installed application has storage of its own, so books made in Safari are not in it; the interface says so where it offers installing, and the backup file carries them over.

## Testing Strategy

| Kind | Covers |
| --- | --- |
| Unit (Vitest) | `book`: every command and its undo, filled pages and bloom steps, the schema against damaged and hostile backup files. The PDF writer and the backup container, read back byte by byte |
| Component (Vitest) | Panels, dialogs, and the page's keyboard control, with the in-memory storage |
| End to end (Playwright) | The path of each persona at the three sizes of `STACK.md`: open, take a book, fill it with every kind of item, close, come back, back up, open the backup, export; a second tab on the same book; the application without a connection. The scene is driven through its list of buttons, and its pixels are not compared, because CI has no graphics hardware |
| Storage end to end (Playwright) | A real database: a reload keeps writing, order, title and last page; typing is written as the page is hidden; a second tab; removing; a full and a refusing browser; a record that cannot be read; the direct arrival. All on the laptop; those tagged `@engines` also on the phone and in Firefox and WebKit |
| Page drawing (Playwright, in Chromium, Firefox, and WebKit) | The flat page against `drawPage` at 1080 px, with each typeface: same line breaks, and every ink pixel of the resting page within 1 px both ways (NFR-05). The field being typed in is compared too, and held to what was measured where an engine sets a field differently: Caveat 5 px in Chromium and Firefox, and a tilted field in WebKit 2 px in Playfair Display and Special Elite; the line breaks are the same. The test page `/drawing-lab` exists only when the server runs with `FOLDLORE_LAB=1`. Photo import: orientation kept, location gone |
| Performance (Lighthouse CI) | The one page, with the budgets of `STACK.md` |
| By the PO at staging | Frame rate, the hand-over, how ink and paper feel, video on a real phone |

## Directory Structure

| Path | Holds |
| --- | --- |
| `src/` | The folders of Components, and `proxy.ts`, which sets the Content Security Policy with a new nonce for each response |
| `content/` | The example book |
| `public/` | Icons, the manifest, the link preview picture, the copies of the logo, the service worker, textures, sounds, and `room/` with the pictures of the first paint's layers |
| `tests/` | End-to-end and page drawing tests; unit tests sit beside the code they test |
| `assets/` | The sources of the stickers and the tape patterns, and the Antonio font file with its licence (`assets/fonts/antonio-latin-700.woff2`, from https://fonts.gstatic.com/s/antonio/v22/gNMbW3NwSYq_9WD34ngK5F8vR8T0PVyW9itPaWE.woff2, SIL Open Font License 1.1) |
| `scripts/` | The script that derives the icons from the logo files, the one that takes the pictures of the first paint's layers (`render-sheet.mts`), the one that renders the stickers and their contact sheets, and `start.mjs`, which runs the built application for the end-to-end and performance tests |
| `docs/` | These documents and the research behind them |

Textures are made in code first. Sounds are CC0 recordings, and so are the photos of the example book and any texture code cannot make. Each such file is listed here with its address and its licence when the Engineer adds it.
