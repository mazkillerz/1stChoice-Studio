# Board + cleanup round: progress log (22 Dec 2026)

Owner's brief: Board bugs (P1), Board additions (P2), unfinished work + series + moving (P3), Home/Templates/Saved cleanup (P4), less text everywhere (P5).
The notes are **examples**: fix each problem wherever it exists in Studio. Previous round: `studio-notes/big-system-round.md`.
Start state: Studio **3.58.0** on `main` (334e7f1). Lead branch: `claude/trusting-darwin-58e8q3` (main checkout, port 8080).

**Resume:** read this file, then `git worktree list` and `git branch -a --list '*claude/bc-*'`. Each builder works in `/home/user/studio-<topic>` on
`claude/bc-<topic>`, commits every working step, writes `studio-notes/pending/bc-<topic>.md`. Rows marked **merged** are done. Otherwise read its last commits + note,
finish, merge into the lead branch one at a time, `node tests/run.mjs --changed`, then merge to `main` when green. Briefs: `studio-notes/pending/bc-briefs/`.
A new container has no worktrees: only what was pushed to the lead branch survives, so merge + push early.

## Owner's steer (22 Dec, mid-round)
"This is all mostly for the Board." Board work always goes first: when a builder slot frees up, the next Board row gets it (bc-live, then bc-layers);
bc-hub and bc-calm wait until those are building or done, and bc-calm starts with the Board's own screens. Extra polish time goes to the Board. P3–P5 still stand, after the Board.

## Plan
| Wave | Work | Version | Branch · port | Effort | Status |
|---|---|---|---|---|---|
| 1 | P1.1 lag, P1.5 lost elements | 3.58.1 | bc-core · 8081 | high | **live on main** |
| 1 | P1.2 crop, P1.3 zoom ≠ crop, P1.4 print/export anything, P1.6 on the Board | 3.58.1 | bc-crop · 8082 | high | **live on main** |
| 1 | P3 See all, series on save, Move to, series page | 3.59.0 | bc-work · 8083 | medium | **live on main** |
| 1 | P2.1 font, P1.6 rest of Studio, series data move | 3.58.1 / 3.59.0 | lead | | **live on main** |
| 2 | P2.2 Share with team, P2.3 live boards (Yjs + Realtime; preview `live`) | 3.60.0 | bc-live · 8081 | high | **live on main** |
| 3 | P4 Home icons, Series button, Templates, Filter sheet, headers | 3.61.0 | bc-hub · 8082 | medium | **live on main** |
| 2 | P2.4 Image to layers (try it) | 3.59.0 | bc-layers · 8083 | medium | **live on main** |
| 3 | P5 less text, calmer screens | 3.61.1 | bc-calm · 8082 | medium | **live on main** |
| end | What's New, skill, final review, summary, `main` | | lead | | **done** |

## Series: which past designs go where (from names, words and layers, 22 Dec)
- **Got Talent** (12 designs + 2 calendar posts + 1 idea): Got talent; Create – 15 Nov; Remined got talent; Create – 6 Dec (results tomorrow); Got Talent · results coming;
  Got Talent · think you won?; Got Talent · November winners; templates: Who will be first (Story, Post), Your photo could be next, How it works, Be patient results soon.
- **من الآخر؟**: its 5 posts were linked on 20 Dec; add the teaser "Who discovered coffee? (teaser)".
- **بين الرفوف**: no saved design, calendar post or idea belongs to it by name, words or layers. Left empty; ask the owner.

## Log
- 22 Dec: audit done, plan written, wave 1 started.
- 22 Dec: series data moved (Got Talent 12 designs, 2 posts, 1 idea; «من الآخر؟» +1; backups `private.backup_series_*_20261222`); font added; owner: Board first → waves reordered.
- 22 Dec: P1 (bc-core + bc-crop + font) released as 3.58.1 on the lead branch; main after the test run. Next features: bc-work 3.59.0, live 3.60.0, layers 3.61.0, hub 3.62.0, calm 3.62.1.
- 22 Dec: 3.58.1 is live on main (178/180 suites; `lab` console-error check fails on the old version too, `sticker-look` passed 57/57 alone). 3.59.0 = bc-work + bc-layers, in testing. bc-live and bc-hub building.
- 22 Dec: `board_live` migration applied (backup `private.backup_designs_20261222_boardlive`, 258 designs identical after) + `20261222130500_round_grants.sql`. bc-live built; merging the lead branch and looking into one `taste` check. Live needs a try on two real devices.
- 22 Dec: 3.59.0 live on main. 3.60.0 (Share with team, live preview) + 3.61.0 (Home, Templates, Saved) merged in the lead branch, in testing. bc-calm building on claude/bc-next. Known, old, not fixed: NAV restores the scroll position about 25 ms after a dialog closes and can undo a scroll made in between.
- 22 Dec: 3.60.0 + 3.61.0 live on main (195/195 suites). 3.61.1 (bc-calm, README, skill) live on main: 210 suites, 11 failed first (old wording, a 37 px row, load), all pass after the fixes.
- **Left:** try live on two real devices (one iPhone) before the preview goes on for everyone; a long Board session and a big upload on a real iPhone; designs for «بين الرفوف»; `lab` console-error check blocks a request itself (flaky, old); NAV scroll restore race (old).
