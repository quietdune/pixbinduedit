# PixBindu Edit

PixBindu Edit is a free collection of five practical browser tools. It is built with plain HTML, CSS and JavaScript: no framework, no runtime package dependencies, no paid API, no account, no subscription and no premium tier.

The tools process files and text on the user's device. Saved records stay in browser storage until the user exports or clears them. The site can be installed as a small application and its pages are cached for offline use after the first successful visit.

| Tool | What it does |
| --- | --- |
| **Chhavi** — Exam Photo Resizer | Crop, resize and compress a photo or signature to a selected pixel size and file-size range. |
| **Lekh** — Hindi Text Tools | Convert Krutidev 010 text to Unicode and repair common copied-text issues. |
| **Khata** — Personal Ledger | Track customers, credit, payments and balances; export or restore records. |
| **Chalchitra** — Sprite Animator | Draw pixel art, animate frames and export GIF or PNG files. |
| **Akshar** — Hindi Typing Practice | Practise Devanagari typing with live speed, accuracy and a keyboard reference. |

## Run locally

Open `index.html` in a modern browser. The core tools do not need a server or build step. Offline installation and service-worker caching are enabled when the project is served from `http://localhost` or a secure website.

## Deploy

Publish the repository root as a static website. There is no build command and no dependency installation required for the website itself. Keep the folder structure unchanged so the relative links and offline worker continue to work.

## Project structure

```text
index.html                  home page, tool search and tool cards
about.html                  feature, privacy and licence information
manifest.webmanifest        installable-app metadata
sw.js                       offline cache and navigation fallback
icons/                      original app icons
assets/base.css              shared design system and responsive themes
assets/app.js                storage, downloads, theme, install and shared helpers
tools/photo/                 exam image crop and compression
tools/lekh/                 Hindi conversion and text repair
tools/udhaar/                customer ledger, import validation and exports
tools/sprite/                pixel drawing, animation, GIF and project validation
tools/typing/                typing passages, timer, scoring and keyboard chart
test/                        dependency-free unit tests
scripts/                     project integrity checks
```

## Test and check

Node.js is needed only for the optional source checks; it is not needed to run the site.

```sh
npm test
npm run check
```

The tests cover representative Krutidev conversion, unknown-character reporting, sprite project validation, typing score calculation and GIF stream output. The integrity check verifies JavaScript syntax, duplicate HTML IDs, local script/style/manifest references and manifest JSON.

## Themes and accessibility

Every page shares a responsive design system. The appearance panel supports Auto, Light and Dark modes and six accent choices. Controls have visible keyboard focus states, touch-friendly sizing and reduced-motion handling. The home page includes tool search.

## Local data and backups

- Ledger data: `pbd.udhaar.v1`.
- Sprite project: `pbd.sprite.v1`.
- Best typing score: `pbd.typing.best`.
- Theme and accent: `pbd.theme` and `pbd.accent`.

Browser storage is local to the current browser profile and is not a cross-device backup. Export important records and projects regularly. The ledger restore flow validates imported records; the sprite editor validates dimensions, frame count and colours before loading a project.

## Original implementation notes

The project does not ship a runtime dependency on an external editor, conversion service, database service or AI endpoint. The Krutidev converter and GIF encoder are included as project source files. Reference charts and exam requirement presets are factual reference data; exam notices can change, so users must confirm the latest notice before submitting a photo.

## Licence

MIT — see [LICENSE](LICENSE). The copyright and licence notice must remain with redistributed copies or substantial portions of the project.
