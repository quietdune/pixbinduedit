# PixBindu Edit 3.3.1

PixBindu Edit is a free, local-first collection of browser tools. It uses original project HTML, CSS and JavaScript with browser-native APIs; there are no runtime package dependencies, remote fonts, CDNs, analytics scripts, paid APIs or external editor embeds.

## Included tools

| Tool | Purpose |
| --- | --- |
| **Chhavi — Photo Studio & Exam Resizer** | Crop and rotate a photo, adjust brightness/contrast/colour/warmth, apply quick looks, add text and shape layers, undo/redo, hold to compare, resize, and export JPEG, WebP or PNG with a real file-size range. |
| **Lekh — Hindi Text Tools** | Convert Kruti Dev 010 text to Unicode (verified with a mapping test corpus) and repair common copied Devanagari issues. |
| **Khata — Udhaar Ledger** | Track customers, credit, payments and balances; edit entries, export JSON/CSV backups, import a CSV with a preview, and see browser-storage usage. |
| **Chalchitra — Sprite Animator** | Draw pixel art, manage frames, import an image as a frame, give each frame its own time, preview animation and export GIF, PNG sprite sheets or a project file. |
| **Akshar — Hindi Typing Test** | Practise Devanagari typing with eight timed passages, an accuracy rule, speed/accuracy metrics, a downloadable result report and an Inscript reference chart. |

## Run locally

Open `index.html` in a modern browser. Core tools do not need a server or build step. Service-worker installation and offline caching require `http://localhost` or a secure origin.

## Deploy

Publish the repository root as a static website. No dependency installation or build command is required. The `_headers` file contains Cloudflare Pages-compatible security headers; other static hosts can apply equivalent response headers in their own configuration.

## Project structure

```text
index.html, about.html       home page and project/privacy information
assets/base.css              shared responsive design system
assets/app.js                storage, downloads, theme, privacy controls and install prompt
assets/brand-mark.png        local high-resolution brand mark
icons/                       PWA icons and favicon
manifest.webmanifest        install metadata and tool shortcuts
sw.js                        same-origin offline app shell
_headers                     content security and browser security headers
robots.txt, sitemap.xml      crawler metadata
tools/photo/                 photo editing and exam resizer
tools/lekh/                  Krutidev converter and Unicode repair
tools/udhaar/                private customer ledger and backup validation
tools/sprite/                pixel drawing, GIF encoder and project validation
tools/typing/                typing passages, timer, score and Inscript chart
test/                         dependency-free unit tests
scripts/                      source integrity checks
```

## Test and check

Node.js 18 or newer is needed only for the optional source checks:

```sh
npm test
npm run check
npm run stamp     # before a release: writes the build id into every page
```

## Build stamp and update watcher

A browser can keep showing an old version after a deployment: the service
worker serves cached files first, and the HTML URLs carry no version. Three
things fix that:

- `npm run stamp` (`scripts/stamp-build.mjs`) writes `assets/version.json`
  (version, commit, build id, time), adds `<meta name="pbd-build">` to every
  page, puts `?v=<version>-<commit>` on every local `.js`/`.css` URL (a new
  cache key on each release) and sets the service worker cache name to the
  same build id.
- `assets/build-watch.js` runs on every page: it reads `version.json` with
  `cache: 'no-store'`, compares it with the page's build id, and when a newer
  build is live shows a **Refresh now** notice that clears Cache Storage,
  unregisters the old worker and reloads. It also sends
  `<id>.pixbinduedit.pages.dev` (a frozen deployment address) to the canonical
  domain.
- `_headers` makes HTML and `version.json` revalidate (`no-cache` /
  `no-store`) so a deploy is visible on the next page load.

The footer build stamp is painted from `version.json` once it loads, so it
always names the build the edge is serving.

No `npm install` is required. Tests cover Krutidev conversion (including a verified mapping corpus), sprite project validation, per-frame GIF delays, typing metrics, ledger backup and CSV import validation, and CSV formula-injection handling. The integrity checker validates JavaScript syntax, HTML IDs, local references, PWA assets and the absence of remote runtime asset references.

## What changed in 3.3.0

The whole interface moved to the **Veridell Indo design system**: one indigo
palette with light/dark tokens, four accent families (Ocean, Violet, Amber,
Forest), a glass masthead with the two-line brand and a primary nav, a big
display title with the kicker and intro, a rounded search box with a Search
button and suggestion chips, a section heading, subject-style tool cards with a
pastel corner tile, and a three-column site footer.

- `assets/base.css` rewritten as a token system (`--accent`, `--accent-deep`,
  `--accent-2`, `--ink`, `--muted`, `--line`, radii 16/12/14, soft shadows).
- `index.html` restructured; `about.html` and the five tool pages use the same
  masthead brand, skip link and footer rhythm.
- Theme panel: accent families set `html[data-accent]`; light/dark still set
  `html[data-theme]` (auto follows the system).
- Contrast fixes: `--faint` and the light `--accent-2` darkened to pass WCAG AA,
  focus ring from the accent token, search box focus border from the token.
- Small-screen fixes: nav stays visible, status pill hidden, stacked section
  headings, full-width search field, two-column typing stats, sprite reorder
  buttons on their own row.

## What changed in 3.2.0

- **Chhavi**: quick aspect ratios, undo/redo for every edit step, hold-to-compare original view, a reset button beside each adjustment, export as JPEG/WebP/PNG, and a layer document model (text, box and circle layers with visibility, opacity, reordering, duplication and drag placement).
- **Lekh**: a verified Kruti Dev 010 test corpus and a sample button that walks through several examples.
- **Khata**: CSV import with a preview dialog before saving, and a local-storage usage line that warns near the quota.
- **Chalchitra**: import a PNG/JPG/WebP image as a frame (fitted and matched to the palette), per-frame timing in milliseconds, and frame-time labels on the timeline.
- **Akshar**: four more original passages (eight in total), an accuracy rule that can stop at the first mistake, and a downloadable result report.

## Privacy and local data

- Photos are decoded and edited with browser-native image and canvas APIs; they are not uploaded by the application.
- Khata data, sprite projects, typing best score and appearance preferences are stored in this browser's `localStorage`.
- Lekh and photo edits are session-only unless a user downloads the result.
- The service worker caches same-origin application files for offline use.
- The site still has to be delivered by a hosting provider. Normal page requests go to that host; this is distinct from uploading a user's photo, text or ledger to a third-party processing API.
- Use the About page's clear-data control to remove PixBindu-owned `pbd.*` local-storage keys. Export important data first.

Browser storage is device- and browser-profile-specific, not a cloud backup. Clearing browser site data can remove saved records.

## Scope and limitations

Chhavi is a fast local photo utility, not a full layer-based desktop editor. It does not currently provide PSD/RAW support, precision masks, advanced retouching, background removal, object removal or generative fill. Such AI/cloud features are intentionally excluded to honour the no-external-service requirement. A future fully local AI workflow would require optional on-device models, substantial downloads, compatibility checks and device-memory safeguards.

Exam presets are convenience starting points, not official guarantees. Verify the latest exam notice before submitting a file. Kruti Dev conversion targets the 010 chart; adjacent font versions may differ. Ledger data has no account recovery or cross-device sync.

## Licence

MIT — see `LICENSE`. Preserve the copyright and licence notice when redistributing the project.
