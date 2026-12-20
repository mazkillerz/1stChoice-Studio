# bsr-saved: Part 1, Saved designs → folders + tags (branch `claude/bsr-saved`)

## What changed (owner words)
- Saved now shows a few fixed folders (Stories, Posts, Restock, Occasions, Collabs, Games: the brand kit's list) with counts, and a **Tags** row under them (most used first). Months that have ended fold under a **Past** chip.
- Every Save sheet (tool pages, Create, Video, and a saved design's **Folder** button) picks **one folder**, already chosen from the tool or size (Restock → Restock, a story → Stories, a post → Posts). Tags are optional; Studio suggests this month, the design's own tags and the tags last used in that tool. Saving to the team is still 2–3 taps.
- Select mode: **Folder** moves the ticked designs to one folder; **Tag** adds a tag to each. (The old "Take out of collection" is gone: a tag comes off in the design's Folder sheet.)
- Approving a design (team review) now adds an **Approved** tag instead of an Approved collection.
- Calendar's design picker and Saved search know folders and tags.
- The folder rename/delete menu on the Saved page is gone (folders are fixed). Nothing deleted.

## Before / after the migration
- Works now without the migration: old collections are read as folder + tags on the phone (e.g. "November · Omani cat" → Posts/Stories + tags "November 2026", "Omani cat"). A new tag is kept as an old-style collection link until the tags column exists, so nothing is lost.
- After the migration: tags live in `designs.tags`; each design links to exactly one folder; non-folder collections are archived (`collections.archived_at`), not deleted.

## Lead to-dos
1. Apply `supabase/migrations/20261219120000_folders_tags.sql` (it backs up first into `private.backup_collections_20261219`, `private.backup_design_collections_20261219`, `private.backup_designs_20261219`).
2. Run `supabase/migrations/20261219120000_folders_tags_check.sql`: queries 2, 3, 4, 5 must return **no rows**; query 1 = counts per folder.
   Tested twice on a local Postgres 16 copy of the live data (19 Dec): Games 13, Occasions 25, Posts 82, Restock 20, Stories 116 (= 256 designs), 0 rows in checks 2–5, second run changes nothing, `updated_at` untouched (the new `designs_touch()` keeps it for tags-only changes).
3. The migration's folder list (`bsr_f`) must match `brands/1stchoice/brand.js` `folders` (names + match words).
4. Part 6 (Templates): once migrated, the archived "November · Omani cat" collection no longer shows as a template chip; templates follow folder + tags the same way (`Studio.folders.placeOf`).
5. sw.js: no new shell files.

## Tests
- New suite `tests/bsr-saved.mjs` (folders, tags, Past, picker, saveCols, pre-migration fallback with `fakecloud-notags=1`).
- `tests/run.mjs` MAP row added: studio/cloud/calendar/review.js, create/video.js, index.html, brand.js → `bsr-saved`.
- Updated for folders: `_saveflow-helpers.mjs` (chooseTeam: a folder name taps it, other words become a tag), `saveflow`, `collections-save`, `resave`, `smoke`, `save-ios`, `select`, `saved-find`, `home7` (saved + save parts), `taste` (tag chip instead of the old folder ⋯ menu).
- Still expecting the old collection UI (not updated, update or retire): `team-retry` (/Pick a collection first/ → "Pick a folder first."), `review` (Approved collection → tag), `calendar` (`.cp-chips [data-col="Restocks"]` → "Restock"), `create` (`#crCol`), `video*` (`#vsCol`), `hub-offline`, `hub-fixes`, `polish71`, `contrast`, `look8` (old `#colMore` folder menu), possibly `saved-versions`, `cal-make`, `idea-*`, `batch`, `full`, `simplify*`.

## What's New draft (feature → middle number)
**Saved is tidier: folders + tags.** Every design now sits in one folder: Stories, Posts, Restock, Occasions, Collabs or Games. The month and the style are tags, and Studio adds this month for you. Ended months fold into Past. When you save, the folder is already picked; tap Save.

## Archived
Nothing moved to `_archive/`. The migration archives old non-folder collections in the database (`archived_at`), with full backups.

## Wording
No new Arabic. English UI words: "Folder", "Tags optional", "Past", "Move to “X”", "Tag “X”", "It goes in “X” · tagged …".

## Lessons for the skill
- plpgsql: a record variable named like a table alias (`f`) makes "column reference is ambiguous"; use distinct names.
- The `designs_touch` trigger bumps `updated_at` on any update; a data migration must not reorder Saved, so keep `updated_at` for tags-only changes.
- Test a migration on a local Postgres copy seeded by read-only SELECTs, run it twice (idempotent) and compare hashes.
- A picker re-mounted on the same element needs an AbortController, or old listeners fire twice.
