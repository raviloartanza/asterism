# Design — AppFour

<!-- DESIGN owns the brand identity and the design system. It starts from the visual direction the PO picked among those the Tech Lead described in words, and what the PO approves in the application at staging is recorded here, so it always describes the application as it is. Machine-readable tokens may go in YAML frontmatter at the very top of this file, in the DESIGN.md format (https://github.com/google-labs-code/design.md). -->

## Brand Identity

### Name

<!-- The final name, in the form the workspace's STACK.md (Project conventions, Name and code) gives, the word or two words it comes from, how to pronounce it, and why it was chosen. -->

### Personality

<!-- Three to five brand traits, each with one sentence on what it means for this application. -->

### Logo

<!-- The PO supplies the logo in the workspace's logos/ folder, and it is used as supplied. Write the two file names: <app>_black.svg for light backgrounds and <app>_white.svg for dark backgrounds, where <app> is the project's folder name. Then the icon background: the colour of this file that sits behind the logo in the icons (STACK.md, Project conventions), and which of the two files goes on it. -->

## Theme and Art Direction

### Theme

<!-- The themes this application carries, by their common names, such as Terminal or glassmorphism, each with what it means here in one or two sentences: its colour character, its type, its shapes and textures, the tempo of its motion, and the voice of its copy. One theme, or a combination: then say which one leads and where each one applies. -->

### Art Direction

<!-- What makes this application its own, even beside another that carries the same theme: the PO's intent in a few sentences, drawn from the Personality above. How it carries its themes: which of their elements it pushes, which it softens or leaves out, its mood, the references it looks to, and what it is not. Concrete values stay in their own sections below (Color, Typography, Motion, Effects, Voice and Tone). -->

## Design Principles

<!-- Three to five principles that guide every visual decision, derived from the brand personality. -->

## Color

<!-- Interface color tokens: name, value as `oklch()` (the workspace's STACK.md, Colour), and use. Include light and dark modes where they exist. Black and white are the workspace's two, the colours of the logo files (the workspace's README.md (Logo)); every other color is this application's own. -->

## Typography

<!-- Typefaces, size scale, weights, and line heights for each text role. The application's name is set in Antonio, only in the workspace black or white (the workspace's README.md (Logo)): give its weight and letter case here. Every other text role uses this application's own typefaces. -->

## Layout and Spacing

<!-- Spacing scale, grid, radii, and shadows. Then the layout, laptop first: how each region is laid out on the laptop, and how it adapts on the tablet and the phone, at the widths the workspace's STACK.md gives (Quality bar). Name any feature the PO chose to leave out on one of them. -->

## Interface Components

<!-- Reusable components with their variants and states (default, hover, focus, disabled, error, empty, loading). -->

## Motion

<!-- Durations, easing curves, and when animation is used. Respect the reduced-motion preference. -->

## Effects

<!-- Every effect this application uses, one row each: its common name, what the visitor sees and what triggers it, where it is used, its settings (colours, timing, intensity), and what it becomes on a tablet and a phone: the same, a touch counterpart, or a lighter form (the workspace's STACK.md, Quality bar). Several effects on one element or one moment are one row, their names joined by `+`, with their order and timing under Settings. The tools that build them are named in docs/ARCHITECTURE.md, chosen from the workspace's TOOLKIT.md. -->

| Effect | What the visitor sees | Where it is used | Settings | Tablet and phone |
| --- | --- | --- | --- | --- |
|  |  |  |  |

## Accessibility

<!-- The conformance level aimed for, minimum contrast, keyboard navigation, and labels for screen readers. -->

## Voice and Tone

<!-- The tone and style of interface text, with examples of right and wrong. -->
