# Round of 10 Improve Studio sessions (14 Dec 2026)

Owner's brief: "10 improve studio session". Same rules and helpers as the marathon (`studio-notes/marathon.md`):
each session = one improvement + its suite → `node tests/run.mjs --quick` → `python3 studio-notes/release.py <v> <entry>` → commit → push.
Merge to `main` after 3.35.0 and 3.40.0 (one `--changed` on the batch head, only when green).

## Resume protocol
1. Branch `claude/youthful-dijkstra-q70o1a`; `git log --oneline -5`; first row below that is not `done`.
2. Server `npx http-server -p 8080 -c-1 .`; Playwright link (SKILL Repo notes).

## Plan. Status: todo / wip / done
| # | Version | Category | Candidate | Status |
|---|---|---|---|---|
| 1 | 3.31.0 | Plan (team) | Undo after deleting a calendar post (work lost by accident, taste #9) | done |
| 2 | 3.32.0 | Board | Team pictures embedded in a Board file export (backlog #76) | done |
| 3 | 3.33.0 | Hub | Templates: out-of-season occasion packs after the everyday groups | done |
| 4 | 3.34.0 | Team | Undo in more places (idea archive, Take out) + toast on top of an open sheet (runner mapping was already done) | done |
| 5 | 3.35.0 | Simplify | Simplify: Carousel Style 981→795 px (four all-slides rows in More settings); batch merge | done |
| 6 | 3.36.0 | Create | Sticker look in Create (backlog #122) | done |
| 7 | 3.37.0 | Team assets | Add several team assets at once (Select → Add N, up to 6) | done |
| 8 | 3.38.0 | Ideas / Goals | Video timeline by keyboard (backlog #88): playhead slider + roving blocks | done |
| 9 | 3.39.0 | Tools | Soft shadow on shapes (backlog #123) | done |
| 10 | 3.40.0 | Simplify + full sweep | Simplify: Highlight Style 924→753 px (weight + colours in More settings); full sweep | done |

## Log
(newest first)
- 3.40.0 tool-adv 15/0, simplify270 47/0, highlight suites green
- 3.39.0 shape-shadow 22/0
- 3.38.0 video-keys 23/0, video/timeline/polish green
- 3.37.0 team-many 18/0
- 3.36.0 Create sticker look (sonnet builder), create-sticker 58/0
- 3.35.0 Simplify: measured every tool sheet at 390 (longest: Carousel Style 981, Highlight Style 924, Offer Words 855); Carousel logo/counter/counter place/swipe → More settings (795 px); tool-adv 14/0, simplify270 47/0, taste 35/0 updated
- 3.34.0: Undo on idea/reply archive and Saved Take out; hubToast lives in the top modal sheet so Undo is tappable; ideas-thread 80/0, select 59/0
- 3.33.0: Templates put out-of-season occasions (dates passed) after Reels; tpl-season 6/0 (REAL_TIME: fixed clock); templates, tplfav, tpl-peek, packs green
- 3.32.0: Board files carry team pictures (team first, copy when signed out/offline); board-assets ALL PASS
- 3.31.0: Undo after deleting a calendar post and after removing team assets (C.restoreTeamAsset); suites cal-undo 17/0, team-library 79/0
