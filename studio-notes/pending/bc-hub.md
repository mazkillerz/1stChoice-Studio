# bc-hub: tool icons, one Filter, Series on Home, calm headers

## What's New (draft)
- **New tool icons.** Every tool has its own simple icon and colour, the same on Home, in All tools, in the + menu and in search.
- **One Filter button for tags.** In Saved, Templates and Create. Months first, then A to Z, old ones under Past. Pick as many as you like.
- **Find by tag.** Search for a tag and open every template that has it.
- **Series is on Home,** next to your tools.
- **Templates is calmer.** The title, one row of folders, then the templates.
- **Fixed: the line under the header.** Saved, Templates and What's New now blend into the page, also while you scroll.
- **Fixed: hidden folders.** On a phone, a folder could sit under the Sort button. The row now has the full width.

## To wire (lead)
- sw.js shell: `assets/tagfilter.js` (new). Changed shipped files: studio.js/css, templates.js/css, series.js/css, unfinished.js/css, whatsnew.js/css, search.js, index.html, tools/create.js/css.
- Tests: `bc-hub`, `bc-hub-h1`, `bc-hub-h2`, `bc-hub-h3` (every page header at 390, 360, 1280) are in the MAP. `tests/_tagsheet.mjs` opens the Filter sheet for any suite.
- Not mine, still open: 10 Create templates have no preview file in `assets/thumbs/1stchoice/tpl/` (cover, closeup, many, podium, type; post and story each). Search now shows a plain box for them.

## Lessons
- A header must not paint `--bg` over a page with a glow: any fill shows its edge. Use the shared veil (`::before`, studio.css bc-hub block): nothing at rest, a fading veil only while something is scrolled under it.
- An element with `backdrop-filter` still blurs at `opacity:0` in Chrome. Add `visibility:hidden`.
- The seam check reads pixels down the empty page edge and looks for one big jump (old headers 10 to 57, a veil at most 5). It finds lines nobody sees in the CSS.
- A `#saved` link opened the page 6 px scrolled (the entrance animation moved the target), so the header was "scrolled" from the start. `scroll-margin-top` fixes it.
- `history.state` is refreshed only by a scroll. After a reload, read the copy written at `pagehide` (sessionStorage), or a filter chosen without scrolling is lost.
- In a test, a sheet's choice lands on the dialog's `close` event, after `dialog[open]` is gone: wait for `Studio.nav.idle`.

## Wording to approve
English only, no new Arabic: "Filter", "Clear", "Past", "Show 12 designs" / "Show 12 templates", "Series" (button on Home).
