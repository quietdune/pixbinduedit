# PixBindu Edit

Five small browser tools that work offline. No build step, no framework, no server — plain HTML, CSS and JavaScript that runs straight from GitHub Pages.

| Tool | What it does |
| --- | --- |
| [Exam Photo Resizer](tools/photo/) | Crop and compress a photo or signature to the exact pixel size and KB range an Indian exam form asks for. |
| [Lekh](tools/lekh/) | Convert Krutidev (legacy Hindi font) text to Unicode, and repair Hindi text copied out of a PDF. |
| [Udhaar Ledger](tools/udhaar/) | A shopkeeper's credit book: who owes what, payments, and a WhatsApp reminder. |
| [Sprite Animator](tools/sprite/) | Draw pixel art frame by frame, play it, export an animated GIF or a sprite sheet. |
| [Hindi Typing Test](tools/typing/) | Timed Devanagari typing test with live WPM, CPM, accuracy and the Inscript key chart. |

Every tool keeps its data on the device (browser storage only). Nothing is uploaded anywhere.

## Run it locally

Open `index.html` in any modern browser — that is all. Nothing to install.

## Deploy (GitHub Pages)

Repository **Settings → Pages → Source: Deploy from a branch → Branch: `main`, folder `/ (root)`**.
The site then lives at `https://<user>.github.io/pixbinduedit/`.

## Repository layout

```
index.html                  home page with the five tool cards
assets/base.css             shared design system — colours, buttons, cards, forms
assets/app.js               shared helpers (PBD.*): storage, download, toast, money format
tools/photo/index.html      Exam Photo Resizer page + styles
tools/photo/photo.js        crop/zoom stage, JPEG quality search, KB padding
tools/lekh/index.html       Lekh page
tools/lekh/lekh.js          UI logic + Unicode fixer (fixPreI)
tools/lekh/krutidev.js      Krutidev 010 → Unicode engine (MIT, TextEase)
tools/udhaar/index.html     Udhaar Ledger page
tools/udhaar/udhaar.js      customers, entries, balances, backup/restore
tools/sprite/index.html     Sprite Animator page
tools/sprite/sprite.js      drawing, frames, playback, exports
tools/sprite/gif.js         small animated GIF encoder (LZW)
tools/typing/index.html     Hindi Typing Test page
tools/typing/passages.js    passages + Inscript keyboard data
tools/typing/typing.js      timer, scoring, result
```

## Editing it later

- **Change the look** — edit the tokens at the top of `assets/base.css` (`--accent`, `--radius`, …). Every tool follows them. Dark mode is automatic via `prefers-color-scheme`.
- **Add a tool** — copy any `tools/<name>/` folder, change its text, add a card in `index.html`. Keep the `../../assets/base.css` and `../../assets/app.js` links.
- **Add an exam preset** — `tools/photo/photo.js` → the `PRESETS` array at the top (`w`, `h`, `min`, `max` in px/KB).
- **Add a typing passage** — `tools/typing/passages.js` → the `passages` array.
- **Change the build stamp** — `assets/app.js` → `BUILD`. It shows in the footer of every page, so you can tell whether the browser has a stale copy.
- **Storage keys** — `pbd.udhaar.v1` (ledger), `pbd.sprite.v1` (sprite project), `pbd.typing.best` (best score). Changing the shape of saved data? Bump the `v1` suffix so old data is ignored instead of breaking.

## Accuracy notes

- Exam photo/signature limits are from the 2026 notices of SSC, IBPS and NTA. They change every cycle — always check your own notification. NEET/JEE fix only a KB range, so their pixel size is marked "suggested".
- The Krutidev mapping is checked against Kruti Dev 010. Versions 011 and 055 are very close; test a word or two if your document uses another version.
- The Inscript chart follows IS 16350 (the Windows "Hindi Traditional" layout).

## Licence

MIT — see [LICENSE](LICENSE). The Krutidev engine in `tools/lekh/krutidev.js` is MIT-licensed work by TextEase; its licence is kept at `tools/lekh/krutidev.LICENSE.txt`.
