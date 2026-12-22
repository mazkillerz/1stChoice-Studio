# Big System Round: progress log (19 Dec 2026)

Owner's brief: 9 parts (Saved folders + tags, Settings, Instagram Goals, Board, Home tiles, Templates, one Remove background, Series, Search).
Rule for every part: the owner's notes are **examples**: fix the same problem everywhere in Studio.
Start state: Studio **3.49.0** on `main` (e78fd28). Lead branch: `claude/fervent-goodall-npc5c0` (main checkout, port 8080).

**Resume instructions:** read this file top to bottom, then `git worktree list` and `git branch --list 'claude/bsr-*'`.
Each builder works in `/home/user/studio-<topic>` on `claude/bsr-<topic>` and commits every working step; its notes go in
`studio-notes/pending/bsr-<topic>.md`. A row marked **merged** is done. For a row not merged: read its last commits + pending note,
finish it, merge it into the lead branch one at a time, run `node tests/run.mjs --changed`, then merge to `main` when green.
Briefs: `studio-notes/pending/bsr-briefs/`.

## Audit (what exists today, 19 Dec)
- **Saved:** 256 designs (164 team templates). Collections in Supabase: Stories 48, Posts 35, Restock Photos 19, Occasions 25, Games 13,
  "November · Omani cat" 78, "December · hoodie cat" 70, Collabs 0, Icons 0; 6 designs in none. Saved shows a chip per collection;
  Templates shows collections that hold only templates as chips (`tplCols`) next to the brand kit's template categories (two "Icons").
  The Save sheet asks for one or more collections (multi-select) before a team save (tool pages, Create, Video).
- **Settings:** You (account, who, owner) · Brand and team · On this phone · Help and more, with Previews (team, import, motion, cutout) and Experimental.
- **Goals:** `kpi_months` (targets + engagement `{v,src,at}`), manual numbers only; plan for Instagram in `studio-notes/instagram-phase2.md`.
- **Board:** `lab/board*.js` (Konva), behind the Experimental passcode.
- **Home tools:** `toolRow()` big rows (picture, title, blurb, camera button) in `#toolGrid`.
- **Remove background:** three pieces: `cutout.js` (U²-Net, tool pages + Create, behind the `cutout` flag), `cutout-pro.js` (team assets: logo/photo modes, picks), `cutout-touch.js` (Touch up brush, team assets only).
- **Search:** `assets/search.js` + `searchEntries()` in `home()`; designs (name, collections, words), templates, tools, plan items, actions.

## Plan (ranked by impact) and waves
| Wave | Part | Version | Branch / worktree / port | Effort | Status |
|---|---|---|---|---|---|
| 1 | 1 Saved: fixed folders + tags, Save sheet picks one folder, tag suggestions, Past, migration | 3.50.0 | bsr-saved · 8081 | high | **merged** (0214230); migration applied 20 Dec + checks all clean (256 designs: Stories 116, Posts 82, Occasions 25, Restock 20, Games 13; backups private.backup_*_20261219) |
| 1 | 2 Settings groups + previews out · 5 Home tool tiles | 3.51.0 / 3.54.0 | bsr-settings · 8082 | medium | **merged** (bc488f7) |
| 1 | 3 Instagram Graph API: edge function, tokens, daily insights, Goals real numbers, SETUP_INSTAGRAM.md | 3.52.0 | bsr-insta · 8083 | high | **merged**; migration applied (owner OK 20 Dec) + token RPCs (`20261220080000`); function `instagram-sync` deployed (verify_jwt off). Still to do by owner: Meta app + secrets META_APP_ID/META_APP_SECRET/CRON_SECRET + vault secrets (SETUP_INSTAGRAM.md) |
| 1 | 4 Board: audit, missing features, phone, connect to Studio, out of experimental | 3.53.0 | bsr-board · 8084 | high | **merged** (0254238). sw.js: tools/board.html, lab/board-studio.js, thumbs board(-sm).jpg; later: switch `ST.openSave` to the shared folder+tags picker; Series hook `StudioSeries.boardItems` |
| 1 | 7 One Remove background (one sheet everywhere, better edges, touch-up brush) | 3.56.0 | bsr-cutout · 8085 | high | **merged** (848b041). sw.js: add cutout-ui.js/.css, drop cutout.js/cutout-worker.js |
| 2 | 6 Templates: folders + tags, Recent row, straight into the editor | 3.55.0 | bsr-tpl · 8082 | medium | **merged** (340b3ad, fast-forward) |
| 2 | 8 Content Series (plan below) | 3.57.0 | bsr-series · 8083 | high | **merged** (ab05c01) + Templates row wired + sw.js; migration applied 20 Dec (من الآخر؟: 5 designs, 1 calendar post; بين الرفوف empty). Not done: Home next-episode line, Plan series filter |
| 2 | Fix-up: suites still on the old collection picker, Board save → shared picker, leftover flag checks | – | bsr-fixup · 8081 | medium | **merged** (tests moved to folders; Board save on the shared picker; dead flag checks gone) |
| 3 | 9 Search rebuild (everything, typo-tolerant, grouped) | 3.58.0 | bsr-search · 8084 | high | building (started before series merged; indexes series via `studio:series:<brand>` cache / StudioSeries) |
| end | What's New, skill upgrade, summary, merge to main | | lead | | |

## Contracts (written first, builders code against them)
### Folders + tags (Part 1)
- Folders are a **fixed list in the brand kit**: `folders:[{id,name,icon?,match?}]` in `brands/1stchoice/brand.js`
  (Stories, Posts, Restock, Occasions, Collabs, Games). Engine reads `B.folders`; a brand without it falls back to its collections.
- Storage keeps the save service intact: a folder **is** a row in `collections` (same name), and a design is linked to **exactly one**
  folder collection through `design_collections` (old cached apps keep working, they just see folders). New: `designs.tags text[]`
  (default `{}`) and `collections.archived_at timestamptz` (old month/style collections are archived, never deleted).
- `C.saveDesign({... collections:[folderName], tags:[...]})`: `tags` follows the same missing-column fallback as other new columns.
  `C.designs()` returns `d.tags` ([] when the column is missing). `C.setDesignTags(id,tags)` for the design menu.
- Tags: free text, trimmed, case-folded for matching (`Studio.normText`), shown as chips. Suggested on save: the month
  (`December 2026`), tags used with that tool recently, the design's series (Part 8). A month tag whose month has ended sits under **Past** in filters.
- Migration (lead applies it, after a backup in `private.backup_*_20261219`): rename "Restock Photos" → "Restock"; each design keeps one
  folder (priority Restock > Occasions > Collabs > Games > Posts/Stories by format) and every other collection becomes a tag
  ("November · Omani cat" → tags `November 2026`, `Omani cat`); old non-folder collections get `archived_at`.

### Series (Part 8, plan; built in wave 2)
- Table `series` (id, brand, name, cover_path, cover_design, sections text[] (brand asset groups + 'team:<section>'), asset_refs text[]
  (assets added by hand: brand asset ids or `team:<id>`), caption jsonb `{format, hashtags}`, sort int, created_at, archived_at).
- `designs.series_id`, `calendar_items.series_id`, `ideas.series_id` (nullable uuid). A series template = a team template with `series_id`.
- **Series page** (`#series/<id>`, hub view, lazy `assets/series.js`): header (cover, name), **Make an episode** (opens the first template
  with `?series=<id>`), Templates row, Asset kit (sections chips + added assets, "Add" from anywhere), **History** (designs + posted calendar
  items of the series, oldest → newest with date and caption, so topics never repeat), **Coming** (future calendar items + ideas of the series),
  Caption style (format with `{topic}` + hashtags, copied into the Save sheet's caption for a new episode).
- **New series sheet:** name → cover (a saved design or a photo) → asset sections (chips) → a template (pick) → Done. Four steps, one sheet.
- `?series=<id>` on a tool / Create page: the Asset sheet shows only the series kit with a small **Show all assets** button and a "+ Add to
  this series" on every other asset; the Save sheet pre-picks the series' folder, its tag, and fills the caption from the style.
- Entry points: Templates (a Series row at the top), Home (Today: next planned episode), Calendar/Ideas (a series chip on items), search.
- Seed: «بين الرفوف» and «من الآخر» with their existing templates (owner's own names).

## Decisions made for the owner
- Six fixed folders (Stories, Posts, Restock, Occasions, Collabs, Games) from `brand.folders`; old collections became tags, retired ones are archived in the database (`archived_at`), none deleted. Backups: `private.backup_*_20261219`.
- Each tool pre-picks its usual folder, so a team save is one tap; tags are optional.
- Team workflow and Remove background are always on; Import a Claude Design board and Moving stories archived (`_archive/create-import-and-motion (2026-12-19)/`), old one-tap cutout archived (`_archive/cutout one-tap (2026-12-19)/`). No preview toggles left.
- Instagram token lives in `private.ig_tokens`, reached only by the edge function through service-role RPCs.
- Search: a group with an exact or start-of-name hit is shown first (typing a page's name opens that page on Enter).

## Log
- 19 Dec: audit done (above), plan written, wave 1 started (5 Opus builders at once).
- 19 Dec ~20:00 UTC: all 5 builders stopped at the 5-hour usage limit (work committed / in their trees). Lesson: 5 Opus builders at once burn the limit in ~1 h; run 3.
- 20 Dec 07:15 UTC: resumed saved, settings, insta (3 at once); cutout + board wait for a free slot (their trees hold commits: cutout 3, board 2).
- 20 Dec ~07:40 UTC: insta merged. Its migration's approval prompt timed out (owner not in chat): ask again when the owner is back. Cutout resumed.
- 20 Dec ~08:20 UTC: Instagram migration applied + function deployed (fixed: private schema not served by the API → service-role RPCs). Cutout merged. cutout-pro brandCan was red on main since 3.48.0 (new can photo): limit raised for that case. Board resumed.
- 20 Dec ~08:40 UTC: Board merged (out of the lab, Add from Studio, Save with folder+tags). Saved + Settings still building.
- 20 Dec ~09:30 UTC: settings + saved merged; folders migration applied (checks clean). Wave 2 started: tpl, series, fixup.
- 20 Dec ~09:10 UTC: tpl merged. Search started early (series still building).
- 20 Dec ~10:30 UTC: series, fixup, search stopped at the usage limit again (3 Opus builders ≈ 1.5 h). 10:56 resumed series + fixup only; search waits.
- 20 Dec ~11:30 UTC: series merged + migration applied. Search resumed (merging series in). Fixup finishing (more suites: full, idea-draft, cal-make, bsr-board).
- 20 Dec ~11:50 UTC: fixup merged (reviewed: removed checks were for the archived collection menu / team flag only). Waiting for search, then full --changed run + release.
- 20 Dec ~12:00 UTC: search merged (all 9 parts in). Full `--changed` run (224 suites): 21 red. Fixed: two merge slips (Series Save-sheet prefill used a removed flag; a comment swallowed `markSaved()` in Create's openDesign, so edits to a saved design made no draft), search ranking (exact name first), unused CSS archived; tests moved to folders / always-on tools; goldens + background hashes re-taken for the 3.48.0 cans (red on main too); `selmove` archived (replaced by bsr-saved).
- 20 Dec ~13:30 UTC: released 3.50.0–3.58.0 (What's New), skill updated (BSR pieces + test map). Second `--changed` run before merging to main.
