# Asterism

This repository is one project of the Piloo workspace. The workflow, commits and branches, checks, and file ownership are defined in the workspace `CLAUDE.md` two folders up and apply here unchanged. This file holds only what is specific to this codebase.

The project documents: [README.md](README.md), [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [DESIGN.md](DESIGN.md), [docs/SECURITY.md](docs/SECURITY.md), [GLOSSARY.md](GLOSSARY.md).

## Commands

The workspace standard (`STACK.md`, Project conventions). The Tech Lead changes a row only when this project differs.

| Purpose | Command |
| --- | --- |
| Install | `npm ci` |
| Run locally | `npm run dev` |
| Test | `npm test` |
| End-to-end test | `npm run test:e2e` |
| Performance test | `npm run test:perf` |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Build | `npm run build` |
| Regenerate the icons | `npm run icons` |
| Redraw the star chart | `node scripts/draw-chart.mts` |
| Render the pictures of the closed book | `npm run cover` |
| Paint the day's clouds and their still picture | `npm run clouds` |
| Cut the icons | `npm run cut-icons` |
| Cut the plates | `npm run cut-plates` |
| Set the typefaces' names in a picture | `npm run type-names` |
| Draw the scraps of the ready styles | `npm run scraps` |

`npm run test:e2e` and `npm run test:perf` run the built application, so run `npm run build` first. `test:e2e` needs Playwright's browsers (`npx playwright install chromium firefox webkit`); Firefox and WebKit run the tests under `tests/drawing/` and those tagged `@engines` in `tests/e2e/storage.spec.ts`, `tests/e2e/photos.spec.ts`, and `tests/e2e/sky.spec.ts`; the phone size runs only the tagged tests of `storage.spec.ts` and `photos.spec.ts`, and the tablet size only the tagged tests of `photos.spec.ts`. `tests/e2e/walk.spec.ts` runs in Chromium with `test:e2e`, and in CI also in Firefox and WebKit, each in a job of its own, by `playwright.walk.config.ts`. After replacing a logo file in `public/logo/`, run `npm run icons` and commit what it writes. After changing the colour token `midnight`, `white`, or `day-blue`, run `npm run icons` and commit what it writes. After changing the chart's generator, the stars it draws (`src/sky/trails.ts`, `src/sky/still.ts`), or one of the colour tokens `brass`, `ivory`, `black`, `rose`, `verdigris`, `ochre`, `dusk`, redraw the chart and commit what it writes: `src/sky/chart-data.ts`, `chart-box.ts`, `wordmark.ts`, and `public/sky/endpaper.svg` (the chart on the endpapers). After changing the painter (`scripts/clouds/`), the whirl (`src/sky/whirl.ts`, `heaps.ts`, `day.ts`, `day-shaders.ts`), a day colour in `src/sky/sky.css`, or one of the colour tokens `sunlight`, `day-pale`, `day-blue`, `day-deep`, `cloud`, `cloud-mid`, `cloud-shade`, `cloud-deep`, run `npm run build`, then `npm run clouds`, and commit `public/sky/*.avif`. After any change to how the closed book is drawn, or to `scripts/seep.mts`, run `npm run build`, then `npm run cover`, and commit what it writes in `public/cover/`. After changing a drawing in `src/ui/icons/drawings.mts`, run `npm run cut-icons`; after changing a colour token, `--shadow-2`, or a shape in `scripts/cut-plates.mts`, run `npm run cut-plates`; commit what they write. After changing the typefaces (`src/book/typefaces.ts` or their files), run `npm run build`, then `npm run type-names`, and commit `public/type-names.webp`. After changing a ready style, a typeface a style is set in, how foil or a line is painted (`src/page/foil.ts`, `write-lines.ts`), or a scrap (`src/app/drawing-lab/scraps`), run `npm run build`, then `npm run scraps`, and commit `public/ready-styles.webp`.

## Code conventions

- **Terms.** Names in code follow `GLOSSARY.md`: `Constellation`, `Cover`, `Book`, `Page`, `Item`, `Mount`, `Sheet`, never their synonyms.
- **Module boundaries.** The folders and what may import what are in `docs/ARCHITECTURE.md` (Components). `src/book` is plain TypeScript with no React, no DOM, and no Three.js, so its rules are tested without a browser. The scene never imports React, and React never imports a file inside `src/scene` except its entry module. The sky and the cover never import the scene, and nothing of Three.js is in the first load.
- **One way to change the book.** Every change is a command applied by the book store, which records it for undo and hands it to storage. No component changes the book by itself.
- **Units.** Positions and sizes on a page are in page units (`GLOSSARY.md`, Unit) everywhere in the model. Conversion to pixels happens in one function.
- **Colour and motion values** come from the tokens that carry out `DESIGN.md`. The scene reads the same tokens as the CSS; no colour or duration is typed into a component.
- **Errors.** A failure the visitor can act on (storage full, a photo that cannot be read, an export that stops) becomes a typed result that the interface turns into a sentence. It is never swallowed and never only logged. Logs never hold what a visitor wrote.
- **Assets.** An asset is finished only when it meets `DESIGN.md` (Craft of Every Asset). Its return names the renderings that were looked at and what each round changed. A group of assets is a part of its own, never a leftover of another part.
- **Frame loop.** Nothing is allocated inside it, and it stops when nothing moves.

## Agent skills

### Domain docs

Single-context: one `GLOSSARY.md` at the repository root. See `docs/agents/domain.md`.
