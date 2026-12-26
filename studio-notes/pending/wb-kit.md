# Brand kit page + editor (builder B, 26 Dec 2026)
## Files
- `assets/guide.js` data (no UI), `assets/brandkit.js/.css` the page (#brand), `assets/brandkit-edit.js` the editor. The old pop-up: `_archive/brand kit pop-up (2026-12-26)/`.
- `assets/cloud.js` guideSections / guideSave / guideVersions. Test doubles: `fakecloud-noguide`, `fakecloud-guidefail`; `_supa.mjs` `mode.noGuide`.
- studio.js: `registerGuide`, `guMerge` (team colours after the kit's palette), `guRefresh` (at most every 6 h), `bkOpen`, `showBrand`.
## A new block type
1. a renderer in `R` (brandkit.js), 2. its fields in `TYPES` (brandkit-edit.js), 3. what counts as filled in `ITEM` (guide.js), 4. a layout in guide-print.js.
## Lessons
- Studio listens on the document for `[data-new]`, `[data-signin]`, `[data-reload]`, `[data-close]`: never use those names in a new screen (it opened the + menu under the editor).
- A page opened from a sheet must wait until that sheet gave its Back step back, or the step leaves the page again (`bkOpen` does).
- An `overflow-x:auto` row cuts its own ::before: the veil sits on a wrapper.
- `page.goto` to the same address with a # does not reload: go to about:blank first.
## Not done
- Adding a whole new section (only parts inside one). Not checked on a real iPhone (Chromium only).
