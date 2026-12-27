# PixBindu Edit

Five small browser tools that work offline. No build step, no framework, no server — plain HTML, CSS and JavaScript that runs straight from GitHub Pages or Cloudflare Pages.

| Tool | What it does |
| --- | --- |
| **Chhavi** — [Exam Photo Resizer](tools/photo/) | Crop and compress a photo or signature to the exact pixel size and KB range an Indian exam form asks for. |
| **Lekh** — [Krutidev to Unicode](tools/lekh/) | Convert Krutidev (legacy Hindi font) text to Unicode, and repair Hindi text copied out of a PDF. |
| **Khata** — [Udhaar Ledger](tools/udhaar/) | A shopkeeper's credit book: who owes what, payments, and a WhatsApp reminder. |
| **Chalchitra** — [Sprite Animator](tools/sprite/) | Draw pixel art frame by frame, play it, export an animated GIF or a sprite sheet. |
| **Akshar** — [Hindi Typing Test](tools/typing/) | Timed Devanagari typing test with live WPM, CPM, accuracy and the Inscript key chart. |

Every tool keeps its data on the device (browser storage only). Nothing is uploaded anywhere.
An [About page](about.html) lists what each tool can do and how the site is built.

## Run it locally

Open `index.html` in any modern browser — that is all. Nothing to install.

## Deploy

- **Cloudflare Pages** — connected to this repo, branch `main`, no build command, output folder `/`.
- **GitHub Pages** — Settings → Pages → Source: Deploy from a branch → `main`, folder `/ (root)`.

## Repository layout

```
index.html                  home page: five tool cards + About section
about.html                  what each tool can do, how it is built, licence
assets/base.css             design system: tokens, one accent colour per tool, components
assets/app.js               shared helpers (PBD.*): storage, download, toast, money format, build stamp
tools/photo/index.html      Exam Photo Resizer page + styles
tools/photo/photo.js        crop/zoom stage, JPEG quality search, KB padding
tools/lekh/index.html       Lekh page
tools/lekh/lekh.js          UI logic + Unicode fixer (fixPreI)
tools/lekh/krutidev.js      Krutidev 010 → Unicode engine (own implementation)
tools/udhaar/index.html     Udhaar Ledger page
tools/udhaar/udhaar.js      customers, entries, balances, backup/restore
tools/sprite/index.html     Sprite Animator page
tools/sprite/sprite.js      drawing, frames, playback, exports
tools/sprite/gif.js         animated GIF encoder (LZW) — own implementation
tools/typing/index.html     Hindi Typing Test page
tools/typing/passages.js    passages + Inscript keyboard data
tools/typing/typing.js      timer, scoring, result
```

## Theme and colour

Every page has a **Theme** button in the top bar (added by `assets/app.js`): Auto, Light or Dark, plus six theme colours. The choice is saved in this browser under `pbd.theme` and `pbd.accent`; "Tool colour" keeps each tool's own accent from `body[data-tool]` in `assets/base.css`.

## Editing it later

- **Change the look** — edit the tokens at the top of `assets/base.css` (`--accent`, `--accent-2`, `--radius`, …). Each tool's colour is set by `body[data-tool="…"]` in the same file. Dark mode is automatic via `prefers-color-scheme`.
- **Add a tool** — copy any `tools/<name>/` folder, change its text, add a card in `index.html`. Keep the `../../assets/base.css` and `../../assets/app.js` links and give the body a `data-tool` value.
- **Add an exam preset** — `tools/photo/photo.js` → the `PRESETS` array at the top (`w`, `h`, `min`, `max` in px/KB).
- **Add a typing passage** — `tools/typing/passages.js` → the `passages` array.
- **Change the build stamp** — `assets/app.js` → `BUILD`. It shows in the footer of every page, so you can tell whether the browser has a stale copy.
- **Storage keys** — `pbd.udhaar.v1` (ledger), `pbd.sprite.v1` (sprite project), `pbd.typing.best` (best score). Changing the shape of saved data? Bump the `v1` suffix so old data is ignored instead of breaking.

## How the Krutidev converter works

`tools/lekh/krutidev.js` is written for this project and has three steps:

1. **tokenise** — reads the legacy codes into typed tokens (longest code first), from the Kruti Dev 010 character chart.
2. **assemble** — walks the tokens and builds Devanagari clusters. This is where the four order quirks of Kruti Dev are handled: `ि` is typed before its letter, reph (र्) is typed after the syllable, `्र` and `्य` are typed after the letter, and the nukta comes after the letter.
3. **tidy** — repairs the slips common in old documents (doubled reph, `ाे` → `ो`, …).

Public API: `KrutiDev.convert(text, opts)`, `KrutiDev.analyze(text, opts)` → `{ text, unmapped }`.

## Accuracy notes

- Exam photo/signature limits are from the 2026 notices of SSC, IBPS and NTA. They change every cycle — always check your own notification. NEET/JEE fix only a KB range, so their pixel size is marked "suggested".
- The Krutidev mapping follows the public Kruti Dev 010 character chart. Versions 011 and 055 are very close; test a word or two if your document uses another version.
- The Inscript chart follows IS 16350 (the Windows "Hindi Traditional" layout).

## Licence

MIT — see [LICENSE](LICENSE). All code is written for this project.
