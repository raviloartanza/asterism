# Libraries for pages, exports, and ink

Read on 2026-12-23 from primary sources: each project's repository and licence, the npm registry (`https://registry.npmjs.org/<package>`), specifications, and the source of `three` 0.188.0. Sizes are minified and gzipped, measured with `https://deno.bundlejs.com/?q=<package>`. Nothing was run in a browser. A line marked *inference* is a conclusion, not a source's claim.

## Writing MP4 files

- **mediabunny** 1.66.8 (2026-12-15), MPL-2.0, active. Only changes to its own files have to be published ([licence note](https://github.com/Vanilagy/mediabunny#license)). 55.6 kB with only the canvas source and the MP4 output. `CanvasSource.add(timestamp, duration)` encodes a canvas and is awaited, so frames do not pile up ([guide](https://github.com/Vanilagy/mediabunny/blob/main/docs/guide/media-sources.md)). It encodes a test frame, because Firefox can claim H.264 and then fail ([issue 222](https://github.com/Vanilagy/mediabunny/issues/222)).
- **mp4-muxer** 5.2.2 is deprecated in favour of mediabunny ([repository](https://github.com/Vanilagy/mp4-muxer)). **mp4box** 2.6.0 (BSD-3-Clause, 47.7 kB) was not evaluated further.

## Writing PDF files

- **pdf-lib** has had no release since 2021 ([repository](https://github.com/Hopding/pdf-lib)); its fork **@cantoo/pdf-lib** is 255 kB. **jsPDF** 4.2.1 is 234 kB and had ten advisories in 2026, three of them critical ([advisories](https://github.com/parallax/jsPDF/security/advisories)).
- A PDF holds JPEG bytes as they are ([PDF 32000-1](https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/PDF32000_2008.pdf), `DCTDecode`). *Inference:* a file with one picture per page takes about 100 lines to write.

## Ink

- **perfect-freehand** 1.2.3 (2026-02-01), MIT, 2 kB, no dependencies ([repository](https://github.com/steveruizok/perfect-freehand)). It turns points into one outline whose width follows pressure, or speed when there is no pressure.
- Hardware without pressure reports 0.5 ([Pointer Events](https://w3c.github.io/pointerevents/)), so the kind of pointer decides which of the two is used. `getCoalescedEvents` reached Safari in 18.2 ([data](https://github.com/mdn/browser-compat-data/blob/main/api/PointerEvent.json)).
- A line of constant width, such as a marker's, needs only the canvas.

## Backup file

- **fflate** 0.8.4 (MIT, 7.7 kB for zip and unzip) and **client-zip** 2.6.0 (MIT, writes only) make ZIP files; **JSZip** holds the whole result in memory ([limits](https://github.com/Stuk/jszip/blob/main/documentation/limitations.md)).
- *Inference:* photos are compressed already, so a file of our own (a header, a JSON manifest with offsets, then the photos as they are) needs no package, and `Blob.slice()` reads one photo at a time.

## Page editor

- **Konva** 10.14.0 (61 kB) has no text editing on its canvas and lays a `textarea` over it ([docs](https://konvajs.org/docs/sandbox/Editable_Text.html)). **Fabric.js** 7.4.0 (94.6 kB) has an open defect where Android shows no keyboard ([issue 6588](https://github.com/fabricjs/fabric.js/issues/6588)).
- The HTML specification advises against text editing in a canvas ([HTML](https://html.spec.whatwg.org/multipage/canvas.html#no-text-editing-in-canvas-please)).

## From the page's elements to a canvas

| Way | Chrome | Firefox | Safari |
| --- | --- | --- | --- |
| SVG `foreignObject`, and the libraries built on it | Works | Works | Fragile: [23113](https://bugs.webkit.org/show_bug.cgi?id=23113), [73153](https://bugs.webkit.org/show_bug.cgi?id=73153), blank first draws ([html-to-image](https://github.com/bubkoo/html-to-image)) |
| Line breaks read with `Range`, each line drawn with `fillText` | Works | Works | Works |
| HTML in canvas (`drawElementImage`) | From 157 ([Chrome](https://developer.chrome.com/blog/html-in-canvas)) | No | In progress ([316240](https://bugs.webkit.org/show_bug.cgi?id=316240)) |

- The second way reuses the browser's own line breaks. Its rectangles include every transform above them, so the text is measured without rotation ([CSSOM View](https://drafts.csswg.org/cssom-view/#dom-range-getclientrects)). A typeface that is not loaded yet is silently replaced, so `document.fonts.load()` is awaited first ([HTML](https://html.spec.whatwg.org/multipage/canvas.html#dom-context-2d-font)). Canvas `letterSpacing` needs Safari 18.4 ([data](https://github.com/mdn/browser-compat-data/blob/main/api/CanvasRenderingContext2D.json)).
- *Inference:* storing the line breaks with the text makes a page look the same on every device. Test it on real devices.

## Three.js 0.188.0

Paths are in https://github.com/mrdoob/three.js/blob/r188/.

- A canvas texture has no colour space until it is set to `SRGBColorSpace` (`manual/pages/color-management.html`). Its size cannot change after first use (`src/textures/Texture.js`). Each `needsUpdate` uploads the whole canvas and makes its mipmaps again (`src/renderers/common/Textures.js`): once before a turn, never per frame. A failed upload can pass without an error (`src/renderers/webgpu/utils/WebGPUTextureUtils.js`).
- Shadows follow `positionNode` by themselves (`src/renderers/common/Renderer.js`); normals do not and have to be computed into `normalNode`, wrapped in `negateOnBackSide()` for a sheet with two sides (`src/nodes/accessors/Normal.js`).
- Culling uses the shape before bending, so a bending sheet sets `frustumCulled = false` (`examples/webgpu_compute_cloth.html`).
- Since r188 ambient and hemisphere lights add a highlight, which brightens rough surfaces at flat angles; r183 changed the shadow bias ([migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)). Pin the exact version.
