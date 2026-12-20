# bsr-search: Part 9, Search rebuilt (3.58.0) — branch `claude/bsr-search`

## Audit (before)
- Found: tools, Create/reel/preset templates, team templates, saved designs (name + folder/tags + words), drafts, ideas (title, note,
  replies), calendar items (title, caption, hashtags), folders + tags, actions, the 4 Settings groups.
- Missing: series; brand kit + team assets; single Settings rows ("haptics", "brand check", "look"); design caption/hashtags; voice notes
  (mixed into replies); calendar date words; typo tolerance; phrase match; punctuation ("من الآخر؟" did not hold the word "الاخر" on its own);
  no "why it matched"; the index was rebuilt on every keystroke (all designs walked + every field folded each time); Tools listed with no limit.

## What changed (owner words)
- One search finds designs, templates, series, ideas, voice notes (by their words), calendar posts, brand + team assets, every Settings row,
  tools and actions. It reads names, folders, tags, series, captions, hashtags and the words written on designs: «من الآخر» finds every design
  with those words on it, the exact phrase first.
- Forgives a small typo ("restok" → Restock, "hodie" → hoodie) only when the word is found nowhere as typed (so "dark" does not show "park").
- Results are grouped: Designs, Templates, Series, Ideas & plan, Assets, Settings, Tools, Actions; a few each with **Show all N**.
- A row found by something other than its name says why, with the words marked: "tag: December 2026", "on the design: …من الآخر؟…",
  "voice note: …", "caption: …", "series: …". Arabic rows right to left (dir="auto", `<bdi>`).
- Tapping opens the right place: a design its sheet, a template the editor, a series its page, an idea its sheet, a calendar post its day,
  a setting its Settings sheet ("dark" → App), a brand asset the brand kit opened on that picture, a team asset Team assets.
- Saved's own find uses the same matcher (also reads series + caption, forgives a typo).
- Fast: the index is made once per data change (open/refresh, folded text cached), each keystroke only looks up; ~80 ms debounce.
  Test: 1541 entries (1000 designs with words) → queries 1–10 ms, build ~50–90 ms once.

## Engine
- `assets/search.js`: `buildIndex`, `query`, `hitText`, `wordHit`, `stats()` on `window.StudioSearch`. Entries may carry
  `fields:[[kind,text|array],…]` (kinds: tag, folder, series, group, voice, words, caption, hashtags, note, reply, date) and `at` (recent-use tiebreak).
- `assets/studio.js` (search region in `home()`): `serList/serName` (StudioSeries.cached → `studio:series:<brand>` → []), `taRows` (team assets,
  read once per sign-in), `SET_ROWS`; settings rows now kind `setting`. `bkOpen(assetId)`. `findHit` → `StudioSearch.hitText`.
- `assets/brandkit.js/.css`: `open({asset})` opens its group, scrolls to it, marks it (`.bk-hit`). `assets/search.css`: `.us-why`.

## Files for sw.js
No new files. Changed shell files: assets/search.js, assets/search.css, assets/studio.js, assets/brandkit.js, assets/brandkit.css.

## Tests
- New `tests/bsr-search.mjs` (62 checks, 390 light/dark + 1280 + speed). MAP: added to the `assets/search.` row + new row
  `assets/brandkit.|tests/bsr-search` → bsr-search, brandkit.
- Updated for the new groups (not deleted): `search.mjs` (order Templates before Tools, Install Studio under Settings, Sign in under Settings,
  Arrow+Enter opens the first row), `search-plan.mjs` (heading "Ideas & plan").
- `saved-words.mjs` stops on "Pick a folder first" in its save step (Part 1 folder change, not search: for fixup).

## What's New card (3.58.0)
**Search finds everything** · Type a name, a tag, a folder, a caption or the words on a design (like «من الآخر») and Search finds designs,
templates, series, ideas, voice notes, planned posts, assets and settings, grouped by type, even with a small typo.

## Series hook
None needed: search reads `StudioSeries.cached(brand)` (else the `studio:series:<brand>` cache) and `designs/ideas/calendar series_id`.

## Wording
No brand wording added (test data only). Interface: "Show all N", "on the design:", "voice note:", "Ideas & plan", "Settings › App".

## Lessons for the skill
- Fold punctuation to spaces 1:1 (keeps highlight indexes): "من الآخر؟" then holds "الاخر".
- Typos only when a query word has no direct hit anywhere; otherwise short words drown in typo noise.
- Equal scores tie by entry order for templates (brand templates first); recent use only for designs.
