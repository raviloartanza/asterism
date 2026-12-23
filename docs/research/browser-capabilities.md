# What browsers can do for Foldlore

Read on 2026-12-23, when the current Safari was 27.3, from primary sources: specifications, vendor documentation, release notes, and browser source code. Nothing here was tested on a device. A line marked *inference* is a conclusion, not a source's claim.

## Storage

- IndexedDB stores Blobs by its specification ([W3C](https://www.w3.org/TR/IndexedDB-3/)). In Safari's Private Browsing storing one returns an error ([WebKit 286561](https://bugs.webkit.org/show_bug.cgi?id=286561), [156347](https://bugs.webkit.org/show_bug.cgi?id=156347)).
- Safari 27.3 fixed a failed `put()` on a unique index that deleted the old record ([release notes](https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes.md)). *Inference:* keep unique indexes out of the schema.
- Safari deletes script-writable storage, IndexedDB included, after 7 days of Safari use without interaction with the site ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)). A click, a tap, or a key counts as interaction and scrolling does not; Home Screen applications are exempt ([policy](https://webkit.org/tracking-prevention/)). No source confirms the same for applications added to the Mac's Dock. No source states the rule for 27.3 by name, and none announces its removal.
- A Home Screen application's storage is separate from Safari's. *Inference:* books made in Safari do not follow the visitor into the installed application, so the backup file has to carry them.
- `navigator.storage.persist()` does not lift the 7-day rule in an ordinary Safari tab, by our reading of [WebKit's source](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/NetworkProcess/storage/NetworkStorageManager.cpp). Firefox asks the visitor; Chrome, Edge, and Safari decide silently ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
- Quota per site: Chrome and Edge 60% of the disk; Firefox the smaller of 10% of the disk and 10 GiB, more when persistent; Safari about 60% (same MDN page).

## Video

| Browser | WebCodecs `VideoEncoder` | `MediaRecorder` to MP4 |
| --- | --- | --- |
| Chrome, Edge | 94+ | Chrome 126+ ([notes](https://developer.chrome.com/release-notes/126)); ask for `avc1` by name |
| Safari, macOS and iOS | 16.4+ | Yes, H.264 and AAC ([WebKit](https://webkit.org/blog/11353/mediarecorder-api/)) |
| Firefox desktop | 130+; its H.264 has open defects | No ([bug 1631143](https://bugzilla.mozilla.org/show_bug.cgi?id=1631143)) |
| Firefox Android | No ([bug 1934008](https://bugzilla.mozilla.org/show_bug.cgi?id=1934008)) | No |

- Encoder support per browser: [caniuse](https://caniuse.com/mdn-api_videoencoder).
- Safari 27.2 fixed H.264 encoding in the Main and High profiles that stalled without output ([notes](https://developer.apple.com/documentation/safari-release-notes/safari-27_2-release-notes.md)). *Inference:* an encoder that gives nothing within a few seconds has to be treated as failed.
- In Firefox `isConfigSupported()` can answer yes and the encoding then fails ([bug 1918769](https://bugzilla.mozilla.org/show_bug.cgi?id=1918769)); invalid MP4 headers were fixed in 162 ([bug 2082867](https://bugzilla.mozilla.org/show_bug.cgi?id=2082867)) and others are open ([bug 2031056](https://bugzilla.mozilla.org/show_bug.cgi?id=2031056)).
- MDN suggests H.264 `avc1.4d0034` in MP4 for the widest playback ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection)). WebCodecs writes no file by itself: a muxer is needed.
- Only WebCodecs can encode faster than real time ([explainer](https://github.com/w3c/webcodecs/blob/main/explainer.md)).
- Not checked: what Instagram, TikTok, and WhatsApp accept, in their own documentation.

## Sharing files

- `navigator.share()` takes files in Chrome on Windows and ChromeOS from 89 and on the other desktops from 128, in Chrome on Android, in Edge, and in Safari from 14; Firefox takes none on any platform ([browser compatibility data](https://github.com/mdn/browser-compat-data/blob/main/api/Navigator.json)). PNG, JPEG, PDF, and MP4 are on the list of usually shareable types; `canShare({ files })` confirms it ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)).
- It needs a recent tap, "at most a few seconds" old ([HTML](https://html.spec.whatwg.org/multipage/interaction.html)), and is refused otherwise ([Web Share](https://www.w3.org/TR/web-share/)). *Inference:* a long export ends with its own Share button.

## Photos

- `<img>` and `createImageBitmap()` both apply the EXIF orientation by default ([CSS Images](https://www.w3.org/TR/css-images-3/), [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap)).
- A picture written from a canvas is built from its pixels ([HTML](https://html.spec.whatwg.org/multipage/canvas.html)), so EXIF and location should be gone, though no source promises it: test it.
- Only Safari decodes HEIC, from 17 ([caniuse](https://caniuse.com/heif)). Since Safari 27.0 an iPhone no longer turns HEIC into JPEG for every file input ([notes](https://developer.apple.com/documentation/safari-release-notes/safari-27-release-notes.md)). By [WebKit's source](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm), naming the types (`accept="image/jpeg,image/png,image/webp"`) asks for the converted picture, and `image/*` may hand over the original.

## Canvas

- iOS allows 8192×8192 pixels in total since Safari 18 by [WebKit's source](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/CanvasBase.cpp); MDN still says 4096×4096. Stay at or below 4096×4096.
- `OffscreenCanvas` with a 2D context works in workers in Chrome 69, Firefox 105, and Safari 16.4 ([data](https://github.com/mdn/browser-compat-data/blob/main/api/OffscreenCanvas.json)). Safari's `convertToBlob` writes no WebP.
