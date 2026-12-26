# What's New + Brand kit + PDF guideline: progress (26 Dec 2026)

Owner's brief: (1) What's New as releases, short lines, months, "Copy for team"; (2) the brand kit fully updated and editable in Studio; (3) Export PDF, agency level.
Locked: protect Supabase and saved data, back up first, never delete, don't break saving or old designs, free tools only. All subagents on Opus.
Start: Studio **3.76.0** (4e7e69b). Lead branch `claude/zen-goldberg-b436g0` (port 8080). Last round's log: `studio-notes/video-round.md`.
**Resume:** this file + `studio-notes/brand-guide.md` (contract), `git worktree list`, branches `claude/wb-*`.

## Audit
- What's New: `changelog.md` = 272 versions, 518 cards; the page shows one row per version. Data is good, the shape is wrong.
- Brand kit: a read-only pop-up drawn from `brand.js` (logo, colours, fonts, words, assets, looks, packs). No rules, cat, voice, series or examples; no editing; no PDF. Label colours missing; tools still use the old-label cans; «اطلب الحين» (order now) is still offered.
- Saved: 5 «من الآخر؟» posts, Got Talent, games. «بين الرفوف» has nothing saved, so its look must come from the owner.

## Decisions
- `changelog.md` stays the full record (untouched text). New `studio-notes/releases.md` groups versions into releases and holds the team messages. A version nobody grouped lands in "Small updates" of its month by itself.
- The guide = starting content in `brands/1stchoice/guide.js` + the team's edits in the cloud, per section, with every earlier version kept.
- PDF made by our own code from print pages (same file on iPhone, Android, computer), not the browser's print window.

## Work
| # | Work | Branch · port | Effort | Status |
|---|---|---|---|---|
| 0 | Audit, guide content, contract | lead · 8080 | high | done |
| A | What's New: releases, months, migration, Copy for team | wb-news · 8081 | high | **merged** |
| B | Brand kit page + editor + cloud table | wb-kit · 8082 | high | **merged** |
| C | PDF: print pages + PDF engine | wb-pdf · 8083 | high | **merged** |
| D | Kit defaults: new cans, label colours, no "order now", rules | wb-defaults · 8084 | medium | **merged** |
| R | Reviews (PDF design by the lead, code by an Opus reviewer) | read-only | high | **done**, 12 findings fixed |
| L | Release, skill, main | lead | high | |

## Log
- 26 Dec: D merged. The default cans were already the newest label (3.48.0), so no swap; only previews were old. «اطلب الحين» out of tools, templates and pickers.
- 26 Dec: guide pictures are drawn from the real saved designs (recipes read from the cloud, read-only). Found and fixed: the saved story "Morning cold brew" had lost its window scene (kit picture renamed; Create and the Board now follow `aliases`), suite `asset-alias`.
- 26 Dec: A merged: 272 versions, 518 cards → 34 releases; the changelog text is unchanged (checked line by line). 
- 26 Dec: cloud backup taken (`private.backup_*_20261226`: designs, versions, collections, links, calendar, ideas, series, team assets), then migration `brand_guide` (two new tables, nothing existing touched).
- 26 Dec: B and C merged, PDF judged page by page (31 pages), release 3.77.0–3.79.0 written with its team message. Next: review fixes, tests, main.
- 26 Dec: 206 suites on the merged code: 195 green at once; the rest rerun alone. `calendar`, `bsr-series`, `calpick`, `lab` fail the same on 3.76.0 (old). Review: 12 findings, all fixed with checks (`brand-guide` part 10, `guide-pdf`).
- **Left for the owner:** `studio-notes/owner-checklist.md` (real iPhone export, «بين الرفوف», wording).
