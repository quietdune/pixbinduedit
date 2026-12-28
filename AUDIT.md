# PixBindu Edit — Deep Review and Upgrade Notes

**Reviewed source:** `pixbinduedit-main.zip`  
**Live site reviewed:** `https://pixbinduedit.pages.dev/`  
**Updated project version:** 3.1.0  
**Review date:** 28 December 2026

## 1. Scope of the review

The review covered the supplied source archive and the reachable live site. It included the home page, About page, all five tool routes, shared CSS and JavaScript, browser storage, import/export flows, the service worker, PWA manifest, static hosting configuration, source checks and unit tests. A static scan was used to identify external runtime assets and network calls.

The product benchmark is a **representative sample**, not a claim that every photo-editing app in the world has been exhaustively reviewed. It uses official documentation for Photopea, Snapseed, Canva and Adobe Photoshop Express to compare core editing workflows and identify relevant patterns.

## 2. Existing product inventory

| Area | Existing implementation | Review notes |
| --- | --- | --- |
| Chhavi | Exam-photo and signature presets, custom dimensions and KB range, crop pan/zoom, 90-degree rotate, JPEG quality search, download | Strong form-preparation utility, but too narrow to be described as a general photo editor before this update. |
| Lekh | Kruti Dev 010 to Unicode conversion, optional digit/typo handling, copied-Unicode repair, copy and TXT export | Useful specialist Hindi workflow. Conversion accuracy remains dependent on the exact legacy font/version and a representative test corpus. |
| Khata | Customer balances, credit/payment entries, reminders, JSON backup/restore and CSV export | Local-first ledger. CSV formula-like text is escaped and imported backups are validated. There is no cloud sync or account recovery. |
| Chalchitra | Pixel canvas, palette, fill/pencil/eraser/picker, frames, onion skin, playback, GIF/PNG/project export, autosave | Functional small-sprite workflow. It is not a general-purpose illustration editor. |
| Akshar | Timed Hindi passages, live WPM/CPM/accuracy, custom text and Inscript chart | Grapheme-aware scoring uses `Intl.Segmenter` where supported. Saved best score is local to the browser. |

## 3. Baseline architecture and privacy findings

- The application is plain HTML, CSS and JavaScript. No runtime package dependencies or framework build are required.
- The application pages do not load a third-party JavaScript bundle, CSS framework, remote font, CDN-hosted asset, analytics tag, advertising tracker or external photo API.
- The service worker checks that a request is same-origin before handling it; the application shell is cached for offline use.
- Photos selected in Chhavi are read as browser files and rendered through image/canvas APIs. The project source contains no upload endpoint for the photo workflow.
- Khata, Chalchitra, Akshar and appearance settings are stored in browser `localStorage`. Those values are not a cloud backup and do not automatically move between devices.
- A website still needs a host. When the site is online, the browser requests the app files from the hosting provider. “Local processing” means user photo/text/ledger content is not sent to a separate processing API by this application; it does not mean that initial web-page delivery makes no network request.
- The inline SVG namespace and sitemap namespace are XML identifiers, not remote scripts or external images.

## 4. Main gaps identified in the supplied version

1. **Photo capability gap:** Chhavi provided crop/resize/compression but no tone or colour editing. Its name and home-page presentation could lead users to expect a broader photo editor.
2. **Branding:** Pages used a generic small “P” icon rather than a consistent, recognizable product mark.
3. **Data control:** Persistent records existed in browser storage, but the interface did not provide one clearly documented action to clear PixBindu-owned local keys.
4. **Deployment hardening:** A static hosting security-header file was absent. The PWA cache version also needed to be advanced for this release.
5. **Discoverability:** Page titles and descriptions existed, but canonical URLs, social sharing metadata, crawler instructions and a sitemap were not consistently supplied.
6. **Sprite workflow edge cases:** Global Ctrl/Cmd+Z handling could intercept shortcuts while a text control was focused. A short debounced save could also miss the final write if the page was closed immediately.
7. **Test coverage:** The original tests were useful but narrow. They did not cover digit conversion, project palette normalization or duplicate identifiers during ledger restore.

## 5. Work completed in version 3.1.0

### Photo Studio upgrade

Chhavi is now presented as **Photo Studio & Exam Resizer**. The existing exam presets and JPEG-size targeting remain in place. The new local quick-edit panel adds:

- Original, Natural, Vivid, Warm and Black & White looks.
- Brightness, contrast, colour saturation and warmth controls.
- The same adjustment pipeline in the crop preview and final exported JPG.
- A separate Reset crop action and Reset edits action.

These controls use the browser's native canvas filter where available and a local pixel-processing fallback where that API is unavailable. No external editor or image-processing package was added. This is an intentional lightweight local editor, not a replacement for a professional layer-based desktop application.

### Brand and PWA

- Added a generated PixBindu aperture-and-pixel mark for page headers and generated local 192 px, 512 px, maskable and fallback favicon icons.
- Replaced the generic icon across the pages and refreshed the wordmark placement.
- Added PWA shortcuts for the five tools.
- Advanced the service worker cache namespace to `pixbindu-shell-v4` so deployed clients can receive the new assets.

### Privacy and local data management

- Added Khata entry editing so a mistaken amount, type, note or date can be corrected without deleting and re-adding the transaction.
- Added a Devanagari-aware grapheme fallback for browsers without `Intl.Segmenter`, so typing-test score units stay consistent.
- Added a clear-data control on the About page. It removes only local-storage keys beginning with `pbd.`; it does not clear unrelated site storage.
- Added a precise explanation of what is stored locally and what still goes to the hosting provider as normal page delivery.
- Added a note to export Khata and sprite files before clearing data.

### Deployment, SEO and source checks

- Added a Cloudflare Pages `_headers` file with a self-hosted Content Security Policy, clickjacking protection, MIME sniffing protection, referrer policy and a restrictive Permissions Policy.
- Added canonical and Open Graph metadata to the pages.
- Added `robots.txt` and `sitemap.xml` for the known public routes.
- Expanded the source checker to look for external runtime asset references and validate the security-header/crawler files.
- Expanded unit tests from 9 to 13.
- Fixed sprite shortcut handling in text controls and added a page-hide save flush.
- Updated README instructions, project limitations and privacy wording.

## 6. External editor benchmark and product implications

| Product | Documented pattern | What PixBindu should learn (without importing its code/services) |
| --- | --- | --- |
| Photopea | Layers, masks, Smart Objects, adjustment layers, broad file-format support and a local browser workflow | A future advanced editor needs a document model, non-destructive operations and layers. This is a major phase, not a small addition to the current cropper. |
| Snapseed | Tone controls, crop, selective adjustments and a non-destructive edit stack | Keep the common editing workflow simple, expose clear adjustment controls, and eventually offer undoable edit steps and before/after comparison. |
| Canva | Fast crop, filters, adjustments and higher-level AI-assisted transformations | Separate one-tap common actions from advanced options. AI/background tools should not be silently added when they require remote services. |
| Adobe Photoshop Express | Quick crop/resize, brightness/contrast/saturation, filters, layering and AI-assisted cleanup | Prioritize quick actions for mobile use before adding advanced retouching. Make capability and device requirements explicit. |

The benchmark supports a staged strategy: ship dependable local basics first, then add user-requested capabilities that can run locally. Copying the surface area of a large design suite would make this small tool collection difficult to maintain and use.

## 7. Recommended next phases

### Phase 2 — Editing workflow depth

- Add common aspect ratios (free, 1:1, 4:5, 3:2, 16:9) and social/document presets.
- Add before/after press-and-hold, undo/redo and individually resettable edit steps.
- Add text overlays, simple shapes and a basic collage layout only after the image document model is designed.
- Add export format selection (JPEG/WebP/PNG) with honest file-size reporting and transparency handling.

### Phase 3 — Specialist tools

- Lekh: test against more real Kruti Dev 010 samples and build a verified mapping test corpus; add a clearly labelled font/version selector only when mapping tables have been validated.
- Khata: add edit-entry support, optional CSV import preview, and a clear warning before storage quota is approached. Keep backup/restore explicit.
- Chalchitra: add import-as-frame, per-frame timing and a clearer frame timeline.
- Akshar: add more original passages, optional accuracy rules and a downloadable result report.

### Phase 4 — Advanced editor (only if needed)

- Introduce a document model with layers, visibility, opacity and reordering.
- Add masks and non-destructive adjustment layers before pursuing PSD compatibility.
- Consider local background removal only as an optional, separately downloaded on-device model. It would require model licensing review, large-download consent, device capability checks and memory safeguards. Do not substitute a remote AI API.

### Engineering and quality gates

- Run end-to-end flows on Android Chrome and desktop Chrome, Firefox and Safari.
- Verify the new PWA install prompt, update path and offline navigation after a clean deployment.
- Measure real photo processing on low-memory Android devices before setting a higher megapixel cap or introducing workers/OffscreenCanvas.
- Test keyboard-only operation, screen-reader labels, 200% zoom, colour contrast and reduced-motion preference.
- Preserve backup compatibility whenever the Khata or sprite data schema changes.

## 8. Verification performed for this update

- `npm test`: **13 tests passed, 0 failed**.
- `npm run check`: **all static project checks passed** (JavaScript syntax, HTML language declarations and unique IDs, local asset paths, manifest icons, service-worker cache assets, no external runtime assets, security-header baseline and crawler files).
- The generated GIF test output was additionally decoded with Pillow to confirm that its two frames and transparent palette index were readable.
- The supplied five-tool routes and About/home information were reviewed. A full interactive browser automation pass on multiple physical devices was not available in this environment; mobile, assistive-technology and live deployment checks remain required before production sign-off.

## 9. Deployment note

The updated files are a source-code delivery. They do **not** change the live Cloudflare Pages deployment automatically. Publish the updated repository root to the existing Pages project. After deployment, verify `_headers`, open each tool once, install/update the PWA, and then test offline use. Do not overwrite a production Khata backup without exporting the current ledger first.

## 10. Official benchmark and platform references

- [Photopea — Online Photo Editor and local-processing description](https://www.photopea.com/)
- [Photopea — Layers](https://www.photopea.com/learn/layers) and [Masks](https://www.photopea.com/learn/masks)
- [Snapseed — Tools and Filters](https://support.google.com/snapseed/answer/6155517) and [Stacks](https://support.google.com/snapseed/answer/6155543)
- [Canva — Photo editor](https://www.canva.com/photo-editor/) and [image adjustment controls](https://www.canva.com/en_in/help/image-settings/)
- [Adobe Photoshop Express — overview](https://helpx.adobe.com/photoshop-express/mobile/introduction/photoshop-express-overview.html) and [Adobe Express — resize image](https://helpx.adobe.com/express/web/image-creation-and-editing/edit-images/resize-image.html)
- [MDN — CanvasRenderingContext2D.filter](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/filter); its limited-availability note is why Chhavi now includes a pixel-processing fallback.
- [MDN — Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) for same-origin offline application caching.
