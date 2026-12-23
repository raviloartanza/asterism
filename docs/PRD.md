# PRD — Foldlore

<!-- The PRD owns the "what" and the "why". Technology choices live in ARCHITECTURE.md; look and brand live in DESIGN.md. -->

## Background

People who keep a diary or a scrapbook enjoy the object as much as the content: choosing the book, turning the paper, peeling a sticker and pressing it down. Digital tools give them a flat canvas and a row of templates instead. The result can be shared, but making it feels like office work, and the diary itself usually sits behind an account on someone else's server.

Foldlore gives that pleasure back. A visitor walks into a room made of folded paper, takes a book from a shelf, opens it, and fills it with writing, stickers, photos, and drawings. The book stays on the visitor's own device, and any page of it can leave as a picture, a document, or a short video for social media.

## Goals

1. A first-time visitor gets from the opening to a first mark on a page within 60 seconds, without instructions.
2. A book is still there, unchanged, when the visitor comes back, and can be carried to another device in one file.
3. Any page, and the whole book, can leave as a file that social media applications accept.
4. The visit feels like handling a real book in a place of its own: nobody mistakes it for a template editor.
5. Every feature works on a laptop, a tablet, and a phone.

## Non-Goals

- Accounts, sign-in, and storage on a server. Books live in the visitor's browser (FR-23).
- Links that open a book for someone else, a public gallery, comments, and working on one book together.
- Loose sheets as a second kind of canvas. One page can be exported by itself (FR-25).
- Selling anything: no payments, no paid stickers, no advertisements.
- Generated content: Foldlore writes and draws nothing on the visitor's behalf.
- Printing and binding services.

## User Personas

### The Diarist

Writes for themselves, a few times a week, mostly in the evening. Wants a private place that feels like a notebook of their own, in handwriting they like. Held back by applications that ask for an account before the first sentence, and by not knowing who can read the entries.

### The Decorator

Loves scrapbooks, washi tape, and stickers, and collects ready-made ones. Wants to compose a page by hand: layer, tilt, tear, and overlap. Held back by paper supplies that cost money and by digital tools that snap everything to a grid.

### The Sharer

Posts to Instagram, TikTok, or WhatsApp. Wants a page that looks handmade and a clip of it being turned, in the right size without cropping. Held back by having to film a real book or rebuild the look in a video editor.

## Functional Requirements

<!-- One row per requirement. Numbers are never reused; documents and commits refer to these numbers. -->

| ID | Requirement | Persona | Priority |
| --- | --- | --- | --- |
| FR-01 | A visible link leads to the contact section of the main application, to report a problem (the workspace's STACK.md, Public use). | All | Must |
| FR-02 | The opening starts on a folded sheet of paper. Scrolling unfolds the room step by step until the visitor stands before the shelf; scrolling back folds it again. | All | Must |
| FR-03 | A control skips the opening at any moment. A visitor who already has a book arrives at the shelf directly and can replay the opening from there. | All | Must |
| FR-04 | The shelf offers eight blank book models that differ in cover material, colour, binding, and the paper they start with. All share one page format, 3:4 upright. | All | Must |
| FR-05 | The visitor's own books stand on the same shelf in a row of their own, each with its title readable. | All | Must |
| FR-06 | Paper flowers grow around each of the visitor's books, in steps that follow how many of its pages hold something. An empty book has none. | Diarist, Decorator | Must |
| FR-07 | Choosing a book pulls it off the shelf toward the visitor. A second click opens it; a way back returns it to the shelf. | All | Must |
| FR-08 | Taking a blank model asks for a title, which appears on the cover. The title can be changed later. | All | Must |
| FR-09 | One of the visitor's books can be removed, after a confirmation that names it. | All | Must |
| FR-10 | An open book is ready to fill at once. The laptop shows two facing pages; the phone shows one page at a time. | All | Must |
| FR-11 | **Write.** A tap on the page starts a text box in place, typed with the device's own keyboard. A text box can be moved, resized, and tilted. | Diarist | Must |
| FR-12 | **Font menu.** Beside the text being edited: typeface, size, weight, italic, colour, alignment, and line spacing. The typefaces are those in `DESIGN.md` (Typography), and only the weights a typeface has are offered. | Diarist, Decorator | Must |
| FR-13 | **Sticker catalogue.** A menu of ready-made stickers in named groups, with search. A sticker is peeled off its sheet and pressed onto the page by drag or by tap, then moved, resized, and tilted. | Decorator | Must |
| FR-14 | **Photos.** Pictures from the device are placed on the page, cropped, and given a mount: none, white border, taped, or torn edge. | All | Must |
| FR-15 | **Draw.** Freehand drawing with a pen, a marker, and an eraser, by mouse, finger, or stylus, in a choice of colours and widths. | Decorator, Diarist | Must |
| FR-16 | **Paper.** Each page's paper can be changed: plain, lined, squared, dotted, or one of the patterned papers, in several colours. | Decorator | Must |
| FR-17 | **Pages.** A new book has 12 pages. Pages can be added, removed, and put in another order, up to 60, from an overview that also jumps to a page. | All | Must |
| FR-18 | Pages turn by a button, by dragging a page corner, by the arrow keys, or by a swipe, and the paper bends as it turns. | All | Must |
| FR-19 | Every item on a page can be brought forward, sent back, duplicated, and removed. | Decorator | Must |
| FR-20 | Undo and redo cover every change to a book since it was opened. | All | Must |
| FR-21 | Closing a book returns it to its place on the shelf, and its flowers grow if it gained filled pages. | All | Must |
| FR-22 | Changes are saved by themselves within a second. The interface shows whether the last change is saved. | All | Must |
| FR-23 | Books are kept in the visitor's browser only. No text, photo, or drawing is sent to a server. | Diarist | Must |
| FR-24 | **Backup.** One book, or all of them, can be saved as one file and opened again on any device. Opening a file never overwrites a book. The interface says plainly that books live in this browser, and reminds the visitor to back up when a book has changed much since its last backup. | All | Must |
| FR-25 | **Share as a picture.** One page or two facing pages as PNG, in three shapes: the page itself (3:4, 1080×1440), a story (9:16, 1080×1920), and a square post (1:1, 1080×1080). | Sharer | Must |
| FR-26 | **Share as a document.** The whole book, cover included, as PDF. | All | Must |
| FR-27 | **Share as a video.** A clip of the book opening and its pages turning, upright 9:16, up to 30 seconds, for a range of pages the visitor picks. A browser that cannot make video says so and offers the picture and the document. | Sharer | Must |
| FR-28 | A finished file goes to the device's share menu where the browser has one, and can always be downloaded. | Sharer | Must |
| FR-29 | Theme mode: light shows the room by day, dark by night with its lamps on, and system follows the device. The default is light. The choice is remembered. The pages of a book look the same in every mode. | All | Must |
| FR-30 | When storage is full or refused, the visitor is told at once, in plain words, and can still save the open book as a backup file. | All | Must |
| FR-31 | Foldlore can be installed as an application on the device and opens without a connection after the first visit. Where the installed application cannot see the books made in the browser, the interface says so and points to the backup. | Diarist | Should |

## Non-Functional Requirements

Performance, devices, and the frame rate of the 3D scene follow the Quality bar of the workspace's `STACK.md`; the rows below add to it.

| ID | Requirement | Measure |
| --- | --- | --- |
| NFR-01 | Interface language | English |
| NFR-02 | Earnings | None of any kind |
| NFR-03 | Drawing feels immediate | A stroke follows the pointer within 50 ms on a laptop and on a phone |
| NFR-04 | A page is sharp while it is being filled | Text is drawn by the browser itself at the device's full pixel density |
| NFR-05 | What is exported is what was on the page | The exported picture and the page on the screen match in a visual test: same line breaks, same positions within 1 px at 1080 px wide |
| NFR-06 | Large books stay usable | A book of 60 pages and 100 photos opens within 2 s and turns a page without a pause over 100 ms on a laptop |
| NFR-07 | Export time | A PDF of 24 pages within 15 s, a 15-second video within 30 s, on a laptop; progress is shown and the export can be cancelled |
| NFR-08 | Accessibility | WCAG 2.2 level AA for the interface; every feature except freehand drawing works by keyboard |
| NFR-09 | Works without WebGPU | The same scene on WebGL 2; without either, the shelf and the book appear as flat pages with every feature present |

## Success Metrics

Foldlore sends nothing about what visitors do inside a book (FR-23), so its numbers come from Cloudflare Web Analytics alone.

- 500 visits in the first three months after `v1.0.0`.
- One visit in five is a return visit from a bookmark or an installed icon, read as direct traffic.
- Every page keeps the "good" rating of Core Web Vitals in the field data.

## Release Scope

`v1.0.0` holds FR-01 to FR-31. Deferred, without a number until the PO asks: storage in the cloud with an account, links that open a book, loose sheets, and sound.
