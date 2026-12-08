# Marathon: 50 Improve Studio sessions (started 8 Dec 2026)

Owner's brief (8 Dec 2026): "a 50 session Improve Studio … go through basically all categories of the system, and mostly take the studio to another level." Set up safety so the work continues if the session stops.

## Resume protocol (read this first after any stop)
1. `git fetch origin && git checkout ccr-68d9f0e4-gz76xk && git pull` (the marathon branch). `git log --oneline -5`.
2. Find the first row below whose Status is not `done`. If it is `wip`, check `git status` / the last commit for what is in.
3. Server: `npx http-server -p 8080 -c-1 . >/dev/null 2>&1 &`; Playwright link: see the skill's Repo notes.
4. Continue the loop. Each session: build → its suite → `node tests/run.mjs --quick` → VERSION + sw.js cache + changelog card → commit → push → mark the row `done` here (same commit).
5. **Merge to `main` in batches** (every 5 sessions, at each Simplify): `node tests/run.mjs --changed` on the batch head; merge only when green.
6. A scheduled task wakes this session every ~5 h with "Marathon check-in"; if all 50 rows are `done`, delete that task (`list_triggers` → `delete_trigger`).

## Marathon rules (on top of the skill)
- Each session is small: one improvement (+ its suite) that ends in a working commit. If a candidate already exists (grep first), take the next idea in that row's category from the backlog.
- Simplify sessions (every minor multiple of 5) do simplification only. To save usage, the **full sweep** (`--all` + contrast + tapscan) runs at 2.80.0, 3.0.0 and the last session; the other Simplify sessions run `--changed`.
- What's New: one card per session; before/after shots only for visual changes.
- No AI features, no paid APIs, no new Supabase tables without the owner (list them as "for the owner" instead). No new Arabic wording without approval: list it.

## Plan (category → candidate). Status: todo / wip / done
| # | Version | Category | Candidate | Status |
|---|---|---|---|---|
| 1 | 2.70.0 | Simplify | Sheet heights at 390 for every tool; cut the longest rows; tap counts | done |
| 2 | 2.71.0 | Plan (team) | Make the design from a new, unsaved planned post (#85; #79 Undo already existed since 2.46.0) | done |
| 3 | 2.72.0 | Create | Page colours / fonts: "All pages" switch (#83) | done |
| 4 | 2.73.0 | Plan (team) | Calendar: gaps in the week (days with nothing planned) with one-tap Plan | done |
| 5 | 2.74.0 | Create | Story frame (Instagram bars) on Create's story pages (#82) | done |
| 6 | 2.75.0 | Simplify | Inspector colour tab folded like the sheets (#86); More tab shorter | done |
| 7 | 2.76.0 | Tools (team) | Photo → Light → Auto (dim shop photos; #71 Create 'same layout' dropped: Create starts from templates) | done |
| 8 | 2.77.0 | Tools | Highlight profile preview: cover names under circles (#84) | done |
| 9 | 2.78.0 | Saved | Saved: sort/group by month headings, or "Today / This week" sections | done |
| 10 | 2.79.0 | Search | Search: recent designs + "open last design" shortcut; better empty state | done |
| 11 | 2.80.0 | Simplify + full sweep | Full sweep, contrast, tapscan; fix findings | done |
| 12 | 2.81.0 | Video | Video editor: a polish pick (trim handles / clip snapping / preview sound) | done |
| 13 | 2.82.0 | Board | Board flex follow-up: fill width / wrap (#30) | done |
| 14 | 2.83.0 | Templates | Templates page: team template previews / a better first view | done |
| 15 | 2.84.0 | Home (team) | Home: today's restock shortcut / quicker first action | done |
| 16 | 2.85.0 | Simplify | Hub tidy: Settings + design menu rows, labels | done |
| 17 | 2.86.0 | Save / offline | Save engine: clearer progress, retry states, outbox polish | done |
| 18 | 2.87.0 | Tools | Offer / Carousel: a new useful style or layout option | done |
| 19 | 2.88.0 | Plan | Ideas: filters / sort polish, quick stage change | done |
| 20 | 2.89.0 | Goals | Goals (KPIs): progress chart / month compare | done |
| 21 | 2.90.0 | Simplify | Create editor: shorter Add sheet, fewer taps for common edits | done |
| 22 | 2.91.0 | Accessibility | Keyboard + screen reader pass on hub and tool pages | done |
| 23 | 2.92.0 | Performance | Start-up and Saved speed: measure, cut the largest cost | done |
| 24 | 2.93.0 | PWA | Offline: open tools and drafts with no connection; update prompt | done |
| 25 | 2.94.0 | Brand kit | Brand kit page: copy colours/hex, font samples, phrase search | done |
| 26 | 2.95.0 | Simplify | Tool sheets second pass (heights again) | done |
| 27 | 2.96.0 | Tools (team) | Restock: faster several-shops flow polish | done |
| 28 | 2.97.0 | Create | Create: alignment / distribute tools for several layers | done |
| 29 | 2.98.0 | Calendar | Calendar: week summary / gaps ("no post on Thu") | done |
| 30 | 2.99.0 | What's New | What's New + Settings polish | done |
| 31 | 3.0.0 | Milestone (Simplify + full sweep + pattern review) | 3.0.0 banner, full sweep, skill/lesson review | done |
| 32 | 3.1.0 | Tools | Photo story: a new style | done |
| 33 | 3.2.0 | Collage | Collage: new grids / gap and corner polish | done |
| 34 | 3.3.0 | Create | Create: text effects (outline/shadow presets) polish | done |
| 35 | 3.4.0 | Saved (team) | Saved: multi-select actions polish (move, Save pictures) | done |
| 36 | 3.5.0 | Simplify | Plan page tidy | done |
| 37 | 3.6.0 | Video | Video: templates / export polish | done |
| 38 | 3.7.0 | Board | Board: a Penpot-style idea port (e.g. align/distribute, layer search) | done |
| 39 | 3.8.0 | Highlight | Highlight covers: new icon set / style | done |
| 40 | 3.9.0 | Team | Review / comments polish | done |
| 41 | 3.10.0 | Simplify | Hub + Saved second pass | done |
| 42 | 3.11.0 | Search | Search inside designs' words / dates polish | done |
| 43 | 3.12.0 | Create | Create: layer panel (lock, rename, group) polish | done |
| 44 | 3.13.0 | Tools | Carousel: panorama/continuity helpers | done |
| 45 | 3.14.0 | Plan | Calendar ↔ Ideas links polish | done |
| 46 | 3.15.0 | Simplify | Create + Video sheets second pass | done |
| 47 | 3.16.0 | Accessibility | Reduced motion / larger text check | done |
| 48 | 3.17.0 | Tests / infra | Test speed: split slow suites, flaky fixes | done |
| 49 | 3.18.0 | Brand / packs | Pack tooling polish (template pack page) | done |
| 50 | 3.19.0 | Final (full sweep) | Full sweep, notes, skill update, owner summary | done |

## Log
(newest first; one line per session: version, what shipped, suite, merged?)
- 3.19.0 full sweep 221 suites (one stale expectation in brandkit-plus fixed, then green), contrast + tapscan clean; notes, SKILL, lessons, summary card; main merged
- 3.18.0 Brand kit → Occasion packs (season, contents, Templates opens the chip); tests/pack-check.mjs (no browser) + PACKS.md step; suites bk-packs, pack-check
- 3.17.0 run.mjs: collage-grids parts in SPLIT, post-now split a/b, timings cache (tests/.timings.json), slow table updated, one solo retry for up to 4 red suites (named as load flakes, --no-retry)
- 3.16.0 ::backdrop in the reduce-motion rule; 10px labels to 11px; suite a11y-motion (reduce motion, 320 reflow, 11px floor on 14 screens)
- 3.15.0 Create handles fit the box (fitAnchors), one-text Words sheet without the repeated label, Video sheet group names muted; suite create-handles
- 3.14.0 Calendar ⋯ → Open the idea (ideas loaded with the calendar); suite cal-idea
- 3.13.0 Carousel swipe arrow (global toggle, never on the last slide); suite carousel-swipe
- 3.12.0: Create Layers: chosen layer renames in place (#lyName, label) and moves forward/backward (data-mv); suite create-layers
- 3.11.0: Saved search shows the matched words (findSnip, .sv-hit) and knows last week/this month/last month/month names; suite saved-find2
- 3.10.0 Simplify: Saved card line shows the collection only where it fits (container query on .sv-txt) and never the one you're in; suite saved-meta
- 3.9.0: review queue goes straight to the next waiting design (rvPos count); Ask for changes needs/posts a note; review.mjs updated
- 3.8.0: Highlight Filled look (shape fill: ink disc, icon/word in ground colour) + 10 icons appended (34); suite hl-filled; simplify245 counts updated
- 3.7.0: Board layer search (name, text words, kind words; flat results with frame; Enter/Escape); suite board-laysearch
- 3.6.0: Video ready sheet Save cover picture (frame at playhead, 2x PNG with 1.5x/1x fallback, __videoCover); video.mjs checks
- 3.5.0 Simplify: empty week has a hint, not 7 chips; Your numbers is one line until numbers exist (cal-wsum, kpis updated)
- 3.4.0: Saved select Move (into another collection, out of this one) with a remembered switch; select-bar icons aligned; suite selmove
- 3.3.0: Create text effects None/Shadow/Outline/Glow (sized from the text, kept in tfx, follows size/colour, in text styles); suite create-textfx
- 3.2.0: Collage grids at gap 0 round only the outer corners (per-corner radii, borders too); suite collage-corners (fails on old code); collage-grids 48/48
- 3.1.0: Photo story Circle style (+ ps-circle template and thumb); photostory-styles covers it (9 looks)
- 3.0.0: What's New folds to 12 versions + Show older (23,423 → 2,736 px), milestone banner, skill pattern review. Full sweep: 206 suites, 204 green first time; create-align (taps inside the 260 ms history window) fixed, create-motion passes alone (load). Contrast: no findings. Tapscan: clean. offline-tools made robust. Merged to main.
- 2.99.0: fixed 6 cards with before:/after: text (parser accepts it too, test guards), simplify type alias, Settings What's new New tag
- 2.98.0: Month view summary line: planned/ready, free days left, longest gap chip (plans its first day); week line existed since 2.73.0; suite cal-msum
- 2.97.0: Align: Line up with Each other | The page, spread across the page (2+), Same gap slider; suite create-align
- 2.96.0: Then open photo N of T (on by default): Save saves and opens the next photo; suite queue-auto
- 2.95.0: field flag adv → 'More settings' fold (studio:adv:<tool>); Collage style 5 rows folded (953→~770 px). Measured all sheets; 1–2 row folds gave no gain (reverted for carousel/highlight/photo-story/restock). tool-adv 14/0; collage-grids 47/47 and simplify40 34/0 updated; smoke, full, backgrounds, draw-edges green.
- 2.94.0: Brand kit 20,330→~5,000 px: section chips, Aa readable text on swatches, Try your words, words fold (4 + Show all, search unfolds + count), asset groups fold. brandkit-plus 18/0; brandpage 48/0 (tap check skips hidden).
- 2.93.0: media cache kept across updates (studio-media-1), sample photos warmed once (studio:warm:<brand>), Video blank offline, update toast with Reload on Home (controllerchange) + update check on return, toast button 44px. offline-tools 12/0 (real SW, temp _sw-test-next.js); share, reminders, hub-offline, drafts-queue, video, smoke green.
- 2.92.0: start-up measured (hub 1.2 MB, 29 requests; studio.js 483 KB left as is, no build step); signed links kept on the device (studio:urls, 50 min, cleared on Sign out) so pictures are cached across pages; Home mark 76→3 KB. cloud-urlcache 9/0; cloud-api, home7-saved, saved-find, teamassets, smoke green.
- 2.91.0: axe pass on hub + tools (combobox search, plan row aria-hidden, main landmarks, template card names, Create h1/stage/banner, Create sheet focus in/out, name focus colour, Video h1); a11y-pass 20/0; templates 80/0 updated; reels-hub 71/71; smoke 19/0. Video timeline nested-interactive → backlog #88.
- 2.90.0: Create Add sheet 13,096→3,772 px (Recent row, folded brand groups, Show all); create-addfold 19/0; create-stickers 58/0 and r6-editor 21/0 updated; smoke 19/0.
- 2.89.0: Goals pace line (On track / Behind · N to go); kpi-pace 11/0; kpis 36/0.
- 2.88.0: Ideas Move to Planned → toast 'Pick a day' (quick calendar add, idea links); hubToast label param; idea-pickday 10/0; Ideas suites green. (Backlog #77/#79 were already done.)
- 2.87.0: Offer Tiles Solid/Outline (comp.tile outline option); offer-outline 12/0; goldens 82, components, rules, simplify255/270 green.
- Batch 2.75–2.86 merged to main (sweep 190/191 on 2.79.0, the one test fixed; later sessions' suites green).
- 2.86.0: outbox Send now names the design (Sending k of n: “name” · step); save-ios 54/0. Full sweep on 2.79.0: 190/191 (fresh test fixed), 37 min.
- 2.85.0 (Simplify): design menu rows common-first (Rename, Duplicate, Select more, Team, Versions, Redraw cover, Delete); Settings checked, unchanged; home7-saved 54/0, saved-versions, select, review, r6-saved green.
- 2.84.0: Home Calendar card Make pill for today's post without a design (StudioCalendar.makeNow); post-now 53/0; calendar 111, cal-make, cal-make-new, today-fresh, smoke green.
- 2.83.0: Templates All shows 4 per category + See all N (Back returns); page 22000 → under 9000 px; tpl-peek 17/0; templates/tplfav/tplteam/reels-hub/packs green.
- 2.82.0: Board flex Wrap (row, set width) + Fill width (column texts/rects); board-flexwrap 20/0; board-flex, lab, board-penpot green.
- 2.81.0: Video timeline length label while trimming/moving (in-block length follows); video-tip 16/0; video-timeline-light 82/0.
- 2.80.0 (Simplify + sweep): contrast clean, tapscan clean, footer version spacing fixed; --all running on 2.79.0 head.
- 2.79.0: Search shows Recent designs (4, by last use) before typing; no result offers Save as idea / Start a design / Templates; search-recent 31/0.
- 2.78.0: Saved grouped by time (This week / Earlier this month / months; off for name sort, <6 designs); saved-sections 18/0; select-swipe seed kept in one week.
- 2.77.0: Highlight profile preview names (page.name, never drawn); `hl-names` 31/0.
- 2.76.0: Auto light on the Photo sheet (sets Light from the photo's brightness, recipe unchanged); `autolight` 19/0.
- 2.75.0 (Simplify): layer editor colour rows fold (Auto + 5 + ⋯); `simplify275` 26/0; v5/stickers/emoji-stickers/highlight-emoji tap ⋯ first.
- Batch 2.70–2.74 merged to main (136 suites green, 21 min).
- 2.74.0: Create Story frame (Konva overlay, shared studio:igframe); `create-igframe` 19/0.
- 2.73.0: Calendar week summary + free-day chips; `cal-wsum` 19/0; calendar suite 111/0.
- 2.72.0: Create Page colours/fonts 'On all N pages' switch; `create-allpages` 19/0.
- 2.71.0: Make the design on a new planned post (saved first); `cal-make-new` 9/0.
- 2.70.0: place pad + short choice rows on one row (sheets 28–120 px shorter); `simplify270` 47/0; release helper `studio-notes/release.py`; not merged yet (batch at 2.74.0).
